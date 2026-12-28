"""Reminder sending over the real store and a mocked notify service
(plan phase 8 exit test: "reminder received once").

``async_check_reminders`` is driven directly; the notify platform is a
registered mock so the send is observable. The clock is frozen at
2027-03-15 12:00 like the rest of the money tests.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.core import HomeAssistant, ServiceCall

from custom_components.homepot import notify
from custom_components.homepot.const import DOMAIN
from custom_components.homepot.notify import reminder_key
from custom_components.homepot.store import HomePotRuntime

from .conftest import Household, ws_call

DUE = date(2027, 3, 16)  # within a 3-day window of the frozen today


async def set_up_member(
    hass: HomeAssistant,
    household: Household,
    *,
    member: str = "alex",
    notify_target: str | None = "notify.test",
    remind_time: str = "00:00",
    remind_days: int = 3,
) -> str:
    """Give a member reminder settings and one unpaid entry due soon."""
    resp = await ws_call(
        getattr(household, member),
        {
            "type": "homepot/profile/update",
            "notify_target": notify_target,
            "remind_time": remind_time,
            "remind_days_before": remind_days,
        },
    )
    assert resp["success"], resp
    member_id = household.member_ids[member]
    runtime: HomePotRuntime = hass.data[DOMAIN]
    runtime.data["entries"]["e1"] = {
        "id": "e1",
        "bill_id": "b1",
        "due_date": DUE.isoformat(),
        "name": "Rent",
        "category": "housing",
        "amount": 10000,
        "shares": {member_id: 10000},
        "paid": {},
        "skipped": False,
        "overridden": False,
    }
    return member_id


def mock_notify(hass: HomeAssistant, calls: list[dict[str, Any]]) -> None:
    """A notify entity plus a ``send_message`` service that records calls."""
    hass.states.async_set("notify.test", "unknown")

    async def handler(service_call: ServiceCall) -> None:
        calls.append(dict(service_call.data))

    hass.services.async_register("notify", "send_message", handler)


async def test_reminder_sent_once_and_recorded(
    hass: HomeAssistant, household: Household
) -> None:
    member_id = await set_up_member(hass, household)
    calls: list[dict[str, Any]] = []
    mock_notify(hass, calls)

    assert await notify.async_check_reminders(hass) == 1
    assert len(calls) == 1
    assert calls[0]["entity_id"] == "notify.test"
    assert calls[0]["title"] == "HomePot — bills due"
    assert "Rent" in calls[0]["message"]
    assert "£100.00" in calls[0]["message"]

    runtime: HomePotRuntime = hass.data[DOMAIN]
    assert reminder_key("e1", member_id) in runtime.data["reminders_sent"]

    # A second sweep must not repeat it (plan §6: once per entry/member).
    assert await notify.async_check_reminders(hass) == 0
    assert len(calls) == 1


async def test_reminder_retried_after_a_failing_target(
    hass: HomeAssistant, household: Household
) -> None:
    member_id = await set_up_member(hass, household)
    hass.states.async_set("notify.test", "unknown")
    attempts = 0

    async def flaky(service_call: ServiceCall) -> None:
        nonlocal attempts
        attempts += 1
        raise RuntimeError("target offline")

    hass.services.async_register("notify", "send_message", flaky)

    runtime: HomePotRuntime = hass.data[DOMAIN]
    # The failure releases the claim so the next sweep retries.
    assert await notify.async_check_reminders(hass) == 0
    assert reminder_key("e1", member_id) not in runtime.data["reminders_sent"]
    assert attempts == 1
    assert await notify.async_check_reminders(hass) == 0
    assert attempts == 2  # retried, failed again, claim released again


async def test_missing_target_is_skipped_not_sent(
    hass: HomeAssistant, household: Household
) -> None:
    member_id = await set_up_member(hass, household)
    calls: list[dict[str, Any]] = []
    # No notify entity state is created, so the target is unavailable.

    async def handler(service_call: ServiceCall) -> None:
        calls.append(dict(service_call.data))

    hass.services.async_register("notify", "send_message", handler)

    runtime: HomePotRuntime = hass.data[DOMAIN]
    assert await notify.async_check_reminders(hass) == 0
    assert calls == []
    # The claim was released, so a later sweep retries once the target returns.
    assert reminder_key("e1", member_id) not in runtime.data["reminders_sent"]


async def test_no_target_no_send(hass: HomeAssistant, household: Household) -> None:
    await set_up_member(hass, household, notify_target=None)
    calls: list[dict[str, Any]] = []
    mock_notify(hass, calls)
    assert await notify.async_check_reminders(hass) == 0
    assert calls == []
