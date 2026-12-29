"""Store behaviour: fresh install, loading, corruption, migrations.

The ``hass`` fixture mocks storage I/O in memory (pytest-homeassistant's
``mock_storage``), so tests assert against the ``hass_storage`` dict.
The corruption test restores the real file I/O — the class is captured
at collection time, before the fixture patches it — and freezes time so
the repair issue's id is deterministic.
"""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import UnsupportedStorageVersionError
from homeassistant.helpers import issue_registry
from homeassistant.helpers import storage as storage_mod
from homeassistant.util import dt as dt_util

from custom_components.homepot.const import DOMAIN
from custom_components.homepot.store import (
    STORE_KEY,
    STORE_MINOR_VERSION,
    STORE_VERSION,
    StoreData,
    async_migrate,
    async_setup_data,
)

#: The real file I/O class, captured at collection time before the
#: ``hass`` fixture patches ``_FileStoreIO`` with the in-memory mock.
_REAL_FILE_STORE_IO = storage_mod._FileStoreIO

FROZEN = datetime(2026, 12, 28, 12, 0, 0, tzinfo=UTC)


def _envelope(
    data: dict[str, Any],
    version: int = STORE_VERSION,
    minor: int = STORE_MINOR_VERSION,
) -> dict[str, Any]:
    """A stored envelope as ``Store`` writes it."""
    return {
        "version": version,
        "minor_version": minor,
        "key": STORE_KEY,
        "data": data,
    }


async def test_migrate_current_version_passthrough() -> None:
    data: dict[str, Any] = {"members": {}, "settings": {"publish_sensors": False}}
    assert await async_migrate(STORE_VERSION, STORE_MINOR_VERSION, data) == data


async def test_migrate_unknown_version_raises() -> None:
    with pytest.raises(NotImplementedError):
        await async_migrate(STORE_VERSION + 1, 1, {})


async def test_fresh_install_creates_initial_data(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A first load writes the versioned initial document (plan §3)."""
    runtime = await async_setup_data(hass)

    expected: StoreData = {
        "members": {},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "reminders_sent": {},
        "settings": {"publish_sensors": False},
    }
    assert runtime.data == expected
    envelope = hass_storage[STORE_KEY]
    assert envelope["key"] == STORE_KEY
    assert envelope["version"] == STORE_VERSION
    assert envelope["minor_version"] == STORE_MINOR_VERSION
    assert envelope["data"] == expected


async def test_existing_data_at_current_version_loads(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A stored document at the current schema loads unchanged."""
    stored: dict[str, Any] = {
        "members": {},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "reminders_sent": {},
        "settings": {"publish_sensors": True},
    }
    hass_storage[STORE_KEY] = _envelope(stored)

    runtime = await async_setup_data(hass)

    assert runtime.data == stored


async def test_minor_v1_store_migrates_to_current(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A (1,1) store migrates forward: every later collection is added
    and existing data is untouched (plan §3 migration function)."""
    stored: dict[str, Any] = {"members": {}, "settings": {"publish_sensors": True}}
    hass_storage[STORE_KEY] = _envelope(stored, minor=1)

    runtime = await async_setup_data(hass)

    assert runtime.data["members"] == {}
    assert runtime.data["settings"] == {"publish_sensors": True}
    assert runtime.data["incomes"] == {}
    assert runtime.data["bills"] == {}
    assert runtime.data["entries"] == {}
    assert runtime.data["goals"] == {}
    assert runtime.data["contributions"] == {}
    assert runtime.data["reminders_sent"] == {}
    # The migration must persist, not just patch the in-memory copy:
    # a file stamped with a schema it lacks is the bug this guards.
    envelope = hass_storage[STORE_KEY]
    assert envelope["minor_version"] == STORE_MINOR_VERSION
    assert "goals" in envelope["data"]
    assert "contributions" in envelope["data"]
    assert "reminders_sent" in envelope["data"]


async def test_minor_v2_store_migrates_to_current(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A (1,2) store — the phase-4 schema — gains goals, contributions and
    reminders_sent in place, keeping every existing record (phases 6 and
    8)."""
    stored: dict[str, Any] = {
        "members": {"m1": {"id": "m1", "active": True}},
        "incomes": {},
        "bills": {},
        "entries": {},
        "settings": {"publish_sensors": False},
    }
    hass_storage[STORE_KEY] = _envelope(stored, minor=2)

    runtime = await async_setup_data(hass)

    assert runtime.data["members"] == {"m1": {"id": "m1", "active": True}}
    assert runtime.data["goals"] == {}
    assert runtime.data["contributions"] == {}
    assert runtime.data["reminders_sent"] == {}
    # Persisted, not just in memory (regression: HA's Store only runs
    # migrations through an overridden _async_migrate_func).
    envelope = hass_storage[STORE_KEY]
    assert envelope["version"] == STORE_VERSION
    assert envelope["minor_version"] == STORE_MINOR_VERSION
    assert envelope["data"]["members"] == {"m1": {"id": "m1", "active": True}}
    assert envelope["data"]["goals"] == {}
    assert envelope["data"]["contributions"] == {}
    assert envelope["data"]["reminders_sent"] == {}


async def test_minor_v3_store_migrates_to_current(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A (1,3) store — the phase-6 schema — gains reminders_sent in place
    (phase 8), keeping every existing record."""
    stored: dict[str, Any] = {
        "members": {"m1": {"id": "m1", "active": True}},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "settings": {"publish_sensors": False},
    }
    hass_storage[STORE_KEY] = _envelope(stored, minor=3)

    runtime = await async_setup_data(hass)

    assert runtime.data["members"] == {"m1": {"id": "m1", "active": True}}
    assert runtime.data["reminders_sent"] == {}
    envelope = hass_storage[STORE_KEY]
    assert envelope["minor_version"] == STORE_MINOR_VERSION
    assert envelope["data"]["reminders_sent"] == {}


async def test_minor_v4_store_drops_entry_payment_fields(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """A (1,4) store — before feedback round 2 — loses the paid/skipped
    entry fields; everything else is kept, overridden included."""
    stored: dict[str, Any] = {
        "members": {"m1": {"id": "m1", "active": True}},
        "incomes": {},
        "bills": {"b1": {"id": "b1", "name": "Rent"}},
        "entries": {
            "e1": {
                "id": "e1",
                "bill_id": "b1",
                "due_date": "2027-03-01",
                "name": "Rent",
                "category": "housing",
                "amount": 10000,
                "shares": {"m1": 10000},
                "paid": {"m1": "2027-03-02"},
                "skipped": True,
                "overridden": True,
            }
        },
        "goals": {},
        "contributions": {},
        "reminders_sent": {"e1:m1": "2027-03-01T09:00:00"},
        "settings": {"publish_sensors": False},
    }
    hass_storage[STORE_KEY] = _envelope(stored, minor=4)

    runtime = await async_setup_data(hass)

    entry = runtime.data["entries"]["e1"]
    assert "paid" not in entry
    assert "skipped" not in entry
    assert entry["overridden"] is True
    assert entry["shares"] == {"m1": 10000}
    assert runtime.data["bills"]["b1"]["name"] == "Rent"
    assert runtime.data["reminders_sent"] == {"e1:m1": "2027-03-01T09:00:00"}
    # Persisted, not just in memory.
    envelope = hass_storage[STORE_KEY]
    assert envelope["minor_version"] == STORE_MINOR_VERSION
    assert "paid" not in envelope["data"]["entries"]["e1"]
    assert "skipped" not in envelope["data"]["entries"]["e1"]


async def test_unmigratable_version_raises_files_issue_and_keeps_data(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    """An unknown future version raises, files a repair issue and leaves
    the stored data untouched (plan §3)."""
    stored: dict[str, Any] = {"members": {}, "settings": {}}
    hass_storage[STORE_KEY] = _envelope(stored, version=STORE_VERSION + 98)

    with pytest.raises(UnsupportedStorageVersionError):
        await async_setup_data(hass)

    assert hass_storage[STORE_KEY]["version"] == STORE_VERSION + 98
    entry = issue_registry.async_get(hass).async_get_issue(
        DOMAIN, "storage_load_failed"
    )
    assert entry is not None
    assert entry.translation_key == "storage_load_failed"


async def test_corrupt_file_is_reported_and_kept(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A corrupt store file is never silently reset: the real file I/O
    (restored here) moves it aside, files a repair issue, and HomePot
    starts fresh."""
    monkeypatch.setattr(dt_util, "utcnow", lambda: FROZEN)
    path = Path(hass.config.path(".storage", STORE_KEY))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("{ this is not json", encoding="utf-8")

    with patch.object(storage_mod, "_FileStoreIO", _REAL_FILE_STORE_IO):
        runtime = await async_setup_data(hass)

    assert runtime.data["members"] == {}
    assert list(path.parent.glob(f"{STORE_KEY}.corrupt.*")), "corrupt file kept"
    entry = issue_registry.async_get(hass).async_get_issue(
        "homeassistant", f"storage_corruption_{STORE_KEY}_{FROZEN.isoformat()}"
    )
    assert entry is not None
