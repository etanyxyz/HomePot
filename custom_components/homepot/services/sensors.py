"""Household-level sensor figures (plan §6).

Every figure here is household-level — shared bills, the next shared
due date, joint goals — so publishing them as HA entities leaks no
private data (plan §1 rule 5, §6: "Create no sensor from private
data"). Personal bills are private to their owner (feedback round 3)
and are excluded from all of these figures. Money is integer pence
throughout; the sensor entities are a thin presentation layer over
these pure functions.

"Active recurring bill" matches the Budget view (plan §4): recurring,
and active for the current month (see ``services.bills``). One-offs
have no monthly average and are excluded from the monthly/yearly
totals.
"""

from __future__ import annotations

from datetime import date

from ..domain.models import frequency_from_name
from ..domain.money import annual_pence, recurring_monthly_average_pence
from ..store import StoreData
from . import bills as bill_service
from .goals import saved_for


def monthly_bills_total(data: StoreData, today: date) -> int:
    """The household's monthly bill figure (pence): summed monthly averages.

    The Budget view's monthly number (plan §4): each active recurring
    bill contributes its monthly average; one-offs contribute nothing.
    """
    total = 0
    for bill in bill_service.active_recurring_bills(data, today):
        if bill["frequency"] is None:  # filtered upstream; keep mypy happy
            continue
        if bill_service.personal_owner(bill) is not None:
            continue  # personal bills never reach household sensors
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
    for bill in bill_service.active_recurring_bills(data, today):
        if bill["frequency"] is None:  # filtered upstream; keep mypy happy
            continue
        if bill_service.personal_owner(bill) is not None:
            continue  # personal bills never reach household sensors
        frequency = frequency_from_name(bill["frequency"])
        total += annual_pence(bill["amount"], frequency)
    return total


def next_bill_due(data: StoreData, today: date) -> tuple[str, str] | None:
    """The soonest upcoming due date as ``(date, bill name)``.

    ``None`` when no entry falls due today or later. Personal bills are
    excluded so their names never reach a household entity.
    """
    best: tuple[date, str] | None = None
    for entry in data["entries"].values():
        bill = data["bills"].get(entry["bill_id"])
        if bill is not None and bill_service.personal_owner(bill) is not None:
            continue
        due = date.fromisoformat(entry["due_date"])
        if due < today:
            continue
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
