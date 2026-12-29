"""Service-layer tests for the Dashboard summaries (plan §3/§4).

Pure store-document logic; no Home Assistant. The frozen date is a
plain argument, so every figure below is deterministic.
"""

from __future__ import annotations

from datetime import date

from custom_components.homepot.services import bills as bill_service
from custom_components.homepot.services import entries as entry_service
from custom_components.homepot.services import goals as goal_service
from custom_components.homepot.services import incomes as income_service
from custom_components.homepot.services import summary as summary_service
from custom_components.homepot.store import (
    MemberRecord,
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


def add_member(
    data: StoreData,
    member_id: str,
    *,
    active: bool = True,
    share_income: bool = False,
) -> MemberRecord:
    data["members"][member_id] = {
        "id": member_id,
        "ha_user_id": f"ha-{member_id}",
        "display_name": member_id,
        "colour": "#000000",
        "active": active,
        "share_income_for_splits": share_income,
        "notify_target": None,
        "remind_days_before": 3,
        "remind_time": "09:00",
    }
    return data["members"][member_id]


def equal_split(participants: list[str]) -> SplitRecord:
    return {"method": "equal", "participants": participants, "values": []}


def add_bill(
    data: StoreData,
    bill_id: str,
    *,
    amount: int = 100000,
    category: str = "housing",
    one_off: bool = False,
    frequency: str | None = "monthly",
    anchor: date = date(2027, 1, 1),
    split: SplitRecord | None = None,
    end_date: date | None = None,
) -> None:
    bill = bill_service.create_bill(
        data,
        TODAY,
        bill_id,
        category,
        amount,
        one_off,
        frequency,
        anchor,
        split or equal_split(["m1", "m2"]),
    )
    # Re-key the record under the readable id (create_bill keys by uuid).
    old_id = bill["id"]
    bill["id"] = bill_id
    data["bills"][bill_id] = bill
    del data["bills"][old_id]
    if end_date is not None:
        bill["end_date"] = end_date.isoformat()


def sync(data: StoreData) -> None:
    entry_service.sync_all_entries(data, TODAY)


# --- household_pot -------------------------------------------------------------


def test_household_pot_sums_month_totals_by_category() -> None:
    """The shared pot is the month's grand total of shared bills by
    category (plus the caller's own share); the personal pot is the
    caller's share of all bills."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "rent", amount=100000)
    add_bill(data, "power", category="utility", amount=20000)
    sync(data)

    pot = summary_service.household_pot(data, 2027, 3, "m1")

    assert pot["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000},
        {"category": "utility", "total": 20000, "share": 10000},
    ]
    assert pot["total"] == 120000
    assert pot["share"] == 60000
    assert pot["needs_review"] == []
    assert pot["personal"] == {
        "categories": [
            {"category": "housing", "total": 50000},
            {"category": "utility", "total": 10000},
        ],
        "total": 60000,
        "needs_review": [],
    }
    assert (pot["year"], pot["month"]) == (2027, 3)


def test_household_pot_lists_review() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "a", category="zeta", amount=30000)
    add_bill(data, "b", category="alpha", amount=50000)
    add_bill(data, "c", category="alpha", amount=10000)
    sync(data)
    data["bills"]["b"]["needs_review"] = True
    data["bills"]["a"]["needs_review"] = True

    pot = summary_service.household_pot(data, 2027, 3, "m1")

    # Categories sort by total desc; needs review lists bills by name.
    assert pot["categories"] == [
        {"category": "alpha", "total": 60000, "share": 30000},
        {"category": "zeta", "total": 30000, "share": 15000},
    ]
    assert pot["total"] == 90000
    assert pot["share"] == 45000
    assert [row["name"] for row in pot["needs_review"]] == ["a", "b"]
    assert [row["name"] for row in pot["personal"]["needs_review"]] == ["a", "b"]


def test_household_pot_empty_month() -> None:
    data = empty_data()
    add_member(data, "m1")
    pot = summary_service.household_pot(data, 2027, 3, "m1")
    assert pot == {
        "year": 2027,
        "month": 3,
        "categories": [],
        "total": 0,
        "share": 0,
        "needs_review": [],
        "personal": {
            "categories": [],
            "total": 0,
            "needs_review": [],
        },
    }


def test_household_pot_separates_shared_and_personal_bills() -> None:
    """A single-participant bill is personal: only its owner sees it, it
    stays out of the shared pot, and it is included in the owner's
    personal pot (feedback round 3)."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "rent", amount=100000)  # shared, housing
    add_bill(
        data,
        "phone",
        category="utility",
        amount=30000,
        split=equal_split(["m1"]),  # m1's personal bill
    )
    sync(data)
    data["bills"]["rent"]["needs_review"] = True
    data["bills"]["phone"]["needs_review"] = True

    mine = summary_service.household_pot(data, 2027, 3, "m1")
    # The shared pot carries shared bills only; the personal pot adds
    # the caller's share of shared bills plus their full personal bill.
    assert mine["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000}
    ]
    assert mine["total"] == 100000
    assert mine["share"] == 50000
    assert mine["personal"] == {
        "categories": [
            {"category": "housing", "total": 50000},
            {"category": "utility", "total": 30000},
        ],
        "total": 80000,
        "needs_review": [
            {"id": "phone", "name": "phone"},
            {"id": "rent", "name": "rent"},
        ],
    }
    assert [row["name"] for row in mine["needs_review"]] == ["rent"]

    other = summary_service.household_pot(data, 2027, 3, "m2")
    # m2 never sees m1's personal bill anywhere.
    assert other["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000}
    ]
    assert other["total"] == 100000
    assert other["share"] == 50000
    assert other["personal"] == {
        "categories": [{"category": "housing", "total": 50000}],
        "total": 50000,
        "needs_review": [{"id": "rent", "name": "rent"}],
    }
    assert [row["name"] for row in other["needs_review"]] == ["rent"]


# --- my_summary: income and recurring bill share --------------------------------


def test_my_summary_income_and_equal_share() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    add_bill(data, "rent", amount=120000)
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    assert result["income_monthly"] == 300000
    assert result["recurring_bill_share"] == 60000  # half of £1,200
    assert result["planned_goals"] == 0
    assert result["leftover_monthly"] == 240000
    assert result["one_off_income"] == 0
    assert result["one_off_bill_share"] == 0
    assert result["leftover_this_month"] == 240000
    assert (result["year"], result["month"]) == (2027, 3)


def test_my_summary_amount_split_scales_to_monthly() -> None:
    """An amount split's values are per-occurrence: own monthly share is
    the own annual share ÷ 12 (plan §4 Budget view)."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(
        data,
        "gym",
        amount=90000,  # quarterly
        frequency="quarterly",
        split={
            "method": "amount",
            "participants": ["m1", "m2"],
            "values": [60000, 30000],
        },
    )
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    # Monthly average = 90000 * 4 / 12 = 30000; m1's share = 60000 * 4 / 12.
    assert result["recurring_bill_share"] == 20000


def test_my_summary_percent_and_income_methods() -> None:
    data = empty_data()
    add_member(data, "m1", share_income=True)
    add_member(data, "m2", share_income=True)
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_service.create_income(
        data, "m2", "Salary", 100000, False, "monthly", date(2027, 1, 1)
    )
    add_bill(
        data,
        "percent-bill",
        amount=100000,
        split={
            "method": "percent",
            "participants": ["m1", "m2"],
            "values": [7000, 3000],
        },
    )
    add_bill(
        data,
        "income-bill",
        amount=40000,
        split={"method": "income", "participants": ["m1", "m2"], "values": []},
    )
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    # 70% of £1,000 + income-weighted share of £400 (300k:100k → 30000).
    assert result["recurring_bill_share"] == 70000 + 30000


def test_my_summary_excludes_ended_and_future_bills() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "ended", amount=120000, end_date=date(2027, 2, 28))
    add_bill(data, "future", amount=120000, anchor=date(2027, 6, 1))
    add_bill(data, "running", amount=120000)
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    assert result["recurring_bill_share"] == 60000  # only "running"


def test_my_summary_counts_a_bill_anchored_later_this_month() -> None:
    """A bill whose first due date is later this month is already one of
    this month's bills (its entry exists), so the Budget view counts it."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "late", amount=120000, anchor=date(2027, 3, 25))  # TODAY is 15 Mar
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    assert result["recurring_bill_share"] == 60000


def test_my_summary_counts_a_bill_that_ended_this_month_only() -> None:
    """A bill that ended earlier this month was still due once this
    month; one that ended last month no longer counts."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(
        data,
        "ended-this-month",
        amount=120000,
        anchor=date(2027, 1, 1),
        end_date=date(2027, 3, 10),
    )
    add_bill(
        data,
        "ended-last-month",
        amount=120000,
        anchor=date(2027, 1, 1),
        end_date=date(2027, 2, 28),
    )
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    assert result["recurring_bill_share"] == 60000


def test_my_summary_non_participant_pays_zero() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "solo", amount=100000, split=equal_split(["m2"]))
    sync(data)

    assert summary_service.my_summary(data, "m1", TODAY)["recurring_bill_share"] == 0
    assert (
        summary_service.my_summary(data, "m2", TODAY)["recurring_bill_share"] == 100000
    )


# --- my_summary: planned goals ----------------------------------------------------


def test_my_summary_planned_goals() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    goal_service.create_goal(
        data,
        "m1",
        "personal",
        "Solo",
        100000,
        date(2027, 12, 1),
        10000,
        equal_split(["m1"]),
    )
    goal_service.create_goal(
        data,
        "m1",
        "joint",
        "Car",
        100000,
        date(2027, 12, 1),
        20000,
        equal_split(["m1", "m2"]),
    )
    goal_service.create_goal(
        data,
        "m1",
        "personal",
        "Archived",
        100000,
        date(2027, 12, 1),
        50000,
        equal_split(["m1"]),
    )
    # Archive the third goal specifically.
    archived = next(g for g in data["goals"].values() if g["name"] == "Archived")
    archived["archived"] = True
    # A joint goal with no plan counts as nothing.
    goal_service.create_goal(
        data,
        "m2",
        "joint",
        "NoPlan",
        100000,
        date(2027, 12, 1),
        None,
        equal_split(["m1", "m2"]),
    )

    m1 = summary_service.my_summary(data, "m1", TODAY)
    m2 = summary_service.my_summary(data, "m2", TODAY)

    # m1: personal 10000 + half of the joint plan 10000; archived ignored.
    assert m1["planned_goals"] == 20000
    # m2: only the joint share; m1's personal goal is invisible to m2.
    assert m2["planned_goals"] == 10000
    assert m1["leftover_monthly"] == 0 - 20000  # no income


# --- my_summary: one-offs ------------------------------------------------------------


def test_my_summary_one_offs_this_month() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    income_service.create_income(
        data, "m1", "Bonus", 50000, True, None, date(2027, 3, 10)
    )
    income_service.create_income(
        data, "m1", "LastYearBonus", 70000, True, None, date(2027, 2, 10)
    )
    add_bill(
        data,
        "gift",
        amount=20000,
        one_off=True,
        frequency=None,
        anchor=date(2027, 3, 5),
    )
    sync(data)

    result = summary_service.my_summary(data, "m1", TODAY)

    assert result["income_monthly"] == 0  # one-offs have no monthly average
    assert result["one_off_income"] == 50000  # only this month's
    assert result["one_off_bill_share"] == 10000  # half of the £200 gift
    assert result["leftover_monthly"] == 0
    assert result["leftover_this_month"] == 50000 - 10000


# --- trends ---------------------------------------------------------------------------


def test_trends_window_and_zeros() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "rent", amount=100000)  # created March 2027 → floor March
    sync(data)

    trends = summary_service.trends(data, TODAY, "m1")
    months = trends["months"]

    assert len(months) == 12
    assert (months[0]["year"], months[0]["month"]) == (2026, 4)  # oldest first
    assert (months[-1]["year"], months[-1]["month"]) == (2027, 3)
    assert months[-1]["total"] == 100000
    assert months[-1]["by_category"] == {"housing": 100000}
    assert months[-1]["personal"] == {
        "total": 50000,
        "by_category": {"housing": 50000},
    }
    # Every earlier month is a zero with no categories.
    assert all(
        m["total"] == 0
        and m["by_category"] == {}
        and m["personal"] == {"total": 0, "by_category": {}}
        for m in months[:-1]
    )


def test_trends_separate_shared_and_personal_series() -> None:
    """Shared trends count shared bills only; personal trends carry the
    caller's own share of all bills, never another member's personal."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    add_bill(data, "rent", amount=100000)  # shared, housing
    add_bill(
        data,
        "phone",
        category="utility",
        amount=30000,
        split=equal_split(["m1"]),  # m1's personal bill
    )
    sync(data)

    mine = summary_service.trends(data, TODAY, "m1")["months"][-1]
    assert mine["total"] == 100000
    assert mine["by_category"] == {"housing": 100000}
    assert mine["personal"] == {
        "total": 80000,
        "by_category": {"housing": 50000, "utility": 30000},
    }

    other = summary_service.trends(data, TODAY, "m2")["months"][-1]
    assert other["total"] == 100000
    assert other["by_category"] == {"housing": 100000}
    assert other["personal"] == {
        "total": 50000,
        "by_category": {"housing": 50000},
    }
