"""Bill commands; visible to and managed by every active member (plan §3).

Shared bills, their splits and joint goals are visible to all active
members (plan §1 rule 2). A bill with only one participant in its split
is that member's personal bill and is private to them (feedback round 3):
other members cannot list, read, edit, end, delete or see its entries. A
bill's split is validated before anything is mutated, so a rejected split
never leaves a partial store. Creating a bill syncs its entries; editing
one recalculates its entries.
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
from ..domain.models import SplitMethod
from ..domain.splits import PERCENT_TOTAL
from ..services import bills as bill_service
from ..services import entries as entry_service
from .auth import (
    ApiError,
    api_command,
    bill_view,
    frequency_name,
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


def _validate_split(data: store.StoreData, split: dict[str, Any], amount: int) -> None:
    """Check the split structure and totals before any mutation (plan §4)."""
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
    elif method is SplitMethod.AMOUNT:
        if len(values) != len(participants):
            raise ApiError("invalid", "amount split needs one value per participant")
        if sum(values) != amount:
            raise ApiError("invalid", "amount split must total the bill")


def _fire(hass: HomeAssistant) -> None:
    hass.bus.async_fire(EVENT_CHANGED, {"area": "bills"})


def _check_personal_owner(split: dict[str, Any], member_id: str) -> None:
    """A personal (single-participant) bill must belong to the caller.

    Creating or editing a bill into a personal bill for someone else
    would hide it from its own owner, so it is rejected.
    """
    participants = split.get("participants") or []
    if len(participants) == 1 and participants[0] != member_id:
        raise ApiError("invalid", "a personal bill must belong to you")


def _require_visible_bill(
    data: store.StoreData, bill_id: str, member_id: str
) -> store.BillRecord:
    """The bill if the caller may see it, else ``not_found``.

    Hidden personal bills answer exactly like missing ones so their
    existence never leaks.
    """
    bill = bill_service.get_bill(data, bill_id)
    if not bill_service.bill_visible_to(bill, member_id):
        raise KeyError(bill_id)
    return bill


def _bill_payload(
    data: store.StoreData, bill: store.BillRecord, now: date
) -> dict[str, Any]:
    """The bill view plus ``shares``: each participant's share of the
    bill's next occurrence (the same calculator entries use), so the
    Bills list can show the member's own share beside the total.
    """
    return {
        **bill_view(bill),
        "shares": entry_service.compute_entry_shares(data, bill, now),
    }


def _bill_fields(
    msg: dict[str, Any], data: store.StoreData, amount: int
) -> dict[str, Any]:
    """Extract and validate the mutable bill fields from a message."""
    fields: dict[str, Any] = {}
    for field in ("name", "category", "notes"):
        if field in msg:
            fields[field] = msg[field]
    if "amount" in msg:
        fields["amount"] = positive_pence(msg["amount"], "amount")
        amount = fields["amount"]
    if "one_off" in msg:
        fields["one_off"] = msg["one_off"]
    if "frequency" in msg and msg["frequency"] is not None:
        frequency_name(msg["frequency"], one_off=False)
        fields["frequency"] = msg["frequency"]
    if "anchor_date" in msg:
        iso_date(msg["anchor_date"], "anchor_date")
        fields["anchor_date"] = msg["anchor_date"]
    if "split" in msg:
        split = msg["split"]
        _validate_split(data, split, amount)
        fields["split"] = split
    return fields


@api_command({"type": "homepot/bills/list"})
async def bills_list(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The bills the caller may see (shared + own personal), with shares."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    return {
        "bills": [
            _bill_payload(runtime.data, bill, now)
            for bill in bill_service.visible_bills(runtime.data, member["id"])
        ]
    }


@api_command(
    {
        "type": "homepot/bills/create",
        "name": str,
        "category": str,
        "amount": int,
        "one_off": bool,
        probatio.Optional("frequency"): probatio.Any(None, str),
        "anchor_date": str,
        "split": _SPLIT_SCHEMA,
        probatio.Optional("notes"): str,
    }
)
async def bills_create(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Add a bill and create its current-month entries.

    A single-participant split creates the caller's personal bill.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    one_off = msg["one_off"]
    amount = positive_pence(msg["amount"], "amount")
    frequency = frequency_name(msg.get("frequency"), one_off)
    anchor = iso_date(msg["anchor_date"], "anchor_date")
    _validate_split(runtime.data, msg["split"], amount)
    _check_personal_owner(msg["split"], member["id"])
    now = today(hass)

    async with runtime.lock:
        with service_errors():
            bill = bill_service.create_bill(
                runtime.data,
                now,
                msg["name"],
                msg["category"],
                amount,
                one_off,
                frequency,
                anchor,
                msg["split"],
                msg.get("notes", ""),
            )
            entry_service.sync_bill_entries(runtime.data, bill, now)
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"bill": _bill_payload(runtime.data, bill, now)}


@api_command(
    {
        "type": "homepot/bills/update",
        "bill_id": str,
        "revision": int,
        probatio.Optional("name"): str,
        probatio.Optional("category"): str,
        probatio.Optional("amount"): int,
        probatio.Optional("one_off"): bool,
        probatio.Optional("frequency"): probatio.Any(None, str),
        probatio.Optional("anchor_date"): str,
        probatio.Optional("split"): _SPLIT_SCHEMA,
        probatio.Optional("notes"): str,
    }
)
async def bills_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Edit a bill, then resync and recalculate its entries.

    A schedule change (anchor, frequency, one-off, end date) moves the
    current month's entries with it — plan §4: entries are
    created "after any bill change", not only at midnight.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            current = _require_visible_bill(runtime.data, msg["bill_id"], member["id"])
            amount = msg.get("amount", current["amount"])
            fields = _bill_fields(msg, runtime.data, amount)
            if "split" in fields:
                _check_personal_owner(fields["split"], member["id"])
            bill = bill_service.update_bill(
                runtime.data, msg["bill_id"], fields, msg["revision"]
            )
            entry_service.reconcile_bill_entries(runtime.data, bill, now)
            entry_service.recompute_bill_entries(runtime.data, bill, now)
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"bill": _bill_payload(runtime.data, bill, now)}


@api_command({"type": "homepot/bills/end", "bill_id": str, "end_date": str})
async def bills_end(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """End a bill on a date; its history is kept (plan §4).

    Current-month entries after the end date disappear with the
    schedule; overridden ones stay as history.
    """
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    end_date = iso_date(msg["end_date"], "end_date")
    now = today(hass)
    async with runtime.lock:
        with service_errors():
            _require_visible_bill(runtime.data, msg["bill_id"], member["id"])
            bill = bill_service.end_bill(runtime.data, msg["bill_id"], end_date)
            entry_service.reconcile_bill_entries(runtime.data, bill, now)
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"bill": _bill_payload(runtime.data, bill, now)}


@api_command({"type": "homepot/bills/delete", "bill_id": str})
async def bills_delete(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Delete a bill and its entries (plan §4)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    async with runtime.lock:
        with service_errors():
            _require_visible_bill(runtime.data, msg["bill_id"], member["id"])
            bill_service.delete_bill(runtime.data, msg["bill_id"])
        await runtime.store.async_save(runtime.data)
    _fire(hass)
    return {"deleted": True}


@api_command(
    {
        "type": "homepot/bills/preview_split",
        "amount": int,
        "split": _SPLIT_SCHEMA,
    }
)
async def bills_preview_split(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Compute a split's shares without storing anything (plan §3)."""
    runtime = require_runtime(hass)
    require_active_member(hass, connection)
    amount = positive_pence(msg["amount"], "amount")
    split = msg["split"]
    _validate_split(runtime.data, split, amount)
    method = SplitMethod(split["method"])
    incomes = (
        entry_service.income_by_member(runtime.data, split["participants"], today(hass))
        if method is SplitMethod.INCOME
        else {}
    )
    shares = compute_shares(
        method, amount, split["participants"], split.get("values") or [], incomes
    )
    return {"shares": shares}


def register(hass: HomeAssistant) -> None:
    """Register the bill commands."""
    websocket_api.async_register_command(hass, bills_list)
    websocket_api.async_register_command(hass, bills_create)
    websocket_api.async_register_command(hass, bills_update)
    websocket_api.async_register_command(hass, bills_end)
    websocket_api.async_register_command(hass, bills_delete)
    websocket_api.async_register_command(hass, bills_preview_split)
