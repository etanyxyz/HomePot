"""Month view and entry commands (plan §3 "Month" group).

Shared bills and their entries are visible to all active members; a
personal bill's entries are visible only to its owner (feedback round
3). A member may edit one occurrence directly (an edit marks it
overridden so later bill or income changes leave it alone). Payment
state is not tracked (feedback round 2).
"""

from __future__ import annotations

from datetime import date
from typing import Any

import probatio
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from ..services import entries as entry_service
from .auth import (
    ApiError,
    api_command,
    entry_view,
    positive_pence,
    require_active_member,
    require_runtime,
    service_errors,
    today,
)
from .session import EVENT_CHANGED


def _fire(hass: HomeAssistant) -> None:
    hass.bus.async_fire(EVENT_CHANGED, {"area": "entries"})


@api_command(
    {
        "type": "homepot/month/get",
        probatio.Optional("year"): int,
        probatio.Optional("month"): int,
    }
)
async def month_get(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The entries that fall due inside one month (default: this month).

    Only entries the caller may see: shared bills plus their own
    personal bills.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    year = msg.get("year", now.year)
    month = msg.get("month", now.month)
    try:
        date(year, month, 1)
    except ValueError as err:
        raise ApiError(
            "invalid", "year and month must be a valid calendar month"
        ) from err
    entries = entry_service.visible_month_entries(
        runtime.data, year, month, member["id"]
    )
    return {
        "year": year,
        "month": month,
        "entries": [
            entry_view(e) for e in sorted(entries, key=lambda e: e["due_date"])
        ],
    }


@api_command(
    {
        "type": "homepot/entries/update",
        "entry_id": str,
        probatio.Optional("name"): str,
        probatio.Optional("category"): str,
        probatio.Optional("amount"): int,
        probatio.Optional("shares"): dict,
    }
)
async def entries_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Edit an entry directly; it is marked overridden (plan §4).

    Another member's personal-bill entry answers ``not_found``.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    updates: dict[str, Any] = {}
    for field in ("name", "category"):
        if field in msg:
            updates[field] = msg[field]
    if "amount" in msg:
        updates["amount"] = positive_pence(msg["amount"], "amount")
    if "shares" in msg:
        shares = msg["shares"]
        if not isinstance(shares, dict) or any(
            not isinstance(v, int) or isinstance(v, bool) or v < 0
            for v in shares.values()
        ):
            raise ApiError(
                "invalid", "shares must map member ids to non-negative pence"
            )
        updates["shares"] = shares
    async with runtime.lock:
        with service_errors():
            current = entry_service.get_entry(runtime.data, msg["entry_id"])
            if not entry_service.entry_visible(runtime.data, current, member["id"]):
                raise KeyError(msg["entry_id"])
            entry = entry_service.update_entry(runtime.data, msg["entry_id"], updates)
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"entry": entry_view(entry)}


def register(hass: HomeAssistant) -> None:
    """Register the month and entry commands."""
    websocket_api.async_register_command(hass, month_get)
    websocket_api.async_register_command(hass, entries_update)
