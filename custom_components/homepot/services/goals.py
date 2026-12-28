"""Savings goals and contributions (plan §3 data model, §4 goals).

Personal goals are private to their owner — including against HA admins
(plan §1 rule 1) — while joint goals and all their contributions are
visible to every active member (plan §1 rule 2). A request for someone
else's private record must surface as ``not_found``, so visibility is
enforced here at the record level: :func:`visible_goal` raises
``KeyError`` exactly when the caller may not know the goal exists.

``saved = sum(contributions)`` and the projection maths live in
:mod:`custom_components.homepot.domain.goals`; this module keeps the
record-level rules (who may see, change, contribute) and the store
writes the API layer performs under its lock.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any, Final

from ..domain.goals import total_saved_pence
from ..store import ContributionRecord, GoalRecord, SplitRecord, StoreData
from . import ConflictError, NotYoursError

#: Goal types (plan §3 data model). The type is fixed at creation:
#: turning a personal goal joint would expose its history to everyone,
#: and the reverse would hide household data without recourse.
GOAL_TYPES: Final[frozenset[str]] = frozenset({"personal", "joint"})

#: Fields a goal update may change (plan §3 data model). ``type`` and
#: ``owner_id`` are deliberately absent — see :data:`GOAL_TYPES`.
GOAL_FIELDS: Final[frozenset[str]] = frozenset(
    {"name", "target", "target_date", "planned_monthly", "split", "archived"}
)


def list_goals(data: StoreData, member_id: str) -> list[GoalRecord]:
    """Goals visible to a member: every joint goal plus their own.

    Personal goals of other members are not merely hidden from the
    result — :func:`visible_goal` makes them unreachable by id, so a
    probe for one returns ``not_found`` (plan §3).
    """
    visible = [
        goal
        for goal in data["goals"].values()
        if goal["type"] == "joint" or goal["owner_id"] == member_id
    ]
    return sorted(visible, key=lambda g: (g["archived"], g["name"].lower()))


def get_goal(data: StoreData, goal_id: str) -> GoalRecord:
    goal = data["goals"].get(goal_id)
    if goal is None:
        raise KeyError(goal_id)
    return goal


def visible_goal(data: StoreData, goal_id: str, member_id: str) -> GoalRecord:
    """The goal if the member may see it, else ``KeyError``.

    Joint goals are visible to every active member (the caller is one —
    the API layer checked); personal goals only to their owner.
    """
    goal = get_goal(data, goal_id)
    if goal["type"] == "personal" and goal["owner_id"] != member_id:
        raise KeyError(goal_id)
    return goal


def list_contributions(data: StoreData, goal_ids: set[str]) -> list[ContributionRecord]:
    """Contributions to the given goals, oldest first.

    Callers pass only the ids of goals they may see, so privacy rides
    on :func:`list_goals` / :func:`visible_goal`.
    """
    contributions = [
        contribution
        for contribution in data["contributions"].values()
        if contribution["goal_id"] in goal_ids
    ]
    return sorted(contributions, key=lambda c: (c["date"], c["id"]))


def saved_for(data: StoreData, goal_id: str) -> int:
    """``saved = sum(contributions)`` for one goal (plan §4)."""
    return total_saved_pence(
        contribution["amount"]
        for contribution in data["contributions"].values()
        if contribution["goal_id"] == goal_id
    )


def create_goal(
    data: StoreData,
    owner_id: str,
    goal_type: str,
    name: str,
    target: int,
    target_date: date,
    planned_monthly: int | None,
    split: SplitRecord,
) -> GoalRecord:
    """Add a goal. Personal goals always carry an owner-only equal split."""
    if goal_type not in GOAL_TYPES:
        raise ValueError(goal_type)
    if goal_type == "personal":
        split = {"method": "equal", "participants": [owner_id], "values": []}
    goal: GoalRecord = {
        "id": str(uuid.uuid4()),
        "type": goal_type,
        "owner_id": owner_id,
        "name": name,
        "target": target,
        "target_date": target_date.isoformat(),
        "planned_monthly": planned_monthly,
        "split": split,
        "archived": False,
        "revision": 1,
    }
    data["goals"][goal["id"]] = goal
    return goal


def update_goal(
    data: StoreData,
    goal_id: str,
    member_id: str,
    updates: dict[str, Any],
    revision: int,
) -> GoalRecord:
    """Apply validated changes to a visible goal and bump its revision.

    A stale ``revision`` raises :class:`ConflictError` (plan §3). The
    caller has already checked visibility via :func:`visible_goal`.
    """
    visible_goal(data, goal_id, member_id)
    goal = get_goal(data, goal_id)
    if goal["revision"] != revision:
        raise ConflictError(goal_id)
    for field in GOAL_FIELDS:
        if field in updates:
            goal[field] = updates[field]  # type: ignore[literal-required]
    goal["revision"] += 1
    return goal


def archive_goal(data: StoreData, goal_id: str, member_id: str) -> GoalRecord:
    """Archive a visible goal; its history and contributions stay."""
    return update_goal(
        data, goal_id, member_id, {"archived": True}, _revision_of(data, goal_id)
    )


def _revision_of(data: StoreData, goal_id: str) -> int:
    return get_goal(data, goal_id)["revision"]


def delete_goal(data: StoreData, goal_id: str) -> None:
    """Delete a goal and its contributions outright.

    The API layer confirms with the user first; archiving is the
    history-keeping alternative (plan §4: "End bill" analogue).
    """
    get_goal(data, goal_id)
    del data["goals"][goal_id]
    for contribution_id in [
        contribution["id"]
        for contribution in data["contributions"].values()
        if contribution["goal_id"] == goal_id
    ]:
        del data["contributions"][contribution_id]


def add_contribution(
    data: StoreData,
    goal_id: str,
    member_id: str,
    amount: int,
    on_date: date,
    note: str = "",
) -> ContributionRecord:
    """Record money moved on a goal; ``amount`` is negative to withdraw.

    The caller has already checked the goal is visible and contributable
    (personal goals: owner only, via :func:`visible_goal`).
    """
    contribution: ContributionRecord = {
        "id": str(uuid.uuid4()),
        "goal_id": goal_id,
        "member_id": member_id,
        "amount": amount,
        "date": on_date.isoformat(),
        "note": note,
    }
    data["contributions"][contribution["id"]] = contribution
    return contribution


def delete_contribution(data: StoreData, contribution_id: str, member_id: str) -> None:
    """Delete a contribution — only its contributor may (plan §4).

    Raises ``KeyError`` when the contribution is unknown and
    :class:`NotYoursError` when it belongs to someone else; the API
    layer maps the latter to ``forbidden``.
    """
    contribution = data["contributions"].get(contribution_id)
    if contribution is None:
        raise KeyError(contribution_id)
    if contribution["member_id"] != member_id:
        raise NotYoursError(contribution_id)
    del data["contributions"][contribution_id]


def erase_member_goals(data: StoreData, member_id: str) -> None:
    """Drop a member's personal goals when their profile is erased.

    Contributions they made to *joint* goals stay: that money is
    household history, the same principle that keeps erased members'
    past shares in bill entries (plan §4).
    """
    for goal_id in [
        goal["id"]
        for goal in data["goals"].values()
        if goal["type"] == "personal" and goal["owner_id"] == member_id
    ]:
        delete_goal(data, goal_id)
