"""The HomePot integration: household finance manager with a sidebar panel."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Final

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv

from . import api, notify, scheduler, store
from .const import (
    DOMAIN,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL_PATH,
    PANEL_WEB_COMPONENT,
    STATIC_URL_PATH,
)

_MANIFEST: Final[dict[str, Any]] = json.loads(
    (Path(__file__).parent / "manifest.json").read_text(encoding="utf-8")
)
VERSION: Final[str] = _MANIFEST["version"]

# The integration is configured through its config entry only; the schema
# helper keeps hassfest happy about async_setup (plan §3 registers the panel
# and static paths at domain level).
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

#: Entity platforms forwarded with the config entry (plan §6: sensors).
PLATFORMS: list[Platform] = [Platform.SENSOR]


async def async_setup(hass: HomeAssistant, config: dict[str, Any]) -> bool:
    """Set up HomePot: serve the built panel and the WebSocket API."""
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(
                STATIC_URL_PATH,
                str(Path(__file__).parent / "www"),
                False,  # cache_headers=False; the ?v= query busts caching
            )
        ]
    )
    api.register_api(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up a HomePot entry: load the store, sync entries, register the panel."""
    runtime = await store.async_setup_data(hass)
    hass.data[DOMAIN] = runtime
    runtime.cancel_scheduler = scheduler.async_start(hass)
    runtime.cancel_reminders = notify.async_start(hass)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_WEB_COMPONENT,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        require_admin=False,
        embed_iframe=False,
        module_url=f"{STATIC_URL_PATH}/homepot-panel.js?v={VERSION}",
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a HomePot entry: stop the schedulers, remove panel and runtime."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if not unloaded:
        return False
    runtime: store.HomePotRuntime | None = hass.data.get(DOMAIN)
    if runtime is not None:
        if runtime.cancel_scheduler is not None:
            runtime.cancel_scheduler()
        if runtime.cancel_reminders is not None:
            runtime.cancel_reminders()
    frontend.async_remove_panel(hass, PANEL_URL_PATH)
    hass.data.pop(DOMAIN, None)
    return True
