"""Income records (plan §3 data model, §4 splits).

A member's income feeds income-method splits. Changing an amount is
stored as an end date on the old record plus a new record, so the monthly
figure that was in force stays correct for past months (plan §3). Income
is private to its owner (plan §1 rule 1).
"""

from __future__ import annotations

import uuid
from datetime import date, timedelta
from typing import Any, Final

from ..store import IncomeRecord, StoreData
from . import ConflictError

#: Fields that change the monthly figure, so a change needs a new record.
_FIGURE_FIELDS: Final[frozenset[str]] = frozenset(
    {"amount", "frequency", "one_off", "anchor_date"}
)


def list_incomes(data: StoreData, member_id: str) -> list[IncomeRecord]:
    """One member's income records, oldest first (private to them)."""
    return [
        income
        for income in data["incomes"].values()
        if income["member_id"] == member_id
    ]


def get_income(data: StoreData, income_id: str, member_id: str) -> IncomeRecord:
    """Fetch one of the caller's own income records, or raise ``KeyError``."""
    income = data["incomes"].get(income_id)
    if income is None or income["member_id"] != member_id:
        raise KeyError(income_id)
    return income


def _new_income(
    data: StoreData,
    member_id: str,
    name: str,
    amount: int,
    one_off: bool,
    frequency: str | None,
    anchor_date: date,
) -> IncomeRecord:
    income: IncomeRecord = {
        "id": str(uuid.uuid4()),
        "member_id": member_id,
        "name": name,
        "amount": amount,
        "one_off": one_off,
        "frequency": frequency,
        "anchor_date": anchor_date.isoformat(),
        "end_date": None,
        "revision": 1,
    }
    data["incomes"][income["id"]] = income
    return income


def create_income(
    data: StoreData,
    member_id: str,
    name: str,
    amount: int,
    one_off: bool,
    frequency: str | None,
    anchor_date: date,
) -> IncomeRecord:
    """Add an income record for a member."""
    return _new_income(data, member_id, name, amount, one_off, frequency, anchor_date)


def end_income(
    data: StoreData, income_id: str, member_id: str, end_date: date
) -> IncomeRecord:
    """End an income record on ``end_date``; history is kept."""
    income = get_income(data, income_id, member_id)
    income["end_date"] = end_date.isoformat()
    return income


def delete_income(data: StoreData, income_id: str, member_id: str) -> None:
    """Remove an income record outright."""
    get_income(data, income_id, member_id)
    del data["incomes"][income_id]


def update_income(
    data: StoreData,
    income_id: str,
    member_id: str,
    updates: dict[str, Any],
    revision: int,
    today: date,
) -> IncomeRecord:
    """Apply changes to an income record.

    A stale ``revision`` raises :class:`ConflictError`. Changing the amount,
    frequency or anchor ends the old record the day before the new anchor
    and creates a new one, so past months keep the figure that was in force
    (plan §3); a name-only change mutates in place and bumps the revision.
    """
    income = get_income(data, income_id, member_id)
    if income["revision"] != revision:
        raise ConflictError(income_id)

    if not _FIGURE_FIELDS & updates.keys():
        if "name" in updates:
            income["name"] = updates["name"]
        income["revision"] += 1
        return income

    new_anchor = _parse_date(updates.get("anchor_date")) or today
    income["end_date"] = (new_anchor - timedelta(days=1)).isoformat()
    new_one_off = bool(updates.get("one_off", income["one_off"]))
    new_frequency = updates.get("frequency", income["frequency"])
    if new_one_off:
        new_frequency = None
    return _new_income(
        data,
        member_id,
        name=str(updates.get("name", income["name"])),
        amount=int(updates.get("amount", income["amount"])),
        one_off=new_one_off,
        frequency=new_frequency,
        anchor_date=new_anchor,
    )


def _parse_date(value: str | None) -> date | None:
    return date.fromisoformat(value) if value else None
