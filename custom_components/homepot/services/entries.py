"""Dated bill entries: sync, recompute, pay, skip (plan §4).

Entries are created idempotently on ``(bill_id, due_date)`` for the months
from the bill's floor (the later of its anchor month and creation month) up
to the current month; future months are never stored. Editing a bill or an
income recalculates only unpaid, non-overridden entries from the current
month onwards — paid shares and past months are history.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any

from ..domain.entries import (
    active_recurring_income_pence,
    compute_shares,
    should_recompute,
    sync_months,
)
from ..domain.models import Frequency, IncomeInput, SplitMethod, frequency_from_name
from ..domain.recurrence import due_dates_in_month
from ..store import BillRecord, EntryRecord, StoreData


def _frequency(frequency: str | None) -> Frequency | None:
    return frequency_from_name(frequency) if frequency else None


def _income_inputs(data: StoreData) -> list[IncomeInput]:
    return [
        IncomeInput(
            member_id=income["member_id"],
            amount_pence=income["amount"],
            frequency=_frequency(income["frequency"]),
            anchor_date=date.fromisoformat(income["anchor_date"]),
            end_date=date.fromisoformat(income["end_date"])
            if income["end_date"]
            else None,
        )
        for income in data["incomes"].values()
    ]


def income_by_member(
    data: StoreData, participant_ids: list[str], as_of: date
) -> dict[str, int]:
    """Consent-filtered monthly income per participant (plan §1 rule 3).

    A participant who is not an active member, or who has turned off
    ``share_income_for_splits``, contributes 0 — their income is never used
    without consent.
    """
    inputs = _income_inputs(data)
    result: dict[str, int] = {}
    for member_id in participant_ids:
        member = data["members"].get(member_id)
        if (
            member is None
            or not member["active"]
            or not member["share_income_for_splits"]
        ):
            result[member_id] = 0
            continue
        result[member_id] = active_recurring_income_pence(inputs, member_id, as_of)
    return result


def compute_entry_shares(
    data: StoreData, bill: BillRecord, due: date
) -> dict[str, int]:
    """Member-id → pence for one occurrence of ``bill`` on ``due``."""
    split = bill["split"]
    method = SplitMethod(split["method"])
    incomes = (
        income_by_member(data, split["participants"], due)
        if method is SplitMethod.INCOME
        else {}
    )
    if method is SplitMethod.INCOME:
        # Plan §4: nobody with income → the split falls back to equal
        # (split_income) and the bill is flagged "Needs review". The
        # flag is re-evaluated on every recalculation, so it clears
        # itself once income exists.
        bill["needs_review"] = sum(incomes.values()) == 0
    return compute_shares(
        method, bill["amount"], split["participants"], split["values"], incomes
    )


def sync_bill_entries(
    data: StoreData, bill: BillRecord, today: date
) -> list[EntryRecord]:
    """Create any missing entries for ``bill`` up to the current month."""
    anchor = date.fromisoformat(bill["anchor_date"])
    created = date.fromisoformat(bill["created"])
    frequency = _frequency(bill["frequency"])
    end = date.fromisoformat(bill["end_date"]) if bill["end_date"] else None
    existing = {
        (entry["bill_id"], entry["due_date"]) for entry in data["entries"].values()
    }

    made: list[EntryRecord] = []
    for year, month in sync_months(anchor, frequency, created, today):
        for due in due_dates_in_month(anchor, frequency, year, month):
            if end is not None and due > end:
                continue
            if (bill["id"], due.isoformat()) in existing:
                continue
            entry: EntryRecord = {
                "id": str(uuid.uuid4()),
                "bill_id": bill["id"],
                "due_date": due.isoformat(),
                "name": bill["name"],
                "category": bill["category"],
                "amount": bill["amount"],
                "shares": compute_entry_shares(data, bill, due),
                "paid": {},
                "skipped": False,
                "overridden": False,
            }
            data["entries"][entry["id"]] = entry
            made.append(entry)
    return made


def sync_all_entries(data: StoreData, today: date) -> list[EntryRecord]:
    """Create any missing entries for every bill (setup, midnight, changes)."""
    made: list[EntryRecord] = []
    for bill in data["bills"].values():
        made.extend(sync_bill_entries(data, bill, today))
    return made


def recompute_bill_entries(data: StoreData, bill: BillRecord, today: date) -> int:
    """Recalculate unpaid, non-overridden entries from the current month."""
    changed = 0
    for entry in data["entries"].values():
        if entry["bill_id"] != bill["id"]:
            continue
        due = date.fromisoformat(entry["due_date"])
        if not should_recompute(due, today, bool(entry["paid"]), entry["overridden"]):
            continue
        entry["amount"] = bill["amount"]
        entry["name"] = bill["name"]
        entry["category"] = bill["category"]
        entry["shares"] = compute_entry_shares(data, bill, due)
        changed += 1
    return changed


def recompute_income_entries(data: StoreData, today: date) -> int:
    """Recalculate unpaid income-method entries after an income change."""
    changed = 0
    for bill in data["bills"].values():
        if bill["split"]["method"] != SplitMethod.INCOME.value:
            continue
        changed += recompute_bill_entries(data, bill, today)
    return changed


def get_entry(data: StoreData, entry_id: str) -> EntryRecord:
    entry = data["entries"].get(entry_id)
    if entry is None:
        raise KeyError(entry_id)
    return entry


def set_share_paid(
    data: StoreData, entry_id: str, member_id: str, paid_on: date
) -> EntryRecord:
    """Mark one participant's share of an entry paid on ``paid_on``."""
    entry = get_entry(data, entry_id)
    if member_id not in entry["shares"]:
        raise KeyError(member_id)
    entry["paid"][member_id] = paid_on.isoformat()
    return entry


def skip_entry(data: StoreData, entry_id: str) -> EntryRecord:
    """Skip an entry so it is not chased (plan §3 month commands)."""
    entry = get_entry(data, entry_id)
    entry["skipped"] = True
    return entry


def update_entry(
    data: StoreData, entry_id: str, updates: dict[str, Any]
) -> EntryRecord:
    """Apply a direct edit and mark the entry overridden (plan §4).

    An overridden entry is never recalculated by a bill or income change.
    """
    entry = get_entry(data, entry_id)
    for field in ("name", "category", "amount", "due_date", "shares"):
        if field in updates:
            entry[field] = updates[field]
    entry["overridden"] = True
    return entry


def month_entries(data: StoreData, year: int, month: int) -> list[EntryRecord]:
    """The entries that fall due inside one calendar month."""
    return [
        entry
        for entry in data["entries"].values()
        if _entry_month(entry) == (year, month)
    ]


def _entry_month(entry: EntryRecord) -> tuple[int, int]:
    due = date.fromisoformat(entry["due_date"])
    return (due.year, due.month)
