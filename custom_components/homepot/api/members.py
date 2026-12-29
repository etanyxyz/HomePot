"""Member management commands; Home Assistant admins only (plan §3)."""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .. import store
from ..services import entries as entry_service
from ..services import members as member_service
from ..services.members import member_by_ha_user
from .auth import (
    NOT_FOUND,
    NOT_MEMBER,
    ApiError,
    api_command,
    member_view,
    require_runtime,
    today,
)
from .session import EVENT_CHANGED


def fire_changed(hass: HomeAssistant) -> None:
    """Tell subscribers that member data changed (plan §3)."""
    hass.bus.async_fire(EVENT_CHANGED, {"area": "members"})


@websocket_api.require_admin
@api_command({"type": "homepot/members/candidates"})
async def members_candidates(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """HA users who could join (plan §4: active, not system-generated)."""
    runtime = require_runtime(hass)
    users = await hass.auth.async_get_users()
    return {"candidates": member_service.candidate_views(runtime.data, users)}


@websocket_api.require_admin
@api_command({"type": "homepot/members/list"})
async def members_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Every member record, allow-listed."""
    runtime = require_runtime(hass)
    return {
        "members": [member_view(member) for member in runtime.data["members"].values()]
    }


@websocket_api.require_admin
@api_command(
    {
        "type": "homepot/members/set_active",
        "ha_user_id": str,
        "active": bool,
    }
)
async def members_set_active(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Turn a member on or off; the first activation creates the member.

    Turning a member off recalculates the household's equal and income
    splits among the rest and flags percent/amount splits that include
    them for review (plan §4); turning them back on reverses it.
    """
    runtime = require_runtime(hass)
    user = await hass.auth.async_get_user(msg["ha_user_id"])
    if user is None:
        raise ApiError(NOT_FOUND, "No such Home Assistant user")
    try:
        member = member_service.set_active(runtime.data, user, msg["active"])
    except KeyError:
        raise ApiError(NOT_FOUND, "No such member") from None
    entry_service.recalc_on_member_change(runtime.data, today(hass))
    await store.async_save_data(runtime)
    fire_changed(hass)
    return {"member": member_view(member)}


@api_command({"type": "homepot/members/roster"})
async def members_roster(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The household roster: who is in, with the public fields only.

    Every active member needs this to render splits, share labels and
    member pickers (plan §5); an HA admin who is not a member needs it
    for the members screen. Non-members are rejected like everywhere
    else. Only ``id``, ``display_name``, ``colour`` and ``active`` are
    returned — never ``ha_user_id`` or personal settings.
    """
    runtime = require_runtime(hass)
    member = member_by_ha_user(runtime.data, connection.user.id)
    if (member is None or not member["active"]) and not connection.user.is_admin:
        raise ApiError(NOT_MEMBER, "You are not a HomePot member")
    roster = sorted(
        runtime.data["members"].values(), key=lambda m: m["display_name"].lower()
    )
    return {
        "members": [
            {
                "id": m["id"],
                "display_name": m["display_name"],
                "colour": m["colour"],
                "active": m["active"],
            }
            for m in roster
        ]
    }


@websocket_api.require_admin
@api_command({"type": "homepot/members/erase", "member_id": str})
async def members_erase(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Erase a member's profile and private data (plan §4).

    Like turning a member off, the remaining active participants take
    over equal and income splits; percent and amount splits that named
    the erased member are flagged for review.
    """
    runtime = require_runtime(hass)
    if msg["member_id"] not in runtime.data["members"]:
        raise ApiError(NOT_FOUND, "No such member")
    member_service.erase_member(runtime.data, msg["member_id"])
    entry_service.recalc_on_member_change(runtime.data, today(hass))
    await store.async_save_data(runtime)
    fire_changed(hass)
    return {"erased": True}


def register(hass: HomeAssistant) -> None:
    """Register the member management commands."""
    websocket_api.async_register_command(hass, members_candidates)
    websocket_api.async_register_command(hass, members_list)
    websocket_api.async_register_command(hass, members_roster)
    websocket_api.async_register_command(hass, members_set_active)
    websocket_api.async_register_command(hass, members_erase)
