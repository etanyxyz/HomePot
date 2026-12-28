"""WebSocket API registration (plan §3 command table).

One module per command area; each registers its own commands. The API
is registered once at domain setup — every command checks that the
config entry runtime exists and answers ``not_loaded`` otherwise.
"""

from __future__ import annotations

from typing import Final

from homeassistant.core import HomeAssistant

from . import (
    bills,
    entries,
    goals,
    incomes,
    members,
    profile,
    session,
    settings,
    summary,
)

#: Command modules registered with the WebSocket API.
MODULES: Final = (
    session,
    members,
    profile,
    incomes,
    bills,
    entries,
    goals,
    summary,
    settings,
)


def register_api(hass: HomeAssistant) -> None:
    """Register every HomePot WebSocket command."""
    for module in MODULES:
        module.register(hass)
