"""Bill-due reminders (plan §6).

Each member picks their own notify target (a ``notify`` platform entity
id) and a time; at that time — or the next sweep after it — HomePot
reminds them about the shares due within their chosen window.
A reminder is sent **once per entry per member** and recorded in the
store (``reminders_sent``), so a restart or a repeated sweep never
duffs the same bill twice.

Sending goes through the current ``notify`` mechanism: the
``notify.send_message`` entity service on the member's target entity.
A failing target logs a warning **without amounts** and never stops
the other members (plan §6, §1 rule 5 — no private data in logs).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from typing import Final

from homeassistant.core import HomeAssistant
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .services import bills as bill_service
from .store import EntryRecord, HomePotRuntime, MemberRecord, StoreData

_LOGGER = logging.getLogger(__name__)

#: The sweep fires every five minutes on the hour. The check is cheap
#: (a few members and entries) and idempotent, so a frequent sweep keeps
#: reminders close to each member's chosen time without a per-member timer.
SWEEP_MINUTES: Final[list[int]] = list(range(0, 60, 5))


def reminder_key(entry_id: str, member_id: str) -> str:
    """The ``reminders_sent`` key for one entry and member."""
    return f"{entry_id}:{member_id}"


def format_pence(pence: int) -> str:
    """Render pence as ``£12.34`` for a notification message."""
    sign = "-" if pence < 0 else ""
    whole, frac = divmod(abs(pence), 100)
    return f"{sign}£{whole}.{frac:02d}"


def _parse_time(value: str) -> time:
    """Parse a validated ``HH:MM`` reminder time."""
    hour, minute = value.split(":", 1)
    return time(int(hour), int(minute))


def find_due_reminders(
    data: StoreData, now: datetime, today: date
) -> list[tuple[MemberRecord, list[EntryRecord]]]:
    """The (member, entries) pairs that should be reminded now.

    A member is due when they are active, have a notify target, their
    chosen time has passed, and they have a share due within
    ``remind_days_before`` days that has not been reminded yet.
    Past-due (overdue) shares are included: a bill due yesterday still
    needs chasing, once. Payment state is not tracked (feedback round 2).
    """
    due: list[tuple[MemberRecord, list[EntryRecord]]] = []
    # Local wall-clock time-of-day, compared against each member's
    # naive ``HH:MM`` reminder time.
    now_time = now.replace(tzinfo=None).time()
    for member in data["members"].values():
        if not member["active"]:
            continue
        target = member["notify_target"]
        if not target:
            continue
        try:
            remind_at = _parse_time(member["remind_time"])
        except ValueError, AttributeError:
            continue  # validated at profile update; never guess here
        if now_time < remind_at:
            continue
        limit = today + timedelta(days=member["remind_days_before"])
        entries: list[EntryRecord] = []
        for entry in data["entries"].values():
            bill = data["bills"].get(entry["bill_id"])
            if bill is not None and not bill_service.bill_visible_to(
                bill, member["id"]
            ):
                continue
            if member["id"] not in entry["shares"]:
                continue
            if date.fromisoformat(entry["due_date"]) > limit:
                continue
            if reminder_key(entry["id"], member["id"]) in data["reminders_sent"]:
                continue
            entries.append(entry)
        if entries:
            due.append((member, entries))
    return due


def _build_message(member: MemberRecord, entries: list[EntryRecord]) -> str:
    """The reminder body: the member's own shares and due dates.

    Shared-bill names, shares and due dates are household-level (plan §1
    rule 2); a personal bill's shares only ever name its owner, so only
    the owner is reminded about it (feedback round 3). Either way the
    figures are this member's own commitments.
    """
    member_id = member["id"]
    parts = [
        f"{entry['name']} {format_pence(entry['shares'].get(member_id, 0))} "
        f"due {entry['due_date']}"
        for entry in entries
    ]
    count = len(entries)
    noun = "bill is" if count == 1 else "bills are"
    return f"{count} {noun} due soon: " + "; ".join(parts) + "."


async def _release(
    hass: HomeAssistant, runtime: HomePotRuntime, keys: list[str]
) -> None:
    """Undo a claim after a failed send so the next sweep retries."""
    async with runtime.lock:
        for key in keys:
            runtime.data["reminders_sent"].pop(key, None)
        await runtime.store.async_save(runtime.data)


async def async_check_reminders(hass: HomeAssistant) -> int:
    """Send any due reminders; return how many entries were reminded.

    Runs as a background task. The due entries are claimed (marked in
    ``reminders_sent``) under the write lock before anything is sent,
    so a concurrent or repeated sweep can never send the same reminder
    twice; a member whose target fails has their claim released so the
    next sweep retries them.
    """
    runtime: HomePotRuntime | None = hass.data.get(DOMAIN)
    if runtime is None:
        return 0
    now = dt_util.now(dt_util.get_time_zone(hass.config.time_zone))
    today = now.date()
    async with runtime.lock:
        due = find_due_reminders(runtime.data, now, today)
        if not due:
            return 0
        stamp = now.isoformat()
        claimed: dict[str, list[str]] = {}
        for member, entries in due:
            keys = [reminder_key(entry["id"], member["id"]) for entry in entries]
            for key in keys:
                runtime.data["reminders_sent"][key] = stamp
            claimed[member["id"]] = keys
        await runtime.store.async_save(runtime.data)

    sent = 0
    for member, entries in due:
        target = member["notify_target"]
        if target is None or hass.states.get(target) is None:
            await _release(hass, runtime, claimed[member["id"]])
            _LOGGER.warning(
                "HomePot reminder skipped for %s: notify target %r is not available",
                member["display_name"],
                target,
            )
            continue
        message = _build_message(member, entries)
        try:
            await hass.services.async_call(
                "notify",
                "send_message",
                {
                    "entity_id": target,
                    "message": message,
                    "title": "HomePot — bills due",
                },
                blocking=True,
            )
        except Exception as err:
            await _release(hass, runtime, claimed[member["id"]])
            _LOGGER.warning(
                "HomePot reminder failed for %s: %s",
                member["display_name"],
                type(err).__name__,
            )
            continue
        sent += len(entries)
    return sent


def async_start(hass: HomeAssistant) -> Callable[[], None]:
    """Check now, then every five minutes; return the cancel callback."""

    async def on_tick(_now: datetime) -> None:
        await async_check_reminders(hass)

    hass.async_create_task(async_check_reminders(hass))
    return async_track_time_change(hass, on_tick, minute=SWEEP_MINUTES, second=0)
