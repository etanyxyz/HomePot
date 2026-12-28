"""Domain money maths: the plan §4 required conversion cases."""

from __future__ import annotations

import pytest

from custom_components.homepot.domain.models import Frequency
from custom_components.homepot.domain.money import (
    annual_pence,
    monthly_average_pence,
    round_half_up_div,
)


def test_round_half_up_div_rounds_halves_up() -> None:
    assert round_half_up_div(10, 5) == 2
    assert round_half_up_div(13, 4) == 3  # 3.25 -> 3
    assert round_half_up_div(14, 4) == 4  # 3.5 -> 4
    assert round_half_up_div(1, 2) == 1  # 0.5 -> 1
    assert round_half_up_div(0, 7) == 0


def test_round_half_up_div_rejects_bad_denominator() -> None:
    with pytest.raises(ValueError, match="denominator"):
        round_half_up_div(10, 0)
    with pytest.raises(ValueError, match="denominator"):
        round_half_up_div(10, -2)


def test_annual_pence_is_amount_times_n() -> None:
    assert annual_pence(1000, Frequency.WEEKLY) == 52000
    assert annual_pence(60000, Frequency.ANNUAL) == 60000


@pytest.mark.parametrize(
    ("amount", "frequency", "expected"),
    [
        # Plan §4 required cases.
        (60000, Frequency.ANNUAL, 5000),  # £600 annual -> £50.00 monthly
        (1000, Frequency.WEEKLY, 4333),  # £10 weekly -> £43.33 monthly
        (10000, Frequency.EVERY_4_WEEKS, 10833),  # £100/4w -> £108.33
        # Other frequencies.
        (1000, Frequency.FORTNIGHTLY, 2167),  # £260.00 annual -> 2166.67 -> 2167
        (1200, Frequency.MONTHLY, 1200),  # a monthly amount averages to itself
        (4000, Frequency.QUARTERLY, 1333),  # £48.00 annual -> 1333.33 -> 1333
    ],
)
def test_monthly_average_pence(
    amount: int, frequency: Frequency, expected: int
) -> None:
    assert monthly_average_pence(amount, frequency) == expected


def test_one_off_has_no_monthly_average() -> None:
    assert monthly_average_pence(5000, None) is None
