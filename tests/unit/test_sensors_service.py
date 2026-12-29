"""Unit tests for the published sensor figures (plan §6).

Pure store-document logic; no Home Assistant. The frozen date is a plain
argument, so every figure below is deterministic.
"""

from __future__ import annotations

from datetime import date

from custom_components.homepot.services import sensors as sensor_service
from custom_components.homepot.store import (
    BillRecord,
    ContributionRecord,
    EntryRecord,
    GoalRecord,
    SplitRecord,
    StoreData,
)

TODAY = date(2027, 3, 15)


def empty_data() -> StoreData:
    return {
        "members": {},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "reminders_sent": {},
        "settings": {"publish_sensors": False},
    }


def equal_split(participants: list[str]) -> SplitRecord:
    return {"method": "equal", "participants": participants, "values": []}


def add_bill(
    data: StoreData,
    bill_id: str,
    *,
    amount: int = 10000,
    one_off: bool = False,
    frequency: str | None = "monthly",
    anchor: date = date(2027, 1, 1),
    end_date: date | None = None,
) -> BillRecord:
    bill: BillRecord = {
        "id": bill_id,
        "name": f"Bill {bill_id}",
        "category": "housing",
        "amount": amount,
        "one_off": one_off,
        "frequency": frequency,
        "anchor_date": anchor.isoformat(),
        "end_date": end_date.isoformat() if end_date else None,
        "split": equal_split(["m1", "m2"]),
        "needs_review": False,
        "notes": "",
        "created": date(2027, 1, 1).isoformat(),
        "revision": 1,
    }
    data["bills"][bill_id] = bill
    return bill


def add_entry(
    data: StoreData,
    entry_id: str,
    due: date,
    *,
    shares: dict[str, int] | None = None,
    paid: dict[str, str] | None = None,
    skipped: bool = False,
) -> EntryRecord:
    entry: EntryRecord = {
        "id": entry_id,
        "bill_id": f"bill-{entry_id}",
        "due_date": due.isoformat(),
        "name": f"Bill {entry_id}",
        "category": "housing",
        "amount": sum(
            (shares if shares is not None else {"m1": 5000, "m2": 5000}).values()
        ),
        "shares": shares if shares is not None else {"m1": 5000, "m2": 5000},
        "paid": paid if paid is not None else {},
        "skipped": skipped,
        "overridden": False,
    }
    data["entries"][entry_id] = entry
    return entry


def add_goal(
    data: StoreData,
    goal_id: str,
    *,
    goal_type: str = "joint",
    target: int = 100000,
) -> GoalRecord:
    goal: GoalRecord = {
        "id": goal_id,
        "type": goal_type,
        "owner_id": "m1",
        "name": f"Goal {goal_id}",
        "target": target,
        "target_date": "2027-12-01",
        "planned_monthly": None,
        "split": equal_split(["m1", "m2"]),
        "archived": False,
        "revision": 1,
    }
    data["goals"][goal_id] = goal
    return goal


def add_contribution(
    data: StoreData, contribution_id: str, goal_id: str, amount: int
) -> ContributionRecord:
    contribution: ContributionRecord = {
        "id": contribution_id,
        "goal_id": goal_id,
        "member_id": "m1",
        "amount": amount,
        "date": "2027-03-01",
        "note": "",
    }
    data["contributions"][contribution_id] = contribution
    return contribution


# --- monthly / yearly totals ---------------------------------------------------


def test_monthly_total_sums_recurring_averages() -> None:
    data = empty_data()
    add_bill(data, "rent", amount=100000, frequency="monthly")  # £1000/mo
    add_bill(data, "wifi", amount=1000, frequency="weekly")  # £10/wk -> £43.33/mo
    # £1000 + round_half_up(10*52/12) = 1000 + 43.33 -> 104333 pence
    assert sensor_service.monthly_bills_total(data, TODAY) == 104333


def test_monthly_total_excludes_one_off_ended_and_future() -> None:
    data = empty_data()
    add_bill(data, "active", amount=10000, frequency="monthly")
    add_bill(data, "oneoff", amount=50000, one_off=True, frequency=None)
    add_bill(
        data,
        "ended",
        amount=20000,
        frequency="monthly",
        end_date=date(2027, 2, 1),  # ended before today
    )
    add_bill(
        data,
        "future",
        amount=30000,
        frequency="monthly",
        anchor=date(2027, 6, 1),  # not started yet
    )
    assert sensor_service.monthly_bills_total(data, TODAY) == 10000


def test_monthly_total_counts_a_bill_anchored_later_this_month() -> None:
    """The month counts bills whose lifetime overlaps it — including one
    anchored after today."""
    data = empty_data()
    add_bill(data, "late", amount=10000, frequency="monthly", anchor=date(2027, 3, 25))
    add_bill(
        data,
        "ended-this-month",
        amount=5000,
        frequency="monthly",
        anchor=date(2027, 1, 1),
        end_date=date(2027, 3, 10),
    )
    assert sensor_service.monthly_bills_total(data, TODAY) == 15000
    assert sensor_service.yearly_bills_total(data, TODAY) == 180000


def test_yearly_total_uses_exact_annuals() -> None:
    data = empty_data()
    add_bill(data, "rent", amount=100000, frequency="monthly")  # £1000/mo -> £12000/yr
    add_bill(data, "insurance", amount=12000, frequency="annual")  # £120/yr
    assert sensor_service.yearly_bills_total(data, TODAY) == 1200000 + 12000


# --- unpaid this month ---------------------------------------------------------


def test_unpaid_this_month_is_owed_minus_paid() -> None:
    data = empty_data()
    add_entry(data, "e1", date(2027, 3, 10), shares={"m1": 5000, "m2": 5000})
    add_entry(
        data,
        "e2",
        date(2027, 3, 20),
        shares={"m1": 3000, "m2": 3000},
        paid={"m1": "2027-03-18"},
    )
    # owed 16000, m1 paid their 3000 share of e2 -> unpaid 13000
    assert sensor_service.unpaid_this_month(data, TODAY) == 13000


def test_unpaid_this_month_excludes_skipped_and_other_months() -> None:
    data = empty_data()
    add_entry(data, "march", date(2027, 3, 10), shares={"m1": 5000})
    add_entry(data, "april", date(2027, 4, 10), shares={"m1": 9000})
    add_entry(data, "february", date(2027, 2, 10), shares={"m1": 9000})
    add_entry(data, "skipped", date(2027, 3, 15), shares={"m1": 7000}, skipped=True)
    assert sensor_service.unpaid_this_month(data, TODAY) == 5000


# --- next bill due -------------------------------------------------------------


def test_next_bill_due_is_soonest_unpaid() -> None:
    data = empty_data()
    add_entry(data, "later", date(2027, 3, 20), shares={"m1": 1000})
    add_entry(data, "sooner", date(2027, 3, 18), shares={"m1": 2000})
    assert sensor_service.next_bill_due(data, TODAY) == ("2027-03-18", "Bill sooner")


def test_next_bill_due_skips_paid_and_past() -> None:
    data = empty_data()
    add_entry(data, "past", date(2027, 3, 1), shares={"m1": 1000})
    add_entry(
        data,
        "paid",
        date(2027, 3, 16),
        shares={"m1": 1000},
        paid={"m1": "2027-03-15"},
    )
    add_entry(data, "upcoming", date(2027, 3, 25), shares={"m1": 1000})
    assert sensor_service.next_bill_due(data, TODAY) == ("2027-03-25", "Bill upcoming")


def test_next_bill_due_none_when_nothing_upcoming() -> None:
    data = empty_data()
    add_entry(data, "past", date(2027, 3, 1), shares={"m1": 1000})
    assert sensor_service.next_bill_due(data, TODAY) is None


# --- goal progress -------------------------------------------------------------


def test_goal_progress_sums_contributions_and_percent() -> None:
    data = empty_data()
    add_goal(data, "g1", target=100000)
    add_contribution(data, "c1", "g1", 30000)
    add_contribution(data, "c2", "g1", 20000)
    add_contribution(data, "c3", "g1", -5000)  # withdrawal
    progress = sensor_service.goal_progress(data, "g1")
    assert progress == {"saved": 45000, "target": 100000, "percent": 45}


def test_goal_progress_zero_target_is_safe() -> None:
    data = empty_data()
    add_goal(data, "g1", target=0)
    assert sensor_service.goal_progress(data, "g1")["percent"] == 0
