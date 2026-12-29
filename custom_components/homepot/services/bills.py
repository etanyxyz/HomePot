"""Bill records (plan §3 data model, §4 entries and history).

Bills and their splits are visible to every active member (plan §1 rule
2). A bill carries its split, a ``needs_review`` flag and the month it was
created — the backfill floor for its entries (plan §4).
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any, Final

from ..store import BillRecord, SplitRecord, StoreData
from . import ConflictError, PaidError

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
    """All bills — visible to every member (plan §1 rule 2)."""
    return list(data["bills"].values())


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
    caller recalculates the bill's unpaid entries afterwards.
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
    """Delete a bill and its entries, only when no share was ever paid.

    Otherwise raises :class:`PaidError` and the caller offers "End bill"
    instead (plan §4).
    """
    get_bill(data, bill_id)
    for entry in data["entries"].values():
        if entry["bill_id"] == bill_id and entry["paid"]:
            raise PaidError(bill_id)
    del data["bills"][bill_id]
    for entry_id in [
        entry["id"] for entry in data["entries"].values() if entry["bill_id"] == bill_id
    ]:
        del data["entries"][entry_id]
