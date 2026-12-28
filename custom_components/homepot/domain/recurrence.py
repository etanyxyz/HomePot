"""Recurrence: due dates calculated from the anchor date (plan §4).

Always calculate from the anchor date, never from the previous occurrence:
a bill anchored on 31 January is due 28 February (29 in leap years) and
then 31 March.
"""

from __future__ import annotations

import calendar
from datetime import date, timedelta

from .models import DAY_BASED, DAY_STEPS, MONTH_STEPS, Frequency


def _clamp_to_month(year: int, month: int, day: int) -> date:
    """The given day, clamped to the last day of that month."""
    return date(year, month, min(day, calendar.monthrange(year, month)[1]))


def _month_add(year: int, month: int, steps: int) -> tuple[int, int]:
    """Add whole months, rolling the year over."""
    total = year * 12 + (month - 1) + steps
    return total // 12, total % 12 + 1


def due_dates_in_month(
    anchor: date,
    frequency: Frequency | None,
    year: int,
    month: int,
) -> list[date]:
    """Every due date of an item that falls inside one calendar month.

    ``frequency`` of ``None`` means a one-off item: it counts only in the
    month it falls due (plan §4). Future months are calculated for preview
    and not stored (plan §4), which is exactly what this pure function
    gives the caller for any month.
    """
    month_end = date(year, month, calendar.monthrange(year, month)[1])

    if frequency is None:
        if (anchor.year, anchor.month) == (year, month):
            return [anchor]
        return []

    due: list[date] = []
    if frequency in DAY_BASED:
        step = timedelta(days=DAY_STEPS[frequency])
        index = 0
        while True:
            candidate = anchor + index * step
            if candidate > month_end:
                break
            if (candidate.year, candidate.month) == (year, month):
                due.append(candidate)
            index += 1
        return due

    steps = MONTH_STEPS[frequency]
    index = 0
    while True:
        cand_year, cand_month = _month_add(anchor.year, anchor.month, index * steps)
        if (cand_year, cand_month) > (year, month):
            break
        candidate = _clamp_to_month(cand_year, cand_month, anchor.day)
        if (candidate.year, candidate.month) == (year, month):
            due.append(candidate)
        index += 1
    return due
