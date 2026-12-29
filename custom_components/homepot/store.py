"""Versioned JSON storage for HomePot (plan §3).

One private file under ``.storage/`` with a major and a minor version and
a migration function. Data that fails to load is never silently reset:
load and migration errors raise and file a repair issue, leaving the
file on disk untouched.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any, Final, TypedDict, cast

from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry
from homeassistant.helpers.issue_registry import IssueSeverity
from homeassistant.helpers.storage import Store

from .const import DOMAIN

#: Storage file key and schema versions (plan §3 data model).
#: Minor 2 added the incomes, bills and entries collections (plan phase 4);
#: minor 3 added the goals and contributions collections (plan phase 6);
#: minor 4 added the reminders_sent collection (plan phase 8);
#: minor 5 dropped the paid and skipped entry fields (feedback round 2:
#: no payment tracking — entries keep only an ``overridden`` flag).
STORE_KEY: Final = "homepot"
STORE_VERSION: Final = 1
STORE_MINOR_VERSION: Final = 5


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


class SplitRecord(TypedDict):
    """How a bill (later a joint goal) is divided (plan §3).

    ``values`` is meaningful for ``percent`` (basis points summing to 10000)
    and ``amount`` (pence summing to the bill); ``equal`` and ``income``
    compute their shares at split time, so their ``values`` stay empty.
    ``participants`` are member ids in display order.
    """

    method: str
    participants: list[str]
    values: list[int]


class IncomeRecord(TypedDict):
    """One recurring or one-off income figure for a member."""

    id: str
    member_id: str
    name: str
    amount: int
    one_off: bool
    frequency: str | None
    anchor_date: str
    end_date: str | None
    revision: int


class BillRecord(TypedDict):
    """One recurring or one-off bill shared by the household."""

    id: str
    name: str
    category: str
    amount: int
    one_off: bool
    frequency: str | None
    anchor_date: str
    end_date: str | None
    split: SplitRecord
    needs_review: bool
    notes: str
    #: ISO date the bill was created — the backfill floor (plan §4).
    created: str
    revision: int


class EntryRecord(TypedDict):
    """One dated occurrence of a bill (plan §3)."""

    id: str
    bill_id: str
    due_date: str
    name: str
    category: str
    amount: int
    #: member id -> pence owed.
    shares: dict[str, int]
    #: Direct edit: recalculations leave it alone (plan §4).
    overridden: bool


class GoalRecord(TypedDict):
    """A savings goal, personal or joint (plan §3 data model).

    Personal goals are private to their owner — including against HA
    admins (plan §1 rule 1). Joint goals are visible to every active
    member. ``target_date`` is the first day of the target month; the
    projection maths uses its year and month (plan §4).
    """

    id: str
    type: str  # "personal" | "joint"
    owner_id: str
    name: str
    target: int
    target_date: str
    planned_monthly: int | None
    split: SplitRecord
    archived: bool
    revision: int


class ContributionRecord(TypedDict):
    """One money movement on a goal (plan §3 data model).

    ``amount`` is negative for a withdrawal. Only the contributor can
    delete their own contribution (plan §4).
    """

    id: str
    goal_id: str
    member_id: str
    amount: int
    date: str
    note: str


class StoreData(TypedDict):
    """The whole HomePot store document."""

    members: dict[str, MemberRecord]
    incomes: dict[str, IncomeRecord]
    bills: dict[str, BillRecord]
    entries: dict[str, EntryRecord]
    goals: dict[str, GoalRecord]
    contributions: dict[str, ContributionRecord]
    #: Reminder bookkeeping (plan §6): ``"<entry_id>:<member_id>"`` → the
    #: ISO datetime the reminder was sent. Guarantees a member is
    #: reminded about a given entry's share at most once.
    reminders_sent: dict[str, str]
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
    #: Cancels the midnight entry-sync timer once registered (plan §4).
    cancel_scheduler: Callable[[], None] | None = None
    #: Cancels the reminder sweep once registered (plan §6).
    cancel_reminders: Callable[[], None] | None = None


def initial_data() -> StoreData:
    """The store document for a fresh install."""
    return {
        "members": {},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "reminders_sent": {},
        "settings": {"publish_sensors": False},
    }


def _ensure_schema(data: Mapping[str, Any]) -> dict[str, Any]:
    """Fill in missing top-level collections.

    Additive only — existing records are never touched, so this is a
    safety net for partial documents, never a silent reset (plan §3).
    """
    filled = dict(data)
    filled.setdefault("members", {})
    filled.setdefault("incomes", {})
    filled.setdefault("bills", {})
    filled.setdefault("entries", {})
    filled.setdefault("goals", {})
    filled.setdefault("contributions", {})
    filled.setdefault("reminders_sent", {})
    filled.setdefault("settings", {"publish_sensors": False})
    return filled


def _drop_entry_payment_fields(data: dict[str, Any]) -> dict[str, Any]:
    """Minor 5: drop paid/skipped state from every stored entry.

    Feedback round 2 removed payment tracking; ``overridden`` stays
    (direct edits are still allowed). Idempotent.
    """
    entries = data.get("entries")
    if isinstance(entries, dict):
        for entry in entries.values():
            if isinstance(entry, dict):
                entry.pop("paid", None)
                entry.pop("skipped", None)
    return data


async def async_migrate(
    old_version: int, old_minor_version: int, data: dict[str, Any]
) -> dict[str, Any]:
    """Migrate stored data to the current schema.

    Only known sources are migrated; anything else raises, so HomePot
    never guesses at data it does not understand (plan §3). Minor 2
    added the incomes, bills and entries collections (plan phase 4);
    minor 3 added goals and contributions (plan phase 6); minor 4 added
    reminders_sent (plan phase 8); minor 5 dropped the paid and skipped
    entry fields (feedback round 2). The additive fill-in pass serves
    every source, then the entry fields are dropped.
    """
    if (old_version, old_minor_version) == (STORE_VERSION, STORE_MINOR_VERSION):
        return data
    if (old_version, old_minor_version) in ((1, 1), (1, 2), (1, 3), (1, 4)):
        return _drop_entry_payment_fields(_ensure_schema(data))
    raise NotImplementedError(
        f"HomePot storage {old_version}.{old_minor_version} cannot be migrated"
    )


class _HomePotStore(Store[StoreData]):
    """HA's Store wired to HomePot's migration function (plan §3).

    HA calls ``_async_migrate_func`` during ``async_load`` when the
    stored versions differ; without this override the base class raises
    ``NotImplementedError`` and HA keeps the *old* data while stamping
    the new envelope — a file that claims a schema it does not have.
    """

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict[str, Any]
    ) -> dict[str, Any]:
        """Delegate to the module-level migration function."""
        return await async_migrate(old_major_version, old_minor_version, old_data)


async def async_setup_data(hass: HomeAssistant) -> HomePotRuntime:
    """Load the store, creating it on a fresh install.

    Raises on unrecoverable load or migration failure after filing a
    repair issue, so a broken store never turns into silent data loss.
    """
    store: Store[StoreData] = _HomePotStore(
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
    else:
        # Safety net for partial or hand-edited documents: fill any
        # missing collection without touching existing records.
        data = cast("StoreData", _ensure_schema(data))
    return HomePotRuntime(lock=asyncio.Lock(), store=store, data=data)


async def async_save_data(runtime: HomePotRuntime) -> None:
    """Persist the in-memory document under the write lock."""
    async with runtime.lock:
        await runtime.store.async_save(runtime.data)
