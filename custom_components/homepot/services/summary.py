"""Household and own-view summaries (plan §3 Dashboard group, §4).

Pure store-document logic; the API layer only validates and responds.
Three figures, each answering one screen's need:

- ``household_pot`` — the Overview pots: the shared pot gathers this
  month's shared-bill totals by category and their grand total (with the
  caller's own share); the personal pot gathers the caller's share of
  all bills (shared plus their own personal bills) by category and in
  total (feedback round 3). Personal bills are private to their owner.
- ``my_summary`` — the own-view left-over figures (plan §4):
  ``recurring income - own share of recurring bills - own planned goal
  contributions``, as monthly figures; the this-month view adds the
  one-off income and one-off bill shares. Own view only.
- ``trends`` — the last twelve months of bill totals per category, once
  for shared bills (household totals) and once for the caller's share of
  all bills, for the Overview's stacked bars.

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
from . import bills as bill_service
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


def _review_rows(
    data: StoreData, member_id: str, *, shared_only: bool
) -> list[dict[str, str]]:
    """Flagged bills visible to ``member_id``, sorted by name.

    ``shared_only`` restricts the rows to shared bills (the default
    Overview pot); otherwise every bill the member may see is included.
    """
    return sorted(
        (
            {"id": bill["id"], "name": bill["name"]}
            for bill in data["bills"].values()
            if bill["needs_review"]
            and bill_service.bill_visible_to(bill, member_id)
            and (not shared_only or bill_service.personal_owner(bill) is None)
        ),
        key=lambda row: row["name"],
    )


def household_pot(
    data: StoreData, year: int, month: int, member_id: str
) -> dict[str, Any]:
    """The Overview pots for one month, shared and personal.

    The top-level fields are the **shared** pot: household totals of
    shared bills only (``total``, each entry's shares summed) and the
    caller's own share of those shared bills (``share``), per category
    and in total. ``personal`` is the caller's own expenses: their share
    of all bills they can see — shared bills plus their own personal
    bills (whose full amount is their share). Other members' personal
    bills are never included. Needs-review lists stay visible only to
    members allowed to see each bill. Payment state is not tracked
    (feedback round 2).
    """
    shared_categories: dict[str, dict[str, int]] = {}
    shared_total = 0
    shared_share = 0
    personal_categories: dict[str, int] = {}
    personal_total = 0
    for entry in entry_service.visible_month_entries(data, year, month, member_id):
        bill = data["bills"].get(entry["bill_id"])
        mine = entry["shares"].get(member_id, 0)
        personal_categories[entry["category"]] = (
            personal_categories.get(entry["category"], 0) + mine
        )
        personal_total += mine
        if bill is not None and bill_service.personal_owner(bill) is not None:
            continue  # a personal bill belongs only in the personal pot
        owed = sum(entry["shares"].values())
        slot = shared_categories.setdefault(entry["category"], {"total": 0, "share": 0})
        slot["total"] += owed
        slot["share"] += mine
        shared_total += owed
        shared_share += mine
    shared_rows = [
        {"category": category, **amounts}
        for category, amounts in sorted(
            shared_categories.items(), key=lambda item: (-item[1]["total"], item[0])
        )
    ]
    personal_rows = [
        {"category": category, "total": amount}
        for category, amount in sorted(
            personal_categories.items(), key=lambda item: (-item[1], item[0])
        )
    ]
    return {
        "year": year,
        "month": month,
        "categories": shared_rows,
        "total": shared_total,
        "share": shared_share,
        "needs_review": _review_rows(data, member_id, shared_only=True),
        "personal": {
            "categories": personal_rows,
            "total": personal_total,
            "needs_review": _review_rows(data, member_id, shared_only=False),
        },
    }


# --- summary/me -----------------------------------------------------------------


def my_summary(data: StoreData, member_id: str, today: date) -> dict[str, Any]:
    """The caller's own left-over figures (plan §4, own view only)."""
    income_monthly = active_recurring_income_pence(
        _income_inputs(data), member_id, today
    )
    recurring_share = sum(
        _bill_monthly_share(data, bill, member_id, today)
        for bill in bill_service.active_recurring_bills(data, today)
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


def trends(
    data: StoreData, today: date, member_id: str, months: int = 12
) -> dict[str, Any]:
    """Monthly bill totals for the last ``months`` months, both scopes.

    The top-level ``total`` and ``by_category`` cover shared bills only
    (household totals); ``personal`` carries the caller's own share of
    all bills they may see — shared bills plus their own personal bills
    (feedback round 3). Other members' personal bills never leak into
    either series. Months before a bill existed are simply zero.
    """
    rows: list[dict[str, Any]] = []
    for year, month in _month_range(today, months):
        shared_by: dict[str, int] = {}
        shared_total = 0
        personal_by: dict[str, int] = {}
        personal_total = 0
        for entry in entry_service.visible_month_entries(data, year, month, member_id):
            bill = data["bills"].get(entry["bill_id"])
            mine = entry["shares"].get(member_id, 0)
            personal_by[entry["category"]] = (
                personal_by.get(entry["category"], 0) + mine
            )
            personal_total += mine
            if bill is not None and bill_service.personal_owner(bill) is not None:
                continue
            owed = sum(entry["shares"].values())
            shared_by[entry["category"]] = shared_by.get(entry["category"], 0) + owed
            shared_total += owed
        rows.append(
            {
                "year": year,
                "month": month,
                "total": shared_total,
                "by_category": dict(
                    sorted(shared_by.items(), key=lambda item: (-item[1], item[0]))
                ),
                "personal": {
                    "total": personal_total,
                    "by_category": dict(
                        sorted(
                            personal_by.items(), key=lambda item: (-item[1], item[0])
                        )
                    ),
                },
            }
        )
    return {"months": rows}
