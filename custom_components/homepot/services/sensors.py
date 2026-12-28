"""Household-level sensor figures (plan §6).

Every figure here is household-level — bills, the next due date, joint
goals — so publishing them as HA entities leaks no private data (plan
§1 rule 5, §6: "Create no sensor from private data"). Money is integer
pence throughout; the sensor entities are a thin presentation layer
over these pure functions.

"Active recurring bill" matches the Budget view (plan §4): recurring,
anchored on or before today, and not ended before today. One-offs have
no monthly average and are excluded from the monthly/yearly totals.
"""

from __future__ import annotations

from datetime import date

from ..domain.models import frequency_from_name
from ..domain.money import annual_pence, recurring_monthly_average_pence
from ..store import BillRecord, StoreData
from . import entries as entry_service
from .goals import saved_for


def _active_recurring_bills(data: StoreData, today: date) -> list[BillRecord]:
    """Recurring bills running as of ``today`` (the Budget view's set)."""
    active: list[BillRecord] = []
    for bill in data["bills"].values():
        if bill["one_off"] or bill["frequency"] is None:
            continue
        if date.fromisoformat(bill["anchor_date"]) > today:
            continue  # not started yet
        if (
            bill["end_date"] is not None
            and date.fromisoformat(bill["end_date"]) < today
        ):
            continue  # already ended
        active.append(bill)
    return active


def monthly_bills_total(data: StoreData, today: date) -> int:
    """The household's monthly bill figure (pence): summed monthly averages.

    The Budget view's monthly number (plan §4): each active recurring
    bill contributes its monthly average; one-offs contribute nothing.
    """
    total = 0
    for bill in _active_recurring_bills(data, today):
        if bill["frequency"] is None:  # filtered upstream; keep mypy happy
            continue
        frequency = frequency_from_name(bill["frequency"])
        total += recurring_monthly_average_pence(bill["amount"], frequency)
    return total


def yearly_bills_total(data: StoreData, today: date) -> int:
    """The household's yearly bill figure (pence): summed exact annuals.

    ``annual = amount x n`` per bill (plan §4), so the yearly total is
    not necessarily 12 x the monthly total — a few pence apart is
    expected and correct.
    """
    total = 0
    for bill in _active_recurring_bills(data, today):
        if bill["frequency"] is None:  # filtered upstream; keep mypy happy
            continue
        frequency = frequency_from_name(bill["frequency"])
        total += annual_pence(bill["amount"], frequency)
    return total


def unpaid_this_month(data: StoreData, today: date) -> int:
    """What is still unpaid this month (pence), skipped entries excluded.

    The household pot's ``total - paid`` for the current month: every
    share owed minus every share a member has ticked paid.
    """
    unpaid = 0
    for entry in entry_service.month_entries(data, today.year, today.month):
        if entry["skipped"]:
            continue
        owed = sum(entry["shares"].values())
        paid = sum(
            pence
            for member_id, pence in entry["shares"].items()
            if member_id in entry["paid"]
        )
        unpaid += owed - paid
    return unpaid


def next_bill_due(data: StoreData, today: date) -> tuple[str, str] | None:
    """The soonest upcoming unpaid due date as ``(date, bill name)``.

    Entries already fully paid or skipped are not "due"; an entry with
    any unpaid share counts. ``None`` when nothing is upcoming.
    """
    best: tuple[date, str] | None = None
    for entry in data["entries"].values():
        if entry["skipped"]:
            continue
        due = date.fromisoformat(entry["due_date"])
        if due < today:
            continue
        if not any(member_id not in entry["paid"] for member_id in entry["shares"]):
            continue  # fully paid
        if best is None or due < best[0]:
            best = (due, entry["name"])
    if best is None:
        return None
    return best[0].isoformat(), best[1]


def goal_progress(data: StoreData, goal_id: str) -> dict[str, int]:
    """A joint goal's progress: saved, target and percent (pence / int)."""
    goal = data["goals"][goal_id]
    saved = saved_for(data, goal_id)
    target = goal["target"]
    percent = round(saved / target * 100) if target > 0 else 0
    return {"saved": saved, "target": target, "percent": percent}
