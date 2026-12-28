"""Domain goals: the plan §4 projection case and its edges."""

from __future__ import annotations

from datetime import date

from custom_components.homepot.domain.goals import (
    months_until,
    suggest_monthly,
    total_saved_pence,
)


def test_total_saved_sums_contributions() -> None:
    """saved = sum(contributions), withdrawals included as negatives."""
    assert total_saved_pence([50000, 25000]) == 75000
    assert total_saved_pence([50000, -10000]) == 40000
    assert total_saved_pence([]) == 0
    # Over-withdrawn can go negative; the suggestion maths clamps itself.
    assert total_saved_pence([1000, -5000]) == -4000


def test_months_until_includes_the_target_month() -> None:
    assert months_until(2027, 9, date(2026, 12, 15)) == 10
    assert months_until(2026, 12, date(2026, 12, 15)) == 1


def test_required_case_1000_by_sep_2027_from_dec_2026() -> None:
    suggestion = suggest_monthly(100000, 0, date(2026, 12, 15), 2027, 9)
    assert suggestion.monthly_pence == 10000  # £100 a month
    assert suggestion.overdue is False


def test_suggestion_rounds_up_to_the_penny() -> None:
    suggestion = suggest_monthly(1000, 0, date(2026, 12, 1), 2027, 2)
    assert suggestion.monthly_pence == 334  # ceil(1000/3)


def test_suggestion_never_below_zero_when_already_saved() -> None:
    suggestion = suggest_monthly(10000, 12000, date(2026, 12, 1), 2027, 9)
    assert suggestion.monthly_pence == 0
    assert suggestion.overdue is False


def test_past_target_date_is_overdue() -> None:
    suggestion = suggest_monthly(10000, 0, date(2027, 10, 1), 2027, 9)
    assert suggestion.monthly_pence == 0
    assert suggestion.overdue is True
