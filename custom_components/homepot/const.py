"""Constants for the HomePot integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "homepot"

#: URL path that serves the built panel bundle from ``www/`` (plan §3).
STATIC_URL_PATH: Final = "/homepot_static"

#: Sidebar panel route, web component name and presentation (plan §3).
PANEL_URL_PATH: Final = "homepot"
PANEL_WEB_COMPONENT: Final = "homepot-panel"
PANEL_TITLE: Final = "HomePot"
PANEL_ICON: Final = "mdi:piggy-bank"
