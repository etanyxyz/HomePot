"""Entry-sync scheduling (plan §4).

Entries for the current month are created at setup, at each local
midnight and after any bill change. Creation is idempotent on
``(bill_id, due_date)``, so a restart or a repeated trigger never
duplicates; missed months are backfilled up to the bill's floor.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from homeassistant.core import HomeAssistant
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .api.session import EVENT_CHANGED
from .const import DOMAIN
from .services import entries as entry_service
from .store import HomePotRuntime


def _runtime(hass: HomeAssistant) -> HomePotRuntime | None:
    runtime: HomePotRuntime | None = hass.data.get(DOMAIN)
    return runtime


async def async_sync_now(hass: HomeAssistant) -> int:
    """Create any missing entries up to the current month and persist.

    Runs under the write lock so a concurrent API write cannot interleave.
    Returns the number of entries created.
    """
    runtime = _runtime(hass)
    if runtime is None:
        return 0
    today = dt_util.now(dt_util.get_time_zone(hass.config.time_zone)).date()
    async with runtime.lock:
        made = entry_service.sync_all_entries(runtime.data, today)
        if made:
            await runtime.store.async_save(runtime.data)
    if made:
        hass.bus.async_fire(EVENT_CHANGED, {"area": "entries"})
    return len(made)


def async_start(hass: HomeAssistant) -> Callable[[], None]:
    """Sync now, then at each local midnight; return the cancel callback.

    ``async_track_time_change`` matches local time, so daylight-saving
    shifts are handled by the tracker; entry creation is date-based and
    idempotent, a skipped or repeated tick never loses or doubles data.
    """

    async def on_midnight(_now: datetime) -> None:
        await async_sync_now(hass)

    # Sync immediately so a restart or a freshly added bill is current.
    hass.async_create_task(async_sync_now(hass))
    return async_track_time_change(hass, on_midnight, hour=0, minute=0, second=0)
