"""Bill records (plan §3 data model, §4 entries and history).

Shared bills — two or more participants in the split — are visible to
every active member (plan §1 rule 2). A bill whose split has exactly one
participant is that member's *personal* bill and is private to them
(feedback round 3): hidden from other members' listings, calendar,
summaries and sensors. A bill carries its split, a ``needs_review`` flag
and the month it was created — the backfill floor for its entries
(plan §4).
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any, Final

from ..store import BillRecord, SplitRecord, StoreData
from . import ConflictError

#: Fields a bill update may change (plan §3 data model).
BILL_FIELDS: Final[frozenset[str]] = frozenset(
    {
        "name",
        "category",
        "amount",
        "frequency",
        "one_off",
        "anchor_date",
        "split",
        "notes",
    }
)


def list_bills(data: StoreData) -> list[BillRecord]:
    """All bills, including other members' personal bills (internal only)."""
    return list(data["bills"].values())


def personal_owner(bill: BillRecord) -> str | None:
    """The member id of a personal bill, or ``None`` for a shared bill.

    Classification is automatic (feedback round 3): a bill whose split
    has exactly one participant belongs to that participant; two or more
    participants make it a shared household bill. A stored bill cannot
    have zero participants (creation requires at least one).
    """
    participants = bill["split"]["participants"]
    if len(participants) == 1:
        return participants[0]
    return None


def bill_visible_to(bill: BillRecord, member_id: str) -> bool:
    """Whether ``member_id`` may see ``bill``.

    Shared bills are visible to every active member; a personal bill is
    visible only to its owner.
    """
    owner = personal_owner(bill)
    return owner is None or owner == member_id


def visible_bills(data: StoreData, member_id: str) -> list[BillRecord]:
    """The bills one member may see: all shared bills plus their own
    personal bills."""
    return [bill for bill in data["bills"].values() if bill_visible_to(bill, member_id)]


def active_recurring_bills(data: StoreData, on_date: date) -> list[BillRecord]:
    """Recurring bills whose lifetime overlaps ``on_date``'s month.

    Plan §4's Budget view averages the household's recurring bills. A
    bill whose first due date is later this month is already one of
    this month's bills (its entry exists), and a bill that ended earlier
    this month was still due once — so a month counts a bill when its
    anchor month is on or before it and its end month is not before it.
    One-offs have no monthly average and never count.
    """
    year, month = on_date.year, on_date.month
    active: list[BillRecord] = []
    for bill in data["bills"].values():
        if bill["one_off"] or bill["frequency"] is None:
            continue
        anchor = date.fromisoformat(bill["anchor_date"])
        if (anchor.year, anchor.month) > (year, month):
            continue  # not started yet
        if bill["end_date"] is not None:
            end = date.fromisoformat(bill["end_date"])
            if (end.year, end.month) < (year, month):
                continue  # ended before this month
        active.append(bill)
    return active


def get_bill(data: StoreData, bill_id: str) -> BillRecord:
    bill = data["bills"].get(bill_id)
    if bill is None:
        raise KeyError(bill_id)
    return bill


def create_bill(
    data: StoreData,
    today: date,
    name: str,
    category: str,
    amount: int,
    one_off: bool,
    frequency: str | None,
    anchor_date: date,
    split: SplitRecord,
    notes: str = "",
) -> BillRecord:
    """Add a bill; its entries are created by the entry sync (plan §4)."""
    bill: BillRecord = {
        "id": str(uuid.uuid4()),
        "name": name,
        "category": category,
        "amount": amount,
        "one_off": one_off,
        "frequency": frequency,
        "anchor_date": anchor_date.isoformat(),
        "end_date": None,
        "split": split,
        "needs_review": False,
        "notes": notes,
        "created": today.isoformat(),
        "revision": 1,
    }
    data["bills"][bill["id"]] = bill
    return bill


def update_bill(
    data: StoreData, bill_id: str, updates: dict[str, Any], revision: int
) -> BillRecord:
    """Apply validated changes and bump the revision.

    A stale ``revision`` raises :class:`ConflictError` (plan §3). The
    caller recalculates the bill's entries afterwards.
    """
    bill = get_bill(data, bill_id)
    if bill["revision"] != revision:
        raise ConflictError(bill_id)
    for field in BILL_FIELDS:
        if field in updates:
            bill[field] = updates[field]  # type: ignore[literal-required]
    bill["revision"] += 1
    return bill


def end_bill(data: StoreData, bill_id: str, end_date: date) -> BillRecord:
    """End a bill on ``end_date``; its history is kept (plan §4)."""
    bill = get_bill(data, bill_id)
    bill["end_date"] = end_date.isoformat()
    return bill


def delete_bill(data: StoreData, bill_id: str) -> None:
    """Delete a bill and its entries (plan §4).

    Payment state is not tracked (feedback round 2), so a bill can
    always be deleted; "End bill" remains for stopping a recurring bill
    while keeping its history.
    """
    get_bill(data, bill_id)
    del data["bills"][bill_id]
    for entry_id in [
        entry["id"] for entry in data["entries"].values() if entry["bill_id"] == bill_id
    ]:
        del data["entries"][entry_id]
