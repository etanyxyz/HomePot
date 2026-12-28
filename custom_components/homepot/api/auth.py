"""Identity and permission rules for the WebSocket API (plan §3).

Identity comes only from ``connection.user.id``; no command accepts the
caller's identity in the message. Domain errors carry the plan's six
codes and are sent verbatim to clients.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from functools import wraps
from typing import Any, Final

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant
from homeassistant.helpers.typing import VolDictType

from ..const import DOMAIN
from ..store import HomePotRuntime, MemberRecord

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
