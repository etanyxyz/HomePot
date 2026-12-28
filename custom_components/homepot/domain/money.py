"""Money maths: integer pence only, rounding half up (plan rules 3 and §4)."""

from __future__ import annotations

from .models import Frequency


def round_half_up_div(numerator: int, denominator: int) -> int:
    """Divide two integers, rounding halves up.

    Used for the monthly average of a recurring amount: an exact division
    stays exact, anything at .5 or above rounds away from zero for
    positive amounts (all HomePot money is positive).
    """
    if denominator <= 0:
        raise ValueError("denominator must be positive")
    quotient, remainder = divmod(numerator, denominator)
    if remainder * 2 >= denominator:
        quotient += 1
    return quotient


def annual_pence(amount_pence: int, frequency: Frequency) -> int:
    """annual = amount * n (plan §4 frequency conversion)."""
    return amount_pence * frequency.value


def recurring_monthly_average_pence(amount_pence: int, frequency: Frequency) -> int:
    """Monthly average of a *recurring* amount (frequency is not None).

    monthly = annual ÷ 12, rounded half up to a penny (plan §4). Callers
    that have already excluded one-offs use this to get an ``int``.
    """
    return round_half_up_div(annual_pence(amount_pence, frequency), 12)


def monthly_average_pence(amount_pence: int, frequency: Frequency | None) -> int | None:
    """Monthly average of a recurring amount; None for one-off items.

    A one-off has no monthly average: it counts only in the month it falls
    due (plan §4).
    """
    if frequency is None:
        return None
    return recurring_monthly_average_pence(amount_pence, frequency)
