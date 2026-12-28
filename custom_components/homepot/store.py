"""Versioned JSON storage for HomePot (plan §3).

One private file under ``.storage/`` with a major and a minor version and
a migration function. Data that fails to load is never silently reset:
load and migration errors raise and file a repair issue, leaving the
file on disk untouched.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Any, Final, TypedDict

from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry
from homeassistant.helpers.issue_registry import IssueSeverity
from homeassistant.helpers.storage import Store

from .const import DOMAIN

#: Storage file key and schema versions (plan §3 data model).
STORE_KEY: Final = "homepot"
STORE_VERSION: Final = 1
STORE_MINOR_VERSION: Final = 1


class MemberRecord(TypedDict):
    """One household member linked to an HA user account."""

    id: str
    ha_user_id: str
    display_name: str
    colour: str
    active: bool
    share_income_for_splits: bool
    notify_target: str | None
    remind_days_before: int
    remind_time: str


class SettingsRecord(TypedDict):
    """Household-wide settings."""

    publish_sensors: bool


class StoreData(TypedDict):
    """The whole HomePot store document."""

    members: dict[str, MemberRecord]
    settings: SettingsRecord


#: Colours assigned to members in order when they join (plan §3).
COLOR_PALETTE: Final[tuple[str, ...]] = (
    "#e63946",
    "#f4a261",
    "#2a9d8f",
    "#457b9d",
    "#9b5de5",
    "#00bbf9",
    "#f15bb5",
    "#00f5d4",
)


@dataclass(slots=True)
class HomePotRuntime:
    """Live state of a loaded HomePot entry."""

    lock: asyncio.Lock
    store: Store[StoreData]
    data: StoreData


def initial_data() -> StoreData:
    """The store document for a fresh install."""
    return {"members": {}, "settings": {"publish_sensors": False}}


async def async_migrate(
    old_version: int, old_minor_version: int, data: dict[str, Any]
) -> dict[str, Any]:
    """Migrate stored data to the current schema.

    Version 1 is the first released schema, so nothing migrates yet.
    Unknown versions raise: HomePot never guesses at data it does not
    understand (plan §3).
    """
    if (old_version, old_minor_version) == (STORE_VERSION, STORE_MINOR_VERSION):
        return data
    raise NotImplementedError(
        f"HomePot storage {old_version}.{old_minor_version} cannot be migrated"
    )


async def async_setup_data(hass: HomeAssistant) -> HomePotRuntime:
    """Load the store, creating it on a fresh install.

    Raises on unrecoverable load or migration failure after filing a
    repair issue, so a broken store never turns into silent data loss.
    """
    store: Store[StoreData] = Store(
        hass,
        STORE_VERSION,
        STORE_KEY,
        private=True,
        minor_version=STORE_MINOR_VERSION,
    )
    try:
        data = await store.async_load()
    except Exception as err:
        issue_registry.async_create_issue(
            hass,
            DOMAIN,
            "storage_load_failed",
            is_fixable=False,
            is_persistent=True,
            severity=IssueSeverity.CRITICAL,
            translation_key="storage_load_failed",
            translation_placeholders={"error": str(err)},
        )
        raise
    if data is None:
        # Either a fresh install, or a corrupt file that Store already
        # reported: it moves the file aside as .corrupt.* and files its
        # own repair issue before returning None.
        data = initial_data()
        await store.async_save(data)
    return HomePotRuntime(lock=asyncio.Lock(), store=store, data=data)


async def async_save_data(runtime: HomePotRuntime) -> None:
    """Persist the in-memory document under the write lock."""
    async with runtime.lock:
        await runtime.store.async_save(runtime.data)
