"""Own-profile commands: a member edits only their own record (plan §3)."""

from __future__ import annotations

import re
from typing import Any, Final

import probatio
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .. import store
from ..services import entries as entry_service
from ..services import members as member_service
from ..services.members import PROFILE_FIELDS
from ..store import COLOR_PALETTE
from .auth import (
    FORBIDDEN,
    INVALID,
    NOT_MEMBER,
    ApiError,
    api_command,
    member_view,
    require_runtime,
    today,
)
from .session import EVENT_CHANGED

TIME_RE: Final = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
MAX_NAME_LEN: Final = 64
MAX_REMIND_DAYS: Final = 30


def _validate(updates: dict[str, Any]) -> None:
    """Check profile values the schema cannot express."""
    if "display_name" in updates:
        name = str(updates["display_name"]).strip()
        if not name or len(name) > MAX_NAME_LEN:
            raise ApiError(INVALID, "display_name must be 1-64 characters")
        updates["display_name"] = name
    if "colour" in updates and updates["colour"] not in COLOR_PALETTE:
        raise ApiError(INVALID, "colour must be one of the palette colours")
    if "remind_days_before" in updates:
        days = updates["remind_days_before"]
        if (
            isinstance(days, bool)
            or not isinstance(days, int)
            or not (0 <= days <= MAX_REMIND_DAYS)
        ):
            raise ApiError(INVALID, f"remind_days_before must be 0-{MAX_REMIND_DAYS}")
    if "remind_time" in updates and not TIME_RE.match(updates["remind_time"]):
        raise ApiError(INVALID, "remind_time must be HH:MM in 24-hour time")


@api_command(
    {
        "type": "homepot/profile/update",
        probatio.Optional("display_name"): str,
        probatio.Optional("colour"): str,
        probatio.Optional("share_income_for_splits"): bool,
        probatio.Optional("notify_target"): probatio.Any(None, str),
        probatio.Optional("remind_days_before"): int,
        probatio.Optional("remind_time"): str,
    }
)
async def profile_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Update the caller's own member record.

    Identity comes from the connection only; there is no member id in
    the message, so a member can never edit someone else (plan §3).
    """
    runtime = require_runtime(hass)
    member = member_service.member_by_ha_user(runtime.data, connection.user.id)
    if member is None:
        raise ApiError(NOT_MEMBER, "You are not a HomePot member")
    if not member["active"]:
        raise ApiError(FORBIDDEN, "HomePot is turned off for you")
    updates = {field: msg[field] for field in PROFILE_FIELDS if field in msg}
    _validate(updates)
    member_service.update_profile(runtime.data, member["id"], updates)
    if "share_income_for_splits" in updates:
        # Plan §4: consent changes recalculate the unpaid income-method
        # entries from the current month onwards.
        entry_service.recompute_income_entries(runtime.data, today(hass))
    await store.async_save_data(runtime)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "members"})
    return {"member": member_view(member)}


def register(hass: HomeAssistant) -> None:
    """Register the own-profile command."""
    websocket_api.async_register_command(hass, profile_update)
