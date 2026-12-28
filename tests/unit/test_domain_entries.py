"""Domain entry logic: sync range, recalculation, shares, income (plan §4)."""

from __future__ import annotations

from datetime import date

import pytest

from custom_components.homepot.domain.entries import (
    active_recurring_income_pence,
    compute_shares,
    should_recompute,
    sync_months,
)
from custom_components.homepot.domain.models import (
    FREQUENCY_NAMES,
    Frequency,
    IncomeInput,
    SplitMethod,
    frequency_from_name,
)


def test_frequency_name_round_trip() -> None:
    assert FREQUENCY_NAMES == (
        "weekly",
        "fortnightly",
        "every_4_weeks",
        "monthly",
        "quarterly",
        "annual",
    )
    assert frequency_from_name("monthly") is Frequency.MONTHLY
    assert frequency_from_name("every_4_weeks") is Frequency.EVERY_4_WEEKS


def test_sync_months_spans_anchor_to_current() -> None:
    months = sync_months(
        date(2027, 1, 15), Frequency.MONTHLY, date(2027, 1, 1), date(2027, 3, 10)
    )
    assert months == [(2027, 1), (2027, 2), (2027, 3)]


def test_sync_months_floor_is_created_when_created_after_anchor() -> None:
    """A bill added late never backfills before its creation month (§4)."""
    months = sync_months(
        date(2020, 1, 1), Frequency.MONTHLY, date(2027, 3, 5), date(2027, 5, 1)
    )
    assert months == [(2027, 3), (2027, 4), (2027, 5)]


def test_sync_months_floor_is_anchor_when_anchor_after_created() -> None:
    months = sync_months(
        date(2027, 4, 1), Frequency.MONTHLY, date(2027, 1, 1), date(2027, 6, 1)
    )
    assert months == [(2027, 4), (2027, 5), (2027, 6)]


def test_sync_months_empty_when_not_started() -> None:
    assert (
        sync_months(
            date(2028, 1, 1), Frequency.MONTHLY, date(2027, 1, 1), date(2027, 6, 1)
        )
        == []
    )


def test_sync_months_crosses_year_boundary() -> None:
    months = sync_months(
        date(2027, 11, 1), Frequency.MONTHLY, date(2027, 11, 1), date(2028, 2, 1)
    )
    assert months == [(2027, 11), (2027, 12), (2028, 1), (2028, 2)]


def test_sync_months_one_off_still_spans_range() -> None:
    """One-offs use the same range; due_dates_in_month narrows to the anchor."""
    months = sync_months(date(2027, 2, 1), None, date(2027, 1, 1), date(2027, 4, 1))
    assert months == [(2027, 2), (2027, 3), (2027, 4)]


@pytest.mark.parametrize(
    ("due", "current", "has_paid", "overridden", "expected"),
    [
        (date(2027, 3, 10), date(2027, 3, 1), False, False, True),  # current month
        (date(2027, 4, 10), date(2027, 3, 1), False, False, True),  # future month
        (date(2027, 2, 10), date(2027, 3, 1), False, False, False),  # past month
        (date(2027, 3, 10), date(2027, 3, 1), True, False, False),  # paid
        (date(2027, 3, 10), date(2027, 3, 1), False, True, False),  # overridden
    ],
)
def test_should_recompute(
    due: date, current: date, has_paid: bool, overridden: bool, expected: bool
) -> None:
    assert should_recompute(due, current, has_paid, overridden) is expected


def test_compute_shares_equal() -> None:
    assert compute_shares(SplitMethod.EQUAL, 10000, ["a", "b", "c"], [], {}) == {
        "a": 3334,
        "b": 3333,
        "c": 3333,
    }


def test_compute_shares_percent() -> None:
    assert compute_shares(
        SplitMethod.PERCENT, 125000, ["a", "b"], [7000, 3000], {}
    ) == {
        "a": 87500,
        "b": 37500,
    }


def test_compute_shares_amount() -> None:
    assert compute_shares(
        SplitMethod.AMOUNT, 100000, ["a", "b"], [60000, 40000], {}
    ) == {
        "a": 60000,
        "b": 40000,
    }


def test_compute_shares_income() -> None:
    assert compute_shares(
        SplitMethod.INCOME, 100000, ["a", "b"], [], {"a": 300000, "b": 200000}
    ) == {"a": 60000, "b": 40000}


def test_compute_shares_income_without_income_falls_back_to_equal() -> None:
    assert compute_shares(SplitMethod.INCOME, 10000, ["a", "b", "c"], [], {}) == {
        "a": 3334,
        "b": 3333,
        "c": 3333,
    }


def _income(
    member: str, amount: int, freq: Frequency | None, anchor: str, end: str | None
) -> IncomeInput:
    return IncomeInput(
        member_id=member,
        amount_pence=amount,
        frequency=freq,
        anchor_date=date.fromisoformat(anchor),
        end_date=date.fromisoformat(end) if end else None,
    )


def test_active_income_sums_monthly_averages() -> None:
    incomes = [
        _income("a", 60000, Frequency.ANNUAL, "2027-01-01", None),  # 5000/mo
        _income("a", 1200, Frequency.MONTHLY, "2027-01-01", None),  # 1200/mo
    ]
    assert active_recurring_income_pence(incomes, "a", date(2027, 6, 1)) == 6200


def test_active_income_ignores_one_offs() -> None:
    incomes = [_income("a", 50000, None, "2027-01-01", None)]
    assert active_recurring_income_pence(incomes, "a", date(2027, 6, 1)) == 0


def test_active_income_ignores_future_and_ended() -> None:
    incomes = [
        _income("a", 1200, Frequency.MONTHLY, "2027-06-01", None),  # future
        _income("b", 1200, Frequency.MONTHLY, "2027-01-01", "2027-03-01"),  # ended
    ]
    assert active_recurring_income_pence(incomes, "a", date(2027, 5, 15)) == 0
    assert active_recurring_income_pence(incomes, "b", date(2027, 5, 15)) == 0


def test_active_income_salary_change_keeps_past_correct() -> None:
    """End the old record and start a new one; each month sees its own."""
    incomes = [
        _income("a", 1200, Frequency.MONTHLY, "2027-01-01", "2027-05-31"),
        _income("a", 2400, Frequency.MONTHLY, "2027-06-01", None),
    ]
    assert active_recurring_income_pence(incomes, "a", date(2027, 3, 1)) == 1200
    assert active_recurring_income_pence(incomes, "a", date(2027, 6, 15)) == 2400


def test_active_income_only_target_member() -> None:
    incomes = [_income("a", 1200, Frequency.MONTHLY, "2027-01-01", None)]
    assert active_recurring_income_pence(incomes, "b", date(2027, 6, 1)) == 0


def test_active_income_end_date_inclusive() -> None:
    incomes = [_income("a", 1200, Frequency.MONTHLY, "2027-01-01", "2027-05-31")]
    assert active_recurring_income_pence(incomes, "a", date(2027, 5, 31)) == 1200
