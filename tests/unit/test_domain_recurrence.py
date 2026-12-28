"""Domain recurrence: the plan §4 required cases and edge shapes."""

from __future__ import annotations

from datetime import date

from custom_components.homepot.domain.models import Frequency
from custom_components.homepot.domain.recurrence import due_dates_in_month


def test_four_weekly_from_1_jan_2027_has_two_january_entries() -> None:
    due = due_dates_in_month(date(2027, 1, 1), Frequency.EVERY_4_WEEKS, 2027, 1)
    assert due == [date(2027, 1, 1), date(2027, 1, 29)]


def test_four_weekly_february_takes_the_next_occurrence() -> None:
    due = due_dates_in_month(date(2027, 1, 1), Frequency.EVERY_4_WEEKS, 2027, 2)
    assert due == [date(2027, 2, 26)]


def test_monthly_from_31_jan_clamps_to_month_ends() -> None:
    feb = due_dates_in_month(date(2027, 1, 31), Frequency.MONTHLY, 2027, 2)
    mar = due_dates_in_month(date(2027, 1, 31), Frequency.MONTHLY, 2027, 3)
    assert feb == [date(2027, 2, 28)]
    assert mar == [date(2027, 3, 31)]


def test_monthly_from_31_jan_clamps_to_leap_february() -> None:
    feb = due_dates_in_month(date(2027, 1, 31), Frequency.MONTHLY, 2028, 2)
    assert feb == [date(2028, 2, 29)]


def test_one_off_counts_only_in_its_month() -> None:
    assert due_dates_in_month(date(2027, 3, 15), None, 2027, 3) == [date(2027, 3, 15)]
    assert due_dates_in_month(date(2027, 3, 15), None, 2027, 4) == []


def test_month_before_anchor_has_nothing() -> None:
    due = due_dates_in_month(date(2027, 3, 15), Frequency.WEEKLY, 2027, 2)
    assert due == []


def test_fortnightly_can_land_three_times_in_a_month() -> None:
    due = due_dates_in_month(date(2027, 1, 1), Frequency.FORTNIGHTLY, 2027, 1)
    assert due == [date(2027, 1, 1), date(2027, 1, 15), date(2027, 1, 29)]


def test_quarterly_from_anchor_months() -> None:
    anchor = date(2027, 1, 31)
    assert due_dates_in_month(anchor, Frequency.QUARTERLY, 2027, 4) == [
        date(2027, 4, 30)
    ]
    assert due_dates_in_month(anchor, Frequency.QUARTERLY, 2027, 5) == []


def test_annual_from_29_feb_clamps_in_common_years() -> None:
    due = due_dates_in_month(date(2028, 2, 29), Frequency.ANNUAL, 2029, 2)
    assert due == [date(2029, 2, 28)]
