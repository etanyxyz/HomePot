"""Household and own-view summaries (plan §3 Dashboard group, §4).

Pure store-document logic; the API layer only validates and responds.
Three figures, each answering one screen's need:

- ``household_pot`` — the Overview pot: this month's bill categories
  with what is paid and what is still unpaid, plus the bills flagged
  "Needs review". Household-level: no private data (plan §5).
- ``my_summary`` — the own-view left-over figures (plan §4):
  ``recurring income - own share of recurring bills - own planned goal
  contributions``, as monthly figures; the this-month view adds the
  one-off income and one-off bill shares. Own view only.
- ``trends`` — the last twelve months of bill totals per category, for
  the Overview's stacked bars.

"Own share of recurring bills" is a *monthly* figure (plan §4's Budget
view: averaged figures, split separately): for each active recurring
bill, the member's share of the bill's monthly average amount under
the bill's split method. An ``amount`` split's values are per-occurrence
pence, so the monthly share is the own annual share ÷ 12.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from ..domain.entries import active_recurring_income_pence, compute_shares
from ..domain.models import IncomeInput, SplitMethod, frequency_from_name
from ..domain.money import recurring_monthly_average_pence, round_half_up_div
from ..domain.summary import leftover_monthly, leftover_this_month
from ..store import BillRecord, StoreData
from . import entries as entry_service


def _income_inputs(data: StoreData) -> list[IncomeInput]:
    return [
        IncomeInput(
            member_id=income["member_id"],
            amount_pence=income["amount"],
            frequency=frequency_from_name(income["frequency"])
            if income["frequency"]
            else None,
            anchor_date=date.fromisoformat(income["anchor_date"]),
            end_date=date.fromisoformat(income["end_date"])
            if income["end_date"]
            else None,
        )
        for income in data["incomes"].values()
    ]


def _active_recurring_bills(data: StoreData, today: date) -> list[BillRecord]:
    """Recurring bills that are running as of ``today`` (plan §4)."""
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


def _bill_monthly_share(
    data: StoreData, bill: BillRecord, member_id: str, today: date
) -> int:
    """The member's monthly share of one recurring bill (plan §4)."""
    if bill["frequency"] is None:  # filtered upstream; keep mypy happy
        return 0
    frequency = frequency_from_name(bill["frequency"])
    monthly = recurring_monthly_average_pence(bill["amount"], frequency)
    split = bill["split"]
    method = SplitMethod(split["method"])
    participants = split["participants"]
    if member_id not in participants:
        return 0
    if method is SplitMethod.AMOUNT:
        # Values are per-occurrence pence: own annual share ÷ 12.
        index = participants.index(member_id)
        value = split["values"][index] if index < len(split["values"]) else 0
        return round_half_up_div(value * frequency.value, 12)
    incomes = (
        entry_service.income_by_member(data, participants, today)
        if method is SplitMethod.INCOME
        else {}
    )
    shares = compute_shares(method, monthly, participants, split["values"], incomes)
    return shares.get(member_id, 0)


def _goal_planned_share(
    data: StoreData, goal_id: str, member_id: str, today: date
) -> int:
    """The member's monthly share of one goal's planned contribution."""
    goal = data["goals"][goal_id]
    planned = goal["planned_monthly"]
    if planned is None:
        return 0
    split = goal["split"]
    participants = split["participants"]
    if goal["type"] == "personal":
        return planned if goal["owner_id"] == member_id else 0
    if member_id not in participants:
        return 0
    method = SplitMethod(split["method"])
    if method is SplitMethod.AMOUNT:
        # Values total the planned monthly (enforced at creation).
        index = participants.index(member_id)
        return split["values"][index] if index < len(split["values"]) else 0
    incomes = (
        entry_service.income_by_member(data, participants, today)
        if method is SplitMethod.INCOME
        else {}
    )
    shares = compute_shares(method, planned, participants, split["values"], incomes)
    return shares.get(member_id, 0)


# --- summary/household ---------------------------------------------------------


def household_pot(data: StoreData, year: int, month: int) -> dict[str, Any]:
    """The Overview pot: category totals with paid/unpaid, plus review.

    Skipped entries are excluded (the member chose not to pay them).
    ``total`` sums the shares actually owed; ``paid`` sums the shares
    whose member has ticked paid.
    """
    categories: dict[str, dict[str, int]] = {}
    total = 0
    paid = 0
    for entry in entry_service.month_entries(data, year, month):
        if entry["skipped"]:
            continue
        category = entry["category"]
        slot = categories.setdefault(category, {"total": 0, "paid": 0})
        entry_paid = entry["paid"]
        owed = 0
        for member_id, pence in entry["shares"].items():
            owed += pence
            if member_id in entry_paid:
                slot["paid"] += pence
                paid += pence
        slot["total"] += owed
        total += owed
    rows = [
        {"category": category, **counts}
        for category, counts in sorted(
            categories.items(), key=lambda item: (-item[1]["total"], item[0])
        )
    ]
    needs_review = sorted(
        (
            {"id": bill["id"], "name": bill["name"]}
            for bill in data["bills"].values()
            if bill["needs_review"]
        ),
        key=lambda row: row["name"],
    )
    return {
        "year": year,
        "month": month,
        "categories": rows,
        "total": total,
        "paid": paid,
        "needs_review": needs_review,
    }


# --- summary/me -----------------------------------------------------------------


def my_summary(data: StoreData, member_id: str, today: date) -> dict[str, Any]:
    """The caller's own left-over figures (plan §4, own view only)."""
    income_monthly = active_recurring_income_pence(
        _income_inputs(data), member_id, today
    )
    recurring_share = sum(
        _bill_monthly_share(data, bill, member_id, today)
        for bill in _active_recurring_bills(data, today)
    )
    planned_goals = sum(
        _goal_planned_share(data, goal_id, member_id, today)
        for goal_id, goal in data["goals"].items()
        if not goal["archived"]
    )
    one_off_income = 0
    for income in data["incomes"].values():
        if income["member_id"] != member_id or not income["one_off"]:
            continue
        anchor = date.fromisoformat(income["anchor_date"])
        if (anchor.year, anchor.month) == (today.year, today.month):
            one_off_income += income["amount"]
    one_off_bills = 0
    for entry in entry_service.month_entries(data, today.year, today.month):
        if entry["skipped"]:
            continue
        bill = data["bills"].get(entry["bill_id"])
        if bill is not None and bill["one_off"]:
            one_off_bills += entry["shares"].get(member_id, 0)
    return {
        "year": today.year,
        "month": today.month,
        "income_monthly": income_monthly,
        "recurring_bill_share": recurring_share,
        "planned_goals": planned_goals,
        "leftover_monthly": leftover_monthly(
            income_monthly, recurring_share, planned_goals
        ),
        "one_off_income": one_off_income,
        "one_off_bill_share": one_off_bills,
        "leftover_this_month": leftover_this_month(
            income_monthly,
            one_off_income,
            recurring_share,
            one_off_bills,
            planned_goals,
        ),
    }


# --- summary/trends ---------------------------------------------------------------


def _month_range(today: date, count: int) -> list[tuple[int, int]]:
    """The last ``count`` calendar months ending with ``today``'s, oldest
    first."""
    months: list[tuple[int, int]] = []
    year, month = today.year, today.month
    for _ in range(count):
        months.append((year, month))
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return list(reversed(months))


def trends(data: StoreData, today: date, months: int = 12) -> dict[str, Any]:
    """Bill totals per category for the last ``months`` months.

    Household-level (entries are visible to every member); skipped
    entries are excluded. Months before a bill existed are simply zero.
    """
    rows: list[dict[str, Any]] = []
    for year, month in _month_range(today, months):
        by_category: dict[str, int] = {}
        total = 0
        for entry in entry_service.month_entries(data, year, month):
            if entry["skipped"]:
                continue
            owed = sum(entry["shares"].values())
            by_category[entry["category"]] = (
                by_category.get(entry["category"], 0) + owed
            )
            total += owed
        rows.append(
            {
                "year": year,
                "month": month,
                "total": total,
                "by_category": dict(
                    sorted(by_category.items(), key=lambda item: (-item[1], item[0]))
                ),
            }
        )
    return {"months": rows}
