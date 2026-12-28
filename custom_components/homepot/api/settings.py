"""Household settings commands; Home Assistant admins only (plan §6).

The ``publish_sensors`` switch is the admin control for the published
sensors. Turning it on creates the entities; turning it off removes
them (the sensor platform's manager reacts to the ``settings`` change
event). The switch's visibility warning lives in the UI.

``notify/targets`` lists the ``notify`` platform entities this
instance offers, so each member can pick their own reminder target
(plan §6: "discover what the sandbox offers"). Any active member may
call it; it returns only entity ids and display names.

``settings/erase_all`` is the **only** way HomePot data is deleted
(plan §7: removing the integration keeps the data). Admin only, and
the UI gates it behind a typed confirmation.
"""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api.connection import ActiveConnection
from homeassistant.core import HomeAssistant

from .. import store
from .auth import api_command, require_active_member, require_runtime
from .session import EVENT_CHANGED

_LOGGER = logging.getLogger(__name__)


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


@websocket_api.require_admin
@api_command({"type": "homepot/settings/erase_all"})
async def settings_erase_all(
    hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Erase every HomePot record — the only delete path (plan §7).

    The store returns to its fresh-install state: no members, incomes,
    bills, entries, goals, contributions or reminder claims, and the
    sensor switch back to off. Removing the integration keeps the
    data; this command (admin only, typed confirmation in the UI) is
    what actually deletes it. The change event uses the ``all`` area so
    every client refetches everything and the sensor manager tears its
    entities down.
    """
    runtime = require_runtime(hass)
    async with runtime.lock:
        # Replace the document: every reader goes through ``runtime.data``
        # and re-reads it, so the swap is atomic to them (a TypedDict has
        # no in-place clear at the type level).
        runtime.data = store.initial_data()
        await runtime.store.async_save(runtime.data)
    _LOGGER.info("HomePot: all household data erased by user %s", connection.user.id)
    hass.bus.async_fire(EVENT_CHANGED, {"area": "all"})
    return {"erased": True}


def register(hass: HomeAssistant) -> None:
    """Register the settings and reminder-discovery commands."""
    websocket_api.async_register_command(hass, settings_get)
    websocket_api.async_register_command(hass, settings_update)
    websocket_api.async_register_command(hass, settings_erase_all)
    websocket_api.async_register_command(hass, notify_targets)
