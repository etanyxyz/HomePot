"""Savings goals: projection maths (plan §4)."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date

from .models import GoalSuggestion


def total_saved_pence(contribution_amounts: Iterable[int]) -> int:
    """``saved = sum(contributions)`` (plan §4).

    Withdrawals are negative contributions, so the sum can fall; the
    projection maths clamps its own suggestions at zero regardless.
    """
    return sum(contribution_amounts)


def months_until(target_year: int, target_month: int, today: date) -> int:
    """Whole months from today to the target month, inclusive of it.

    months = (target_year - year) * 12 + (target_month - month) + 1
    """
    return (target_year - today.year) * 12 + (target_month - today.month) + 1


def _ceil_div(numerator: int, denominator: int) -> int:
    """Integer division rounded up (denominator positive)."""
    return -(-numerator // denominator)


def suggest_monthly(
    target_pence: int,
    saved_pence: int,
    today: date,
    target_year: int,
    target_month: int,
) -> GoalSuggestion:
    """Suggested monthly contribution, never below 0 (plan §4).

    suggested = ceil((target - saved) / months). A past target date is
    reported as overdue by the caller's UI; the maths still clamps at 0
    so a withdrawn goal never suggests a negative payment.
    """
    months = months_until(target_year, target_month, today)
    if months <= 0:
        return GoalSuggestion(monthly_pence=0, overdue=True)
    remaining = target_pence - saved_pence
    if remaining <= 0:
        return GoalSuggestion(monthly_pence=0, overdue=False)
    return GoalSuggestion(monthly_pence=_ceil_div(remaining, months), overdue=False)
