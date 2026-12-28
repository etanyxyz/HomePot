"""Splits: largest-remainder division that always adds up exactly (plan §4).

Shares are integer pence and always sum to the total. Ties go by
participant order. ``percent`` weights are basis points summing to 10000,
``amount`` weights are pence summing to the bill; ``income`` weights are
each participant's recurring monthly income.
"""

from __future__ import annotations

from typing import Final

from .models import Share, SplitResult

#: Basis points that a complete percentage split must total (plan §4).
PERCENT_TOTAL: Final = 10_000


class SplitError(ValueError):
    """A split whose weights do not add up to the total."""


def _largest_remainder(total_pence: int, weights: list[int]) -> list[int]:
    """Divide ``total_pence`` by ``weights``, halves to the largest
    remainder, ties by participant order; the parts sum to the total."""
    weight_sum = sum(weights)
    if weight_sum <= 0:
        raise SplitError("weights must be positive")
    shares = [total_pence * weight // weight_sum for weight in weights]
    remainders = [total_pence * weight % weight_sum for weight in weights]
    leftover = total_pence - sum(shares)
    order = sorted(range(len(weights)), key=lambda i: (-remainders[i], i))
    for index in order[:leftover]:
        shares[index] += 1
    return shares


def split_equal(total_pence: int, member_ids: list[str]) -> SplitResult:
    """Equal split: the largest remainder goes to the first participants."""
    if not member_ids:
        raise SplitError("an equal split needs at least one participant")
    pence = _largest_remainder(total_pence, [1] * len(member_ids))
    shares = [
        Share(member_id, value)
        for member_id, value in zip(member_ids, pence, strict=True)
    ]
    return SplitResult(shares=shares)


def split_percent(total_pence: int, percentages: list[tuple[str, int]]) -> SplitResult:
    """Split by basis points; the percentages must total exactly 10000."""
    if sum(percent for _, percent in percentages) != PERCENT_TOTAL:
        raise SplitError("percentages must total 10000 basis points")
    pence = _largest_remainder(total_pence, [percent for _, percent in percentages])
    shares = [
        Share(member_id, value)
        for (member_id, _), value in zip(percentages, pence, strict=True)
    ]
    return SplitResult(shares=shares)


def split_amount(total_pence: int, amounts: list[tuple[str, int]]) -> SplitResult:
    """Split by fixed amounts; they must total the bill exactly."""
    if sum(amount for _, amount in amounts) != total_pence:
        raise SplitError("amounts must total the bill")
    return SplitResult(
        shares=[Share(member_id, amount) for member_id, amount in amounts]
    )


def split_income(
    total_pence: int, incomes_monthly: list[tuple[str, int]]
) -> SplitResult:
    """Split proportional to recurring monthly income (plan §4).

    One-off income is ignored by the caller (it passes monthly figures
    only). A participant with no income pays 0. If nobody has income the
    split falls back to equal and is flagged for review.
    """
    if any(income < 0 for _, income in incomes_monthly):
        raise SplitError("income cannot be negative")
    if sum(income for _, income in incomes_monthly) == 0:
        members = [member_id for member_id, _ in incomes_monthly]
        result = split_equal(total_pence, members)
        return SplitResult(shares=result.shares, needs_review=True)
    pence = _largest_remainder(total_pence, [income for _, income in incomes_monthly])
    return SplitResult(
        shares=[
            Share(member_id, value)
            for (member_id, _), value in zip(incomes_monthly, pence, strict=True)
        ]
    )
