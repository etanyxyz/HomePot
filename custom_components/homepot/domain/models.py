"""Shared domain models: frequencies, split methods and small records.

Pure data; no Home Assistant imports (plan §2).
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import Final


class Frequency(Enum):
    """Recurring frequencies with their occurrences per year (plan §4)."""

    WEEKLY = 52
    FORTNIGHTLY = 26
    EVERY_4_WEEKS = 13
    MONTHLY = 12
    QUARTERLY = 4
    ANNUAL = 1


#: Day-based frequencies count whole days from the anchor; month-based ones
#: step calendar months with day clamping (plan §4, recurrence rules).
DAY_BASED: Final[frozenset[Frequency]] = frozenset(
    {Frequency.WEEKLY, Frequency.FORTNIGHTLY, Frequency.EVERY_4_WEEKS}
)

#: Months between occurrences for the month-based frequencies.
MONTH_STEPS: Final[dict[Frequency, int]] = {
    Frequency.MONTHLY: 1,
    Frequency.QUARTERLY: 3,
    Frequency.ANNUAL: 12,
}

#: Days between occurrences for the day-based frequencies.
DAY_STEPS: Final[dict[Frequency, int]] = {
    Frequency.WEEKLY: 7,
    Frequency.FORTNIGHTLY: 14,
    Frequency.EVERY_4_WEEKS: 28,
}


class SplitMethod(Enum):
    """How a bill or joint goal is divided (plan §3 data model)."""

    EQUAL = "equal"
    INCOME = "income"
    PERCENT = "percent"
    AMOUNT = "amount"


@dataclass(frozen=True, slots=True)
class Share:
    """One participant's slice of a total, in pence."""

    member_id: str
    pence: int


@dataclass(frozen=True, slots=True)
class SplitResult:
    """Shares plus the plan's "needs review" flag for income splits."""

    shares: list[Share]
    needs_review: bool = False


@dataclass(frozen=True, slots=True)
class GoalSuggestion:
    """Suggested monthly contribution for a savings goal (plan §4)."""

    monthly_pence: int
    overdue: bool
