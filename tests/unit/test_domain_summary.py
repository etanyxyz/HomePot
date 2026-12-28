"""Domain summaries: the left-over figures (plan §4)."""

from __future__ import annotations

from custom_components.homepot.domain.summary import (
    leftover_monthly,
    leftover_this_month,
)


def test_leftover_monthly_subtracts_bills_and_goals() -> None:
    assert leftover_monthly(200000, 80000, 20000) == 100000


def test_leftover_monthly_can_go_negative() -> None:
    assert leftover_monthly(50000, 80000, 0) == -30000


def test_leftover_this_month_includes_one_offs() -> None:
    assert leftover_this_month(200000, 30000, 80000, 5000, 20000) == 125000


def test_leftover_this_month_can_go_negative() -> None:
    assert leftover_this_month(10000, 0, 30000, 0, 0) == -20000
