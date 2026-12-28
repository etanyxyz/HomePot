"""Month view and entry commands (plan §3 "Month" group).

Bills and their entries are visible to all active members; a member ticks
their own or others' shares paid, skips an occurrence, or edits one
directly (an edit marks it overridden so later changes leave it alone).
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
    iso_date,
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
    """The entries that fall due inside one month (default: this month)."""
    runtime = require_runtime(hass)
    require_active_member(hass, connection)
    now = today(hass)
    year = msg.get("year", now.year)
    month = msg.get("month", now.month)
    try:
        date(year, month, 1)
    except ValueError as err:
        raise ApiError(
            "invalid", "year and month must be a valid calendar month"
        ) from err
    entries = entry_service.month_entries(runtime.data, year, month)
    return {
        "year": year,
        "month": month,
        "entries": [
            entry_view(e) for e in sorted(entries, key=lambda e: e["due_date"])
        ],
    }


@api_command(
    {
        "type": "homepot/entries/set_share_paid",
        "entry_id": str,
        "member_id": str,
        probatio.Optional("paid_on"): str,
    }
)
async def entries_set_share_paid(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Mark one participant's share of an entry paid."""
    runtime = require_runtime(hass)
    require_active_member(hass, connection)
    paid_on = iso_date(msg.get("paid_on", today(hass).isoformat()), "paid_on")
    async with runtime.lock:
        with service_errors():
            entry = entry_service.set_share_paid(
                runtime.data, msg["entry_id"], msg["member_id"], paid_on
            )
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"entry": entry_view(entry)}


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
    """Edit an entry directly; it is marked overridden (plan §4)."""
    runtime = require_runtime(hass)
    require_active_member(hass, connection)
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
            entry = entry_service.update_entry(runtime.data, msg["entry_id"], updates)
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"entry": entry_view(entry)}


@api_command({"type": "homepot/entries/skip", "entry_id": str})
async def entries_skip(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Skip an entry so it is not chased."""
    runtime = require_runtime(hass)
    require_active_member(hass, connection)
    async with runtime.lock:
        with service_errors():
            entry = entry_service.skip_entry(runtime.data, msg["entry_id"])
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"entry": entry_view(entry)}


def register(hass: HomeAssistant) -> None:
    """Register the month and entry commands."""
    websocket_api.async_register_command(hass, month_get)
    websocket_api.async_register_command(hass, entries_set_share_paid)
    websocket_api.async_register_command(hass, entries_update)
    websocket_api.async_register_command(hass, entries_skip)
