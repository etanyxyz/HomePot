"""Goal commands (plan §3 Goals group, §4 goals).

Privacy (plan §1): a member's personal goals are visible only to that
member — *including against HomePot admins* — while joint goals and all
their contributions are visible to every active member. A request for
someone else's private record returns ``not_found``, so the service
layer's visibility check (``visible_goal``) doubles as the privacy
boundary: an unreachable id is indistinguishable from one that never
existed.

Projection figures ride along in every goal response: ``saved`` (sum of
contributions), ``suggested_monthly`` and ``overdue`` (the plan §4
formulae), and — for joint goals — ``suggested_shares``, each member's
slice of the suggestion under the goal's split method with the same
income-consent rules as bills.
"""

from __future__ import annotations

from datetime import date
from typing import Any

import probatio
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .. import store
from ..domain.entries import compute_shares
from ..domain.goals import suggest_monthly
from ..domain.models import SplitMethod
from ..domain.splits import PERCENT_TOTAL
from ..services import entries as entry_service
from ..services import goals as goal_service
from .auth import (
    ApiError,
    api_command,
    contribution_view,
    goal_view,
    iso_date,
    positive_pence,
    require_active_member,
    require_runtime,
    service_errors,
    today,
)
from .session import EVENT_CHANGED

_SPLIT_SCHEMA = {
    "method": str,
    "participants": [str],
    probatio.Optional("values"): [int],
}


def _fire(hass: HomeAssistant) -> None:
    hass.bus.async_fire(EVENT_CHANGED, {"area": "goals"})


def _validate_goal_split(data: store.StoreData, split: dict[str, Any]) -> None:
    """Check a joint goal's split structure before any mutation.

    Mirrors the bill validation, with one goal-specific rule: an
    ``amount`` split needs a ``planned_monthly`` to total, because the
    suggestion itself moves as money comes in.
    """
    method_raw = split.get("method")
    try:
        method = SplitMethod(method_raw)
    except ValueError as err:
        raise ApiError(
            "invalid", "split method must be equal, income, percent or amount"
        ) from err

    participants = split.get("participants") or []
    if not participants:
        raise ApiError("invalid", "a split needs at least one participant")
    for member_id in participants:
        member = data["members"].get(member_id)
        if member is None or not member["active"]:
            raise ApiError("invalid", "participants must be active members")

    values = split.get("values") or []
    if method is SplitMethod.PERCENT:
        if len(values) != len(participants):
            raise ApiError("invalid", "percent split needs one value per participant")
        if sum(values) != PERCENT_TOTAL:
            raise ApiError("invalid", "percent split must total 10000 basis points")
    elif method is SplitMethod.AMOUNT and len(values) != len(participants):
        raise ApiError("invalid", "amount split needs one value per participant")


def _check_plan(target: int, planned_monthly: int | None) -> None:
    """Shared target/plan checks for both goal types."""
    if target <= 0:
        raise ApiError("invalid", "target must be a positive number of pence")
    if planned_monthly is not None and (
        isinstance(planned_monthly, bool) or planned_monthly <= 0
    ):
        raise ApiError("invalid", "planned_monthly must be positive or null")


def _validate_goal_fields(
    data: store.StoreData,
    goal_type: str,
    target: int,
    planned_monthly: int | None,
    split: dict[str, Any] | None,
) -> SplitMethod | None:
    """Validate create/update goal fields; returns the split method."""
    if goal_type not in goal_service.GOAL_TYPES:
        raise ApiError("invalid", "goal type must be personal or joint")
    _check_plan(target, planned_monthly)
    method: SplitMethod | None = None
    if goal_type == "joint":
        if split is None:
            raise ApiError("invalid", "a joint goal needs a split")
        _validate_goal_split(data, split)
        method = SplitMethod(split["method"])
        if method is SplitMethod.AMOUNT:
            if planned_monthly is None:
                raise ApiError(
                    "invalid",
                    "an amount split needs a planned monthly amount to total",
                )
            values = split.get("values") or []
            if sum(values) != planned_monthly:
                raise ApiError("invalid", "amount split must total the planned monthly")
    return method


def _goal_payload(
    runtime: store.HomePotRuntime, goal: store.GoalRecord, now: date
) -> dict[str, Any]:
    """The allow-listed goal view plus this moment's projection figures."""
    saved = goal_service.saved_for(runtime.data, goal["id"])
    target = date.fromisoformat(goal["target_date"])
    suggestion = suggest_monthly(goal["target"], saved, now, target.year, target.month)
    payload: dict[str, Any] = {
        **goal_view(goal),
        "saved": saved,
        "suggested_monthly": suggestion.monthly_pence,
        "overdue": suggestion.overdue,
        "suggested_shares": None,
    }
    if goal["type"] == "joint" and suggestion.monthly_pence > 0:
        payload["suggested_shares"] = _suggested_shares(
            runtime, goal, now, suggestion.monthly_pence
        )
    return payload


def _suggested_shares(
    runtime: store.HomePotRuntime,
    goal: store.GoalRecord,
    now: date,
    suggested_monthly: int,
) -> dict[str, int]:
    """Each participant's slice of the suggested monthly (plan §4).

    The ``amount`` method's values *are* the shares, so they pass
    through; every other method divides the suggestion with the same
    consent-filtered incomes bills use.
    """
    split = goal["split"]
    method = SplitMethod(split["method"])
    if method is SplitMethod.AMOUNT:
        return dict(zip(split["participants"], split["values"], strict=True))
    incomes = (
        entry_service.income_by_member(runtime.data, split["participants"], now)
        if method is SplitMethod.INCOME
        else {}
    )
    return compute_shares(
        method,
        suggested_monthly,
        split["participants"],
        split.get("values") or [],
        incomes,
    )


@api_command({"type": "homepot/goals/list"})
async def goals_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Visible goals with their projections, plus their contributions."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    goals = goal_service.list_goals(runtime.data, member["id"])
    goal_ids = {goal["id"] for goal in goals}
    return {
        "goals": [_goal_payload(runtime, goal, now) for goal in goals],
        "contributions": [
            contribution_view(c)
            for c in goal_service.list_contributions(runtime.data, goal_ids)
        ],
    }


@api_command(
    {
        "type": "homepot/goals/create",
        # The goal's type travels as ``goal_type``: the message schema's
        # own ``type`` key is the command name, so the two cannot share
        # it. The stored record and responses keep the plan's ``type``.
        "goal_type": str,
        "name": str,
        "target": int,
        "target_date": str,
        probatio.Optional("planned_monthly"): probatio.Any(None, int),
        probatio.Optional("split"): _SPLIT_SCHEMA,
    }
)
async def goals_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Add a personal or joint goal (plan §3)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    target = positive_pence(msg["target"], "target")
    target_date = iso_date(msg["target_date"], "target_date")
    planned = msg.get("planned_monthly")
    split = msg.get("split")
    _validate_goal_fields(runtime.data, msg["goal_type"], target, planned, split)
    now = today(hass)
    # Personal goals ignore the split (the service forces owner-only);
    # joint goals have a validated one by this point.
    empty_split: store.SplitRecord = {
        "method": "equal",
        "participants": [],
        "values": [],
    }
    split_record: store.SplitRecord = split if split is not None else empty_split

    async with runtime.lock:
        with service_errors():
            goal = goal_service.create_goal(
                runtime.data,
                member["id"],
                msg["goal_type"],
                msg["name"],
                target,
                target_date,
                planned,
                split_record,
            )
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"goal": _goal_payload(runtime, goal, now)}


@api_command(
    {
        "type": "homepot/goals/update",
        "goal_id": str,
        "revision": int,
        probatio.Optional("name"): str,
        probatio.Optional("target"): int,
        probatio.Optional("target_date"): str,
        probatio.Optional("planned_monthly"): probatio.Any(None, int),
        probatio.Optional("split"): _SPLIT_SCHEMA,
        probatio.Optional("archived"): bool,
    }
)
async def goals_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Edit a visible goal; a stale revision conflicts (plan §3).

    The type is fixed at creation — flipping a personal goal to joint
    would publish its history to the whole household.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            current = goal_service.visible_goal(
                runtime.data, msg["goal_id"], member["id"]
            )
            updates: dict[str, Any] = {}
            for field in ("name", "target", "target_date", "planned_monthly", "split"):
                if field in msg:
                    updates[field] = msg[field]
            if "archived" in msg:
                updates["archived"] = msg["archived"]
            if "target" in updates:
                updates["target"] = positive_pence(updates["target"], "target")
            if "target_date" in updates:
                updates["target_date"] = iso_date(
                    updates["target_date"], "target_date"
                ).isoformat()
            # Validate the effective fields; split checks are joint-only
            # (a personal goal's split is fixed to its owner, so any
            # attempt to change it is ignored).
            effective_target = int(updates.get("target", current["target"]))
            effective_planned: int | None = updates.get(
                "planned_monthly", current["planned_monthly"]
            )
            if current["type"] == "personal":
                updates.pop("split", None)
                _check_plan(effective_target, effective_planned)
            elif "split" in updates or "planned_monthly" in updates:
                _validate_goal_fields(
                    runtime.data,
                    current["type"],
                    effective_target,
                    effective_planned,
                    updates.get("split", current["split"]),
                )
            goal = goal_service.update_goal(
                runtime.data, msg["goal_id"], member["id"], updates, msg["revision"]
            )
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"goal": _goal_payload(runtime, goal, now)}


@api_command({"type": "homepot/goals/archive", "goal_id": str})
async def goals_archive(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Archive a goal; history and contributions stay (plan §4)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            goal_service.visible_goal(runtime.data, msg["goal_id"], member["id"])
            goal = goal_service.archive_goal(runtime.data, msg["goal_id"], member["id"])
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"goal": _goal_payload(runtime, goal, now)}


@api_command({"type": "homepot/goals/delete", "goal_id": str})
async def goals_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Delete a visible goal and its contributions (the UI confirms)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    async with runtime.lock:
        with service_errors():
            goal_service.visible_goal(runtime.data, msg["goal_id"], member["id"])
            goal_service.delete_goal(runtime.data, msg["goal_id"])
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"deleted": True}


@api_command(
    {
        "type": "homepot/goals/contributions/add",
        "goal_id": str,
        "amount": int,
        probatio.Optional("date"): str,
        probatio.Optional("note"): str,
    }
)
async def goals_contributions_add(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Move money on a goal; a negative amount withdraws (plan §3)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    amount = msg["amount"]
    if isinstance(amount, bool) or amount == 0:
        raise ApiError("invalid", "amount must be a non-zero number of pence")
    on_date = iso_date(msg.get("date", today(hass).isoformat()), "date")
    note = msg.get("note", "")

    async with runtime.lock:
        with service_errors():
            # Visibility check under the lock: a personal goal is
            # owner-only, a joint goal is open to every active member.
            goal_service.visible_goal(runtime.data, msg["goal_id"], member["id"])
            contribution = goal_service.add_contribution(
                runtime.data, msg["goal_id"], member["id"], amount, on_date, note
            )
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"contribution": contribution_view(contribution)}


@api_command({"type": "homepot/goals/contributions/delete", "contribution_id": str})
async def goals_contributions_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Delete a contribution — only its contributor may (plan §4)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    async with runtime.lock:
        with service_errors():
            goal_service.delete_contribution(
                runtime.data, msg["contribution_id"], member["id"]
            )
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"deleted": True}


def register(hass: HomeAssistant) -> None:
    """Register the goal commands."""
    websocket_api.async_register_command(hass, goals_list)
    websocket_api.async_register_command(hass, goals_create)
    websocket_api.async_register_command(hass, goals_update)
    websocket_api.async_register_command(hass, goals_archive)
    websocket_api.async_register_command(hass, goals_delete)
    websocket_api.async_register_command(hass, goals_contributions_add)
    websocket_api.async_register_command(hass, goals_contributions_delete)
