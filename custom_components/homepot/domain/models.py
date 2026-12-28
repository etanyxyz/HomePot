"""Shared domain models: frequencies, split methods and small records.

Pure data; no Home Assistant imports (plan §2).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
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

#: Frequency identifiers as stored in the store and sent by the UI: the
#: lowercase enum names ("monthly", "every_4_weeks", …). The enum *values*
#: are occurrences per year and are used for the maths, not for storage.
FREQUENCY_NAMES: Final[tuple[str, ...]] = tuple(
    member.name.lower() for member in Frequency
)


def frequency_from_name(name: str) -> Frequency:
    """The frequency for a stored/UI name such as ``"monthly"``.

    Raises ``KeyError`` for an unknown name; the API layer validates
    against :data:`FREQUENCY_NAMES` before this is reached.
    """
    return Frequency[name.upper()]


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


@dataclass(frozen=True, slots=True)
class IncomeInput:
    """One income record as the split maths sees it (plan §4).

    ``frequency`` of ``None`` means a one-off, which income splits ignore.
    The store record is mapped onto this by the service layer so the
    domain stays free of persistence types.
    """

    member_id: str
    amount_pence: int
    frequency: Frequency | None
    anchor_date: date
    end_date: date | None
