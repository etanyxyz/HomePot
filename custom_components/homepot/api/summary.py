"""Dashboard summary commands (plan §3 "Dashboard" group).

Three read-only figures feeding the Overview and My money screens:

- ``summary/household`` — the two Overview pots: the shared pot (this
  month's shared-bill totals by category, grand total, caller's own
  share) and the personal pot (the caller's share of all bills they can
  see, including their own personal bills). Personal bills are private
  to their owner (feedback round 3), so nothing leaks across members.
- ``summary/me`` — the caller's own left-over figures (plan §4). Own
  view only: the income figures are the caller's own records.
- ``summary/trends`` — the last twelve months of bill totals per
  category, shared (household totals) and personal (caller's share),
  for the Overview's stacked bars.

No writes, so no lock, no save and no change event: summaries are
derived, and the underlying areas already broadcast their own changes.
"""

from __future__ import annotations

from datetime import date
from typing import Any

import probatio
from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from ..services import summary as summary_service
from .auth import ApiError, api_command, require_active_member, require_runtime, today

#: How many months the trends command covers (plan §5: "last 12 months").
TREND_MONTHS: int = 12


def _resolve_month(msg: dict[str, Any], now: date) -> tuple[int, int]:
    """Validate an optional year/month pair, defaulting to ``now``."""
    year: int = msg.get("year", now.year)
    month: int = msg.get("month", now.month)
    try:
        date(year, month, 1)
    except ValueError as err:
        raise ApiError(
            "invalid", "year and month must be a valid calendar month"
        ) from err
    return year, month


@api_command(
    {
        "type": "homepot/summary/household",
        probatio.Optional("year"): int,
        probatio.Optional("month"): int,
    }
)
async def summary_household(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The shared and personal pots for one month (default: this month)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    year, month = _resolve_month(msg, today(hass))
    return summary_service.household_pot(runtime.data, year, month, member["id"])


@api_command({"type": "homepot/summary/me"})
async def summary_me(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The caller's own left-over figures (plan §4, own view only)."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    return summary_service.my_summary(runtime.data, member["id"], today(hass))


@api_command({"type": "homepot/summary/trends"})
async def summary_trends(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Bill totals per category for the last twelve months, both scopes."""
    runtime = require_runtime(hass)
    member = require_active_member(hass, connection)
    return summary_service.trends(runtime.data, today(hass), member["id"], TREND_MONTHS)


def register(hass: HomeAssistant) -> None:
    """Register the summary commands."""
    websocket_api.async_register_command(hass, summary_household)
    websocket_api.async_register_command(hass, summary_me)
    websocket_api.async_register_command(hass, summary_trends)
