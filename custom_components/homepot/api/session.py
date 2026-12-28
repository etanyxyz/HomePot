"""Session commands: who am I, and change notifications (plan §3)."""

from __future__ import annotations

from typing import Any, Final

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import Event, HomeAssistant, callback

from ..services.members import member_by_ha_user
from .auth import api_command, member_view, require_runtime

#: Internal event fired whenever stored data changes. Subscribers get
#: only the area name, never the data itself (plan §3).
EVENT_CHANGED: Final = "homepot_changed"


@api_command({"type": "homepot/session/get"})
async def session_get(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Tell the caller who they are in this household.

    Works for any authenticated user: non-members get ``member: null``
    so the panel can offer the join/setup screen, and turned-off
    members get their record back so the panel can explain it.
    """
    runtime = require_runtime(hass)
    member = member_by_ha_user(runtime.data, connection.user.id)
    return {
        "member": member_view(member) if member is not None else None,
        "is_admin": bool(connection.user.is_admin),
    }


@api_command({"type": "homepot/subscribe"})
async def subscribe(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> None:
    """Subscribe to change notifications; the client then refetches."""

    @callback
    def forward(event: Event) -> None:
        # @callback keeps the listener on the event loop: plain
        # listeners run in an executor thread (async_run_hass_job) and
        # sending on a websocket from there is not thread-safe.
        connection.send_event(msg["id"], {"changed": event.data["area"]})

    connection.subscriptions[msg["id"]] = hass.bus.async_listen(
        EVENT_CHANGED, forward
    )


def register(hass: HomeAssistant) -> None:
    """Register the session commands."""
    websocket_api.async_register_command(hass, session_get)
    websocket_api.async_register_command(hass, subscribe)