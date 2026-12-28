"""Income commands; a member manages only their own income (plan §3).

Income is private to its owner (plan §1 rule 1). Changing an amount is
stored as an end date on the old record plus a new record, and any income
change recalculates unpaid income-method bill entries from the current
month (plan §3/§4).
"""

from __future__ import annotations

from datetime import date
from typing import Any

import probatio
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .. import store
from ..services import entries as entry_service
from ..services import incomes as income_service
from .auth import (
    api_command,
    frequency_name,
    income_view,
    iso_date,
    positive_pence,
    require_active_member,
    require_runtime,
    service_errors,
    today,
)
from .session import EVENT_CHANGED


def _recompute_income(runtime: store.HomePotRuntime, now: date) -> None:
    """Recalculate unpaid income-method entries after an income change."""
    entry_service.recompute_income_entries(runtime.data, now)


@api_command({"type": "homepot/incomes/list"})
async def incomes_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The caller's own income records."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    incomes = income_service.list_incomes(runtime.data, member["id"])
    return {"incomes": [income_view(i) for i in incomes]}


@api_command(
    {
        "type": "homepot/incomes/create",
        "name": str,
        "amount": int,
        "one_off": bool,
        probatio.Optional("frequency"): probatio.Any(None, str),
        "anchor_date": str,
    }
)
async def incomes_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Add one of the caller's income records."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    one_off = msg["one_off"]
    amount = positive_pence(msg["amount"], "amount")
    frequency = frequency_name(msg.get("frequency"), one_off)
    anchor = iso_date(msg["anchor_date"], "anchor_date")
    now = today(hass)

    async with runtime.lock:
        with service_errors():
            income = income_service.create_income(
                runtime.data,
                member["id"],
                msg["name"],
                amount,
                one_off,
                frequency,
                anchor,
            )
            _recompute_income(runtime, now)
        await runtime.store.async_save(runtime.data)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "incomes"})
    return {"income": income_view(income)}


@api_command(
    {
        "type": "homepot/incomes/update",
        "income_id": str,
        "revision": int,
        probatio.Optional("name"): str,
        probatio.Optional("amount"): int,
        probatio.Optional("one_off"): bool,
        probatio.Optional("frequency"): probatio.Any(None, str),
        probatio.Optional("anchor_date"): str,
    }
)
async def incomes_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Change an income record; a figure change ends the old and starts a new."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    updates: dict[str, Any] = {}
    for field in ("name", "amount", "one_off", "frequency", "anchor_date"):
        if field in msg:
            updates[field] = msg[field]
    if "amount" in updates:
        updates["amount"] = positive_pence(updates["amount"], "amount")
    if updates.get("frequency") is not None:
        frequency_name(updates["frequency"], one_off=False)
    if "anchor_date" in updates:
        iso_date(updates["anchor_date"], "anchor_date")

    now = today(hass)
    async with runtime.lock:
        with service_errors():
            income = income_service.update_income(
                runtime.data,
                msg["income_id"],
                member["id"],
                updates,
                msg["revision"],
                now,
            )
            _recompute_income(runtime, now)
        await runtime.store.async_save(runtime.data)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "incomes"})
    return {"income": income_view(income)}


@api_command({"type": "homepot/incomes/end", "income_id": str, "end_date": str})
async def incomes_end(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """End an income record on a date; history is kept."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    end_date = iso_date(msg["end_date"], "end_date")
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            income = income_service.end_income(
                runtime.data, msg["income_id"], member["id"], end_date
            )
            _recompute_income(runtime, now)
        await runtime.store.async_save(runtime.data)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "incomes"})
    return {"income": income_view(income)}


@api_command({"type": "homepot/incomes/delete", "income_id": str})
async def incomes_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Remove one of the caller's income records."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            income_service.delete_income(runtime.data, msg["income_id"], member["id"])
            _recompute_income(runtime, now)
        await runtime.store.async_save(runtime.data)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "incomes"})
    return {"deleted": True}


def register(hass: HomeAssistant) -> None:
    """Register the income commands."""
    websocket_api.async_register_command(hass, incomes_list)
    websocket_api.async_register_command(hass, incomes_create)
    websocket_api.async_register_command(hass, incomes_update)
    websocket_api.async_register_command(hass, incomes_end)
    websocket_api.async_register_command(hass, incomes_delete)
