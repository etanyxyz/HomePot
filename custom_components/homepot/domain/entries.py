"""Entry generation and recalculation rules (plan §4 "Entries and history").

Pure date/money logic with no Home Assistant or store imports, so it is
tested in isolation. Months are ``(year, month)`` tuples; every due date
is computed from the anchor date (see :mod:`recurrence`).
"""

from __future__ import annotations

from datetime import date

from .models import Frequency, IncomeInput, SplitMethod
from .money import recurring_monthly_average_pence
from .splits import split_amount, split_equal, split_income, split_percent


def _next_month(year: int, month: int) -> tuple[int, int]:
    """The following calendar month.

    Uses month-index arithmetic (``year * 12 + month``) so December rolls
    into the next January without a magic-number comparison.
    """
    total = year * 12 + month
    return total // 12, total % 12 + 1


def sync_months(
    anchor: date, frequency: Frequency | None, created: date, current: date
) -> list[tuple[int, int]]:
    """Calendar months that must have entries, oldest first.

    The floor is the later of the anchor month and the month the bill was
    created, so a bill never backfills before either (plan §4). The range
    ends at the current month: future months are preview-only and never
    stored. Returns an empty list when the bill has not started yet.
    """
    floor = max((anchor.year, anchor.month), (created.year, created.month))
    end = (current.year, current.month)
    if floor > end:
        return []
    months: list[tuple[int, int]] = []
    year, month = floor
    while (year, month) <= end:
        months.append((year, month))
        year, month = _next_month(year, month)
    return months


def should_recompute(
    due: date, current: date, has_paid: bool, overridden: bool
) -> bool:
    """Whether an entry is recalculated when its bill or income changes.

    Only unpaid, non-overridden entries from the current month onwards are
    touched; paid shares and past months are history (plan §4).
    """
    if overridden or has_paid:
        return False
    return (due.year, due.month) >= (current.year, current.month)


def compute_shares(
    method: SplitMethod,
    amount_pence: int,
    participants: list[str],
    values: list[int],
    income_by_member: dict[str, int],
) -> dict[str, int]:
    """Member-id → pence for one entry, per the split method (plan §4).

    ``values`` carries basis points for ``percent`` and pence for
    ``amount``; ``income_by_member`` carries each participant's recurring
    monthly income for ``income``. ``equal`` and ``income`` compute their
    shares here, so the stored ``values`` stay empty for those methods.
    """
    if method is SplitMethod.EQUAL:
        result = split_equal(amount_pence, participants)
    elif method is SplitMethod.PERCENT:
        result = split_percent(
            amount_pence, list(zip(participants, values, strict=True))
        )
    elif method is SplitMethod.AMOUNT:
        result = split_amount(
            amount_pence, list(zip(participants, values, strict=True))
        )
    else:
        result = split_income(
            amount_pence,
            [
                (member_id, income_by_member.get(member_id, 0))
                for member_id in participants
            ],
        )
    return {share.member_id: share.pence for share in result.shares}


def active_recurring_income_pence(
    incomes: list[IncomeInput], member_id: str, as_of: date
) -> int:
    """Monthly income from the recurring records active on ``as_of``.

    One-off income is ignored (plan §4). A record is active when its anchor
    date has passed and it has not ended. A salary change is stored as an
    end date on the old record plus a new record, so past months keep the
    figure that was in force then.
    """
    total = 0
    for income in incomes:
        if income.member_id != member_id or income.frequency is None:
            continue
        if income.anchor_date > as_of:
            continue
        if income.end_date is not None and income.end_date < as_of:
            continue
        total += recurring_monthly_average_pence(income.amount_pence, income.frequency)
    return total
