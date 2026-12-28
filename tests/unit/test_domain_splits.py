"""Domain splits: required cases, validation and the sum property."""

from __future__ import annotations

import pytest

from custom_components.homepot.domain.splits import (
    SplitError,
    _largest_remainder,
    split_amount,
    split_equal,
    split_income,
    split_percent,
)


def test_equal_split_of_100_pounds_three_way() -> None:
    result = split_equal(10000, ["a", "b", "c"])
    assert [s.pence for s in result.shares] == [3334, 3333, 3333]
    assert [s.member_id for s in result.shares] == ["a", "b", "c"]
    assert result.needs_review is False


def test_percent_split_1250_70_30() -> None:
    result = split_percent(125000, [("a", 7000), ("b", 3000)])
    assert [s.pence for s in result.shares] == [87500, 37500]


def test_percent_split_rejects_weights_not_totaling_10000() -> None:
    with pytest.raises(SplitError, match="10000"):
        split_percent(100000, [("a", 7000), ("b", 2000)])


def test_amount_split_must_total_the_bill() -> None:
    result = split_amount(100000, [("a", 60000), ("b", 40000)])
    assert [s.pence for s in result.shares] == [60000, 40000]
    with pytest.raises(SplitError, match="total"):
        split_amount(100000, [("a", 60000), ("b", 30000)])


def test_income_split_3000_vs_2000_of_1000() -> None:
    result = split_income(100000, [("a", 300000), ("b", 200000)])
    assert [s.pence for s in result.shares] == [60000, 40000]
    assert result.needs_review is False


def test_income_split_participant_without_income_pays_zero() -> None:
    result = split_income(100000, [("a", 100000), ("b", 0)])
    assert [s.pence for s in result.shares] == [100000, 0]


def test_income_split_without_any_income_falls_back_to_equal_and_flags() -> None:
    result = split_income(10000, [("a", 0), ("b", 0), ("c", 0)])
    assert [s.pence for s in result.shares] == [3334, 3333, 3333]
    assert result.needs_review is True


def test_income_split_rejects_negative_income() -> None:
    with pytest.raises(SplitError, match="negative"):
        split_income(10000, [("a", -1)])


def test_equal_split_needs_a_participant() -> None:
    with pytest.raises(SplitError, match="participant"):
        split_equal(10000, [])


def test_largest_remainder_rejects_zero_weights() -> None:
    """The guard is unreachable through the public API (callers validate
    first), so it is exercised directly."""
    with pytest.raises(SplitError, match="positive"):
        _largest_remainder(100, [0, 0])


def test_shares_always_sum_to_the_total() -> None:
    """Property test (plan §4): shares always add up exactly."""
    for total in range(0, 400):
        for count in (1, 2, 3, 5, 7):
            members = [f"m{i}" for i in range(count)]
            shares = [s.pence for s in split_equal(total, members).shares]
            assert sum(shares) == total
            weights = [(total * i) % 977 + 1 for i in range(count)]
            scaled = [w * 10000 // sum(weights) for w in weights]
            scaled[0] += 10000 - sum(scaled)
            pairs = list(zip(members, scaled, strict=True))
            shares = [s.pence for s in split_percent(total, pairs).shares]
            assert sum(shares) == total
            incomes = [(i * 137) % 500000 for i in range(count)]
            if sum(incomes):
                pairs = list(zip(members, incomes, strict=True))
                shares = [s.pence for s in split_income(total, pairs).shares]
                assert sum(shares) == total
