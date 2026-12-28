"""Member rules (plan §3 data model, §4 members).

Pure logic over the store document; the API layer saves and broadcasts.
Turning a member off keeps all their data and only hides them from
pickers; erasing removes the member and their private data, while past
shares in history stay.
"""

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, Any, Final, cast

from ..store import COLOR_PALETTE, MemberRecord, StoreData
from . import goals as goal_service

if TYPE_CHECKING:
    from collections.abc import Iterable

    from homeassistant.auth import models as auth_models

#: Profile fields a member may change about themselves (plan §3).
PROFILE_FIELDS: Final[frozenset[str]] = frozenset(
    {
        "display_name",
        "colour",
        "share_income_for_splits",
        "notify_target",
        "remind_days_before",
        "remind_time",
    }
)


def member_by_ha_user(data: StoreData, ha_user_id: str) -> MemberRecord | None:
    """The member linked to an HA user account, if any."""
    for member in data["members"].values():
        if member["ha_user_id"] == ha_user_id:
            return member
    return None


def candidate_views(
    data: StoreData, users: Iterable[auth_models.User]
) -> list[dict[str, str]]:
    """HA users that could join: active, not system-generated, not members.

    Accounts such as an agent or a wall tablet are simply not enabled
    (plan §4), so system-generated users never appear here.
    """
    member_ha_ids = {member["ha_user_id"] for member in data["members"].values()}
    return [
        {"ha_user_id": user.id, "name": user.name or user.id}
        for user in users
        if not user.system_generated and user.is_active and user.id not in member_ha_ids
    ]


def create_member(data: StoreData, user: auth_models.User) -> MemberRecord:
    """Add an HA user as a new active member."""
    member: MemberRecord = {
        "id": str(uuid.uuid4()),
        "ha_user_id": user.id,
        "display_name": user.name or "Member",
        "colour": COLOR_PALETTE[len(data["members"]) % len(COLOR_PALETTE)],
        "active": True,
        "share_income_for_splits": False,
        "notify_target": None,
        "remind_days_before": 3,
        "remind_time": "09:00",
    }
    data["members"][member["id"]] = member
    return member


def set_active(data: StoreData, user: auth_models.User, active: bool) -> MemberRecord:
    """Turn a member on or off; the first activation creates the member.

    Raises ``KeyError`` when turning off a user who was never a member.
    """
    member = member_by_ha_user(data, user.id)
    if member is None:
        if not active:
            raise KeyError(user.id)
        return create_member(data, user)
    member["active"] = active
    return member


def erase_member(data: StoreData, member_id: str) -> MemberRecord:
    """Remove a member and their profile and private data.

    Income is private and goes with the member; bills, entries and
    joint-goal contributions are household history and stay (plan §4).
    Personal goals are private to the member, so they — and their
    contributions — are erased here.
    """
    goal_service.erase_member_goals(data, member_id)
    return data["members"].pop(member_id)


def update_profile(
    data: StoreData, member_id: str, updates: dict[str, Any]
) -> MemberRecord:
    """Apply profile fields that the API layer has already validated."""
    member = data["members"][member_id]
    plain = cast("dict[str, Any]", member)
    plain.update(updates)
    return member
