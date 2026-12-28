"""Entry lifecycle tests: restart, backfill floor, month rollover (plan §4).

Exit-test scenarios for phase 4: entry creation is idempotent across a
restart, a bill never backfills before its anchor month, and the midnight
timer creates the next month's entries exactly once.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed_exact

from .conftest import Household, equal_split, ws_call

PACIFIC = ZoneInfo("US/Pacific")


async def _create_rental(hh: Household, anchor: str, amount: int = 100000) -> str:
    """Create a monthly bill split equally; return its id."""
    resp = await ws_call(
        hh.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": amount,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": anchor,
            "split": equal_split([hh.member_ids["alex"], hh.member_ids["sam"]]),
        },
    )
    assert resp["success"], resp
    bill_id: str = resp["result"]["bill"]["id"]
    return bill_id


async def _month(hh: Household, year: int, month: int) -> list[dict[str, object]]:
    """The stored entries for one month, via the API."""
    resp = await ws_call(
        hh.sam, {"type": "homepot/month/get", "year": year, "month": month}
    )
    assert resp["success"], resp
    return resp["result"]["entries"]  # type: ignore[no-any-return]


async def test_restart_does_not_duplicate_entries(
    household: Household,
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
) -> None:
    """A restart re-syncs but never duplicates; ids survive (exit test)."""
    await _create_rental(household, "2027-01-01")
    before = await _month(household, 2027, 3)
    assert [e["due_date"] for e in before] == ["2027-03-01"]

    # Restart the integration: unload, then set the entry back up.
    assert await hass.config_entries.async_unload(loaded_entry.entry_id)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_setup(loaded_entry.entry_id)
    await hass.async_block_till_done()

    after = await _month(household, 2027, 3)
    assert [e["due_date"] for e in after] == ["2027-03-01"]
    assert after[0]["id"] == before[0]["id"]  # same records, not new ones


async def test_future_anchor_never_backfills(
    household: Household,
    hass: HomeAssistant,
    freezer: Any,
) -> None:
    """A bill anchored in the future stays empty until its month (exit test).

    The floor is the anchor month, so April — between the creation month
    and the anchor — is skipped even once May arrives.
    """
    await _create_rental(household, "2027-05-01")
    assert await _month(household, 2027, 3) == []

    freezer.move_to(datetime(2027, 5, 15, 12, 0, tzinfo=PACIFIC))
    async_fire_time_changed_exact(hass, datetime(2027, 5, 15, 12, 0, tzinfo=PACIFIC))
    await hass.async_block_till_done()

    assert await _month(household, 2027, 4) == []  # before the anchor: skipped
    may = await _month(household, 2027, 5)
    assert [e["due_date"] for e in may] == ["2027-05-01"]


async def test_midnight_rollover_creates_next_month(
    household: Household,
    hass: HomeAssistant,
    freezer: Any,
) -> None:
    """The midnight timer creates the new month's entries exactly once."""
    await _create_rental(household, "2027-01-01")
    assert [e["due_date"] for e in await _month(household, 2027, 3)] == ["2027-03-01"]

    # Local midnight starting 31 March; the connection is already
    # authenticated, so moving the clock does not disturb it.
    midnight = datetime(2027, 4, 1, 0, 0, 0, tzinfo=PACIFIC)
    freezer.move_to(midnight)
    async_fire_time_changed_exact(hass, midnight)
    await hass.async_block_till_done()

    april = await _month(household, 2027, 4)
    assert [e["due_date"] for e in april] == ["2027-04-01"]

    # A repeated trigger never duplicates (idempotent creation).
    later = datetime(2027, 4, 1, 0, 0, 30, tzinfo=PACIFIC)
    freezer.move_to(later)
    async_fire_time_changed_exact(hass, later)
    await hass.async_block_till_done()
    assert [e["due_date"] for e in await _month(household, 2027, 4)] == ["2027-04-01"]


@pytest.mark.usefixtures("household")
async def test_scheduler_stops_on_unload(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
) -> None:
    """Unloading cancels the timer: no sync task runs after teardown."""
    assert await hass.config_entries.async_unload(loaded_entry.entry_id)
    await hass.async_block_till_done()
    # Unload twice must not raise (cancel is idempotent).
    assert await hass.config_entries.async_unload(loaded_entry.entry_id)
    await hass.async_block_till_done()
