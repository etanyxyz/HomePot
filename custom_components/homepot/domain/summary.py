"""Household summaries: the "left over" figures (plan §4).

Left over (own view only) = recurring income - own share of recurring
bills - own planned goal contributions, as monthly figures. The This month
view also includes one-off income and one-off bill shares.
"""

from __future__ import annotations


def leftover_monthly(
    income_monthly_pence: int,
    recurring_bill_share_pence: int,
    planned_goal_pence: int,
) -> int:
    """Monthly left-over figure; negative when commitments exceed income."""
    return income_monthly_pence - recurring_bill_share_pence - planned_goal_pence


def leftover_this_month(
    income_monthly_pence: int,
    one_off_income_pence: int,
    recurring_bill_share_pence: int,
    one_off_bill_share_pence: int,
    planned_goal_pence: int,
) -> int:
    """This month's left-over figure, including one-off income and bills."""
    return (
        income_monthly_pence
        + one_off_income_pence
        - recurring_bill_share_pence
        - one_off_bill_share_pence
        - planned_goal_pence
    )
