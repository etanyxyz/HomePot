"""Identity and permission rules for the WebSocket API (plan §3).

Identity comes only from ``connection.user.id``; no command accepts the
caller's identity in the message. Domain errors carry the plan's six
codes and are sent verbatim to clients.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from datetime import date
from functools import wraps
from typing import Any, Final

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import VolDictType
from homeassistant.util import dt as dt_util

from ..const import DOMAIN
from ..domain.models import FREQUENCY_NAMES
from ..services import ConflictError, NotYoursError, PaidError
from ..services.members import member_by_ha_user
from ..store import (
    BillRecord,
    ContributionRecord,
    EntryRecord,
    GoalRecord,
    HomePotRuntime,
    IncomeRecord,
    MemberRecord,
)

#: The plan's §3 error codes, returned to clients verbatim.
NOT_LOADED: Final = "not_loaded"
NOT_MEMBER: Final = "not_member"
FORBIDDEN: Final = "forbidden"
NOT_FOUND: Final = "not_found"
INVALID: Final = "invalid"
CONFLICT: Final = "conflict"

type AsyncCommandHandler = Callable[
    [HomeAssistant, ActiveConnection, dict[str, Any]], Awaitable[Any]
]
type SyncCommandHandler = Callable[
    [HomeAssistant, ActiveConnection, dict[str, Any]], None
]


class ApiError(Exception):
    """A command failed with one of the plan's error codes."""

    def __init__(self, code: str, message: str) -> None:
        self.code = code
        self.message = message
        super().__init__(message)


def require_runtime(hass: HomeAssistant) -> HomePotRuntime:
    """The live entry runtime, or ``not_loaded``."""
    runtime: HomePotRuntime | None = hass.data.get(DOMAIN)
    if runtime is None:
        raise ApiError(NOT_LOADED, "HomePot is not set up")
    return runtime


def require_active_member(
    hass: HomeAssistant, connection: ActiveConnection
) -> MemberRecord:
    """The caller's member record, or ``not_member`` / ``forbidden``.

    Income, bills and entries need an active member; a non-member gets
    ``not_member`` and a turned-off member ``forbidden`` (plan §3).
    """
    runtime = require_runtime(hass)
    member = member_by_ha_user(runtime.data, connection.user.id)
    if member is None:
        raise ApiError(NOT_MEMBER, "You are not a HomePot member")
    if not member["active"]:
        raise ApiError(FORBIDDEN, "HomePot is turned off for you")
    return member


def today(hass: HomeAssistant) -> date:
    """The current local date in the instance's time zone."""
    return dt_util.now(dt_util.get_time_zone(hass.config.time_zone)).date()


@contextmanager
def service_errors() -> Iterator[None]:
    """Map service-layer errors onto the plan's codes (plan §3)."""
    try:
        yield
    except KeyError as err:
        raise ApiError(NOT_FOUND, "No such record") from err
    except ConflictError as err:
        raise ApiError(CONFLICT, "The record changed; reload and try again") from err
    except NotYoursError as err:
        raise ApiError(FORBIDDEN, "Only the contributor can delete that") from err
    except PaidError as err:
        raise ApiError(
            INVALID, "A share was paid on this bill; end it instead of deleting"
        ) from err


def positive_pence(value: object, field: str) -> int:
    """A positive integer number of pence, or ``invalid``."""
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ApiError(INVALID, f"{field} must be a positive number of pence")
    return value


def frequency_name(
    value: object, one_off: bool, field: str = "frequency"
) -> str | None:
    """A valid recurring frequency name, or ``None`` for a one-off."""
    if one_off:
        return None
    if value is None:
        raise ApiError(INVALID, f"{field} is required unless the item is one_off")
    if not isinstance(value, str) or value not in FREQUENCY_NAMES:
        raise ApiError(INVALID, f"{field} must be one of {', '.join(FREQUENCY_NAMES)}")
    return value


def iso_date(value: object, field: str) -> date:
    """An ISO ``YYYY-MM-DD`` date, or ``invalid``."""
    if not isinstance(value, str):
        raise ApiError(INVALID, f"{field} must be an ISO date (YYYY-MM-DD)")
    try:
        return date.fromisoformat(value)
    except ValueError as err:
        raise ApiError(INVALID, f"{field} must be an ISO date (YYYY-MM-DD)") from err


def income_view(income: IncomeRecord) -> dict[str, Any]:
    """Allow-listed view of an income record."""
    return {
        "id": income["id"],
        "member_id": income["member_id"],
        "name": income["name"],
        "amount": income["amount"],
        "one_off": income["one_off"],
        "frequency": income["frequency"],
        "anchor_date": income["anchor_date"],
        "end_date": income["end_date"],
        "revision": income["revision"],
    }


def bill_view(bill: BillRecord) -> dict[str, Any]:
    """Allow-listed view of a bill record."""
    return {
        "id": bill["id"],
        "name": bill["name"],
        "category": bill["category"],
        "amount": bill["amount"],
        "one_off": bill["one_off"],
        "frequency": bill["frequency"],
        "anchor_date": bill["anchor_date"],
        "end_date": bill["end_date"],
        "split": bill["split"],
        "needs_review": bill["needs_review"],
        "notes": bill["notes"],
        "created": bill["created"],
        "revision": bill["revision"],
    }


def entry_view(entry: EntryRecord) -> dict[str, Any]:
    """Allow-listed view of an entry record."""
    return {
        "id": entry["id"],
        "bill_id": entry["bill_id"],
        "due_date": entry["due_date"],
        "name": entry["name"],
        "category": entry["category"],
        "amount": entry["amount"],
        "shares": entry["shares"],
        "paid": entry["paid"],
        "skipped": entry["skipped"],
        "overridden": entry["overridden"],
    }


def member_view(member: MemberRecord) -> dict[str, Any]:
    """Allow-listed view of a member record (plan §3: never raw records)."""
    return {
        "id": member["id"],
        "ha_user_id": member["ha_user_id"],
        "display_name": member["display_name"],
        "colour": member["colour"],
        "active": member["active"],
        "share_income_for_splits": member["share_income_for_splits"],
        "notify_target": member["notify_target"],
        "remind_days_before": member["remind_days_before"],
        "remind_time": member["remind_time"],
    }


def goal_view(goal: GoalRecord) -> dict[str, Any]:
    """Allow-listed view of a goal record's own fields (plan §3).

    The projection figures (``saved``, ``suggested_monthly``,
    ``overdue``, ``suggested_shares``) are computed per caller in
    ``api/goals.py`` and merged on top — they depend on the clock and,
    for income splits, on consent-filtered incomes.
    """
    return {
        "id": goal["id"],
        "type": goal["type"],
        "owner_id": goal["owner_id"],
        "name": goal["name"],
        "target": goal["target"],
        "target_date": goal["target_date"],
        "planned_monthly": goal["planned_monthly"],
        "split": goal["split"],
        "archived": goal["archived"],
        "revision": goal["revision"],
    }


def contribution_view(contribution: ContributionRecord) -> dict[str, Any]:
    """Allow-listed view of a contribution record."""
    return {
        "id": contribution["id"],
        "goal_id": contribution["goal_id"],
        "member_id": contribution["member_id"],
        "amount": contribution["amount"],
        "date": contribution["date"],
        "note": contribution["note"],
    }


def api_command(
    schema: VolDictType,
) -> Callable[[AsyncCommandHandler], SyncCommandHandler]:
    """Tag an async handler as a HomePot command with error mapping.

    Mirrors ``websocket_api.async_response`` but maps :class:`ApiError`
    to the plan's codes instead of HA's generic ones, and tags the
    result with the command schema so ``require_admin`` can wrap it.
    """

    def decorate(func: AsyncCommandHandler) -> SyncCommandHandler:
        @websocket_api.async_response
        @wraps(func)
        async def handler(
            hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
        ) -> None:
            try:
                result = await func(hass, connection, msg)
            except ApiError as err:
                connection.send_error(msg["id"], err.code, err.message)
                return
            connection.send_result(msg["id"], result)

        return websocket_api.websocket_command(schema)(handler)

    return decorate
