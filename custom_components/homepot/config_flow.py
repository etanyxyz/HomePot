"""Config flow for HomePot."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class HomePotConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the HomePot config flow.

    HomePot is a single-configuration integration (``single_config_entry``
    in the manifest): the first admin to open it sets it up, later attempts
    are refused by Home Assistant itself.
    """

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Handle the single HomePot configuration."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="HomePot", data={})
