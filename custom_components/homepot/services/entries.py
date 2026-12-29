"""Dated bill entries: sync, reconcile, recompute, direct edit (plan §4).

Entries are created idempotently on ``(bill_id, due_date)`` for the months
from the bill's floor (the later of its anchor month and creation month) up
to the current month; future months are never stored. Editing a bill or an
income recalculates only non-overridden entries from the current month
onwards — past months are history. Payment state is not tracked
(feedback round 2): an entry is a due occurrence with its shares.

A bill change can also move the schedule itself (anchor, frequency,
one-off, end date): ``reconcile_bill_entries`` makes the current month's
entries match the new schedule, dropping stale ones and creating the
missing ones. Turning a member off recalculates equal and income
splits among the remaining active participants; percent and amount
splits with a turned-off participant are flagged "Needs review" and
create no new entries until the split is fixed.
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
from .bills import bill_visible_to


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


def active_participants(data: StoreData, bill: BillRecord) -> list[str]:
    """The bill's split participants that are still active members.

    Turning a member off keeps them in the stored split (their data is
    kept) but takes them out of the equal and income divisions (plan §4
    members: "recalculate among the rest").
    """
    members = data["members"]
    return [
        member_id
        for member_id in bill["split"]["participants"]
        if (member := members.get(member_id)) is not None and member["active"]
    ]


def split_blocked(data: StoreData, bill: BillRecord) -> bool:
    """Whether the bill's split cannot be applied until it is fixed (plan §4).

    Percent and amount splits have fixed weights: when a participant is
    turned off they cannot be redistributed automatically, so the bill
    is flagged "Needs review" and creates no new entries until fixed.
    Equal and income splits recalculate among the remaining active
    participants — which needs at least one active participant left.
    """
    split = bill["split"]
    active = active_participants(data, bill)
    if not active:
        return True
    if split["method"] in (SplitMethod.PERCENT.value, SplitMethod.AMOUNT.value):
        return len(active) != len(split["participants"])
    return False


def bill_needs_review(data: StoreData, bill: BillRecord, today: date) -> bool:
    """Whether the bill's split needs attention (plan §4).

    A blocked split is flagged; an income split with no consented income
    among its active participants falls back to equal and is flagged
    too (the flag clears itself once income exists).
    """
    if split_blocked(data, bill):
        return True
    if SplitMethod(bill["split"]["method"]) is SplitMethod.INCOME:
        incomes = income_by_member(data, active_participants(data, bill), today)
        return sum(incomes.values()) == 0
    return False


def compute_entry_shares(
    data: StoreData, bill: BillRecord, due: date
) -> dict[str, int]:
    """Member-id → pence for one occurrence of ``bill`` on ``due``.

    Equal and income splits divide among the active participants only
    (plan §4: turning a member off recalculates among the rest); percent
    and amount splits keep their fixed weights. An income split with no
    income among the participants falls back to equal (split_income).
    """
    split = bill["split"]
    method = SplitMethod(split["method"])
    if method in (SplitMethod.EQUAL, SplitMethod.INCOME):
        participants = active_participants(data, bill)
        if not participants:
            return {}  # nobody active left: blocked, no shares
        incomes = (
            income_by_member(data, participants, due)
            if method is SplitMethod.INCOME
            else {}
        )
        return compute_shares(
            method, bill["amount"], participants, split["values"], incomes
        )
    return compute_shares(
        method, bill["amount"], split["participants"], split["values"], {}
    )


def sync_bill_entries(
    data: StoreData, bill: BillRecord, today: date
) -> list[EntryRecord]:
    """Create any missing entries for ``bill`` up to the current month.

    A blocked split creates no entries until it is fixed and is flagged
    "Needs review" (plan §4). The bill's review flag is refreshed on
    every sync.
    """
    if split_blocked(data, bill):
        bill["needs_review"] = True
        return []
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
                "overridden": False,
            }
            data["entries"][entry["id"]] = entry
            made.append(entry)
    bill["needs_review"] = bill_needs_review(data, bill, today)
    return made


def sync_all_entries(data: StoreData, today: date) -> list[EntryRecord]:
    """Create any missing entries for every bill (setup, midnight, changes)."""
    made: list[EntryRecord] = []
    for bill in data["bills"].values():
        made.extend(sync_bill_entries(data, bill, today))
    return made


def reconcile_bill_entries(
    data: StoreData, bill: BillRecord, today: date
) -> list[EntryRecord]:
    """Make ``bill``'s current-month entries match its schedule (plan §4).

    After a bill change the current month's non-overridden entries whose
    due date the new schedule no longer produces are removed (with any
    reminder claims pointing at them), and the missing ones for the new
    schedule are created. Overridden entries and past months are history
    and stay.
    """
    anchor = date.fromisoformat(bill["anchor_date"])
    frequency = _frequency(bill["frequency"])
    end = date.fromisoformat(bill["end_date"]) if bill["end_date"] else None
    wanted = {
        due
        for due in due_dates_in_month(anchor, frequency, today.year, today.month)
        if end is None or due <= end
    }
    stale = [
        entry
        for entry in data["entries"].values()
        if entry["bill_id"] == bill["id"]
        and _entry_month(entry) == (today.year, today.month)
        and not entry["overridden"]
        and date.fromisoformat(entry["due_date"]) not in wanted
    ]
    for entry in stale:
        prefix = f"{entry['id']}:"
        for key in [k for k in data["reminders_sent"] if k.startswith(prefix)]:
            del data["reminders_sent"][key]
        del data["entries"][entry["id"]]
    return sync_bill_entries(data, bill, today)


def recompute_bill_entries(data: StoreData, bill: BillRecord, today: date) -> int:
    """Recalculate non-overridden entries from the current month onwards.

    A blocked split keeps its stored entries untouched (no partial
    recalculation while flagged) and is flagged "Needs review"; the
    review flag of every other bill is re-evaluated as well.
    """
    if split_blocked(data, bill):
        bill["needs_review"] = True
        return 0
    changed = 0
    for entry in data["entries"].values():
        if entry["bill_id"] != bill["id"]:
            continue
        due = date.fromisoformat(entry["due_date"])
        if not should_recompute(due, today, entry["overridden"]):
            continue
        entry["amount"] = bill["amount"]
        entry["name"] = bill["name"]
        entry["category"] = bill["category"]
        entry["shares"] = compute_entry_shares(data, bill, due)
        changed += 1
    bill["needs_review"] = bill_needs_review(data, bill, today)
    return changed


def recompute_income_entries(data: StoreData, today: date) -> int:
    """Recalculate income-method entries after an income change."""
    changed = 0
    for bill in data["bills"].values():
        if bill["split"]["method"] != SplitMethod.INCOME.value:
            continue
        changed += recompute_bill_entries(data, bill, today)
    return changed


def recalc_on_member_change(data: StoreData, today: date) -> int:
    """Recalculate entries after a member is turned on or off (plan §4).

    Equal and income splits recalculate among the remaining active
    participants; percent and amount splits with a turned-off
    participant are flagged "Needs review" (and create no entries until
    fixed). Turning the member back on reverses both.
    """
    changed = 0
    for bill in data["bills"].values():
        changed += recompute_bill_entries(data, bill, today)
    return changed


def get_entry(data: StoreData, entry_id: str) -> EntryRecord:
    entry = data["entries"].get(entry_id)
    if entry is None:
        raise KeyError(entry_id)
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


def entry_visible(data: StoreData, entry: EntryRecord, member_id: str) -> bool:
    """Whether ``member_id`` may see ``entry``.

    An entry follows its bill: personal bills are private to their owner
    (feedback round 3). A legacy entry whose bill record is gone counts
    as shared so history is never silently hidden.
    """
    bill = data["bills"].get(entry["bill_id"])
    if bill is None:
        return True
    return bill_visible_to(bill, member_id)


def visible_month_entries(
    data: StoreData, year: int, month: int, member_id: str
) -> list[EntryRecord]:
    """The entries due in one month that ``member_id`` may see."""
    return [
        entry
        for entry in month_entries(data, year, month)
        if entry_visible(data, entry, member_id)
    ]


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
