"""Household settings commands; Home Assistant admins only (plan §6).

The ``publish_sensors`` switch is the admin control for the published
sensors. Turning it on creates the entities; turning it off removes
them (the sensor platform's manager reacts to the ``settings`` change
event). The switch's visibility warning lives in the UI.

``notify/targets`` lists the ``notify`` platform entities this
instance offers, so each member can pick their own reminder target
(plan §6: "discover what the sandbox offers"). Any active member may
call it; it returns only entity ids and display names.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .auth import api_command, require_active_member, require_runtime
from .session import EVENT_CHANGED


@websocket_api.require_admin
@api_command({"type": "homepot/settings/get"})
async def settings_get(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The household settings an admin manages (currently just sensors)."""
    runtime = require_runtime(hass)
    return {"publish_sensors": runtime.data["settings"]["publish_sensors"]}


@websocket_api.require_admin
@api_command({"type": "homepot/settings/update", "publish_sensors": bool})
async def settings_update(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Turn the published sensors on or off."""
    runtime = require_runtime(hass)
    publish = msg["publish_sensors"]
    async with runtime.lock:
        runtime.data["settings"]["publish_sensors"] = publish
        await runtime.store.async_save(runtime.data)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "settings"})
    return {"publish_sensors": publish}


@api_command({"type": "homepot/notify/targets"})
async def notify_targets(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The notify platform entities a member can pick as their target.

    Read live from the state machine, so it reflects exactly what this
    instance offers now. Only ``id`` and a display ``name`` are
    returned — no private data.
    """
    require_runtime(hass)
    require_active_member(hass, connection)
    targets: list[dict[str, str]] = []
    for entity_id in hass.states.async_entity_ids("notify"):
        state = hass.states.get(entity_id)
        name = entity_id
        if state is not None:
            friendly = state.attributes.get("friendly_name")
            if isinstance(friendly, str) and friendly:
                name = friendly
        targets.append({"id": entity_id, "name": name})
    targets.sort(key=lambda target: target["name"].lower())
    return {"targets": targets}


def register(hass: HomeAssistant) -> None:
    """Register the settings and reminder-discovery commands."""
    websocket_api.async_register_command(hass, settings_get)
    websocket_api.async_register_command(hass, settings_update)
    websocket_api.async_register_command(hass, notify_targets)
