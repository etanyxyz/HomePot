"""Settings commands over real WebSockets (plan phase 8).

The ``publish_sensors`` switch is admin-only; the sensor platform reacts
to the change event it fires (covered in ``test_sensors.py``).
``notify/targets`` is for any active member: it lists the notify
entities this instance offers, so members can pick their reminder
target.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .conftest import Household, equal_split, ws_call


async def call(client: Any, message: dict[str, Any]) -> dict[str, Any]:
    resp = await ws_call(client, message)
    assert resp["success"], resp
    result: dict[str, Any] = resp["result"]
    return result


async def test_settings_get_defaults_to_off(household: Household) -> None:
    result = await call(household.admin, {"type": "homepot/settings/get"})
    assert result == {"publish_sensors": False}


async def test_settings_commands_require_admin(household: Household) -> None:
    for message in (
        {"type": "homepot/settings/get"},
        {"type": "homepot/settings/update", "publish_sensors": True},
    ):
        resp = await ws_call(household.alex, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "unauthorized", message


async def test_settings_update_toggles_and_persists(household: Household) -> None:
    result = await call(
        household.admin, {"type": "homepot/settings/update", "publish_sensors": True}
    )
    assert result == {"publish_sensors": True}
    # The store really changed: a fresh read confirms it.
    assert await call(household.admin, {"type": "homepot/settings/get"}) == {
        "publish_sensors": True
    }
    result = await call(
        household.admin, {"type": "homepot/settings/update", "publish_sensors": False}
    )
    assert result == {"publish_sensors": False}


async def test_settings_update_rejects_non_bool(household: Household) -> None:
    resp = await ws_call(
        household.admin,
        {"type": "homepot/settings/update", "publish_sensors": "yes"},
    )
    assert not resp["success"]
    assert resp["error"]["code"] == "invalid_format"


async def test_settings_update_fires_change_event(household: Household) -> None:
    # alex subscribes; admin (a separate, unsubscribed client) issues the
    # command, so the two message streams never interleave on one socket.
    await household.alex.send_json_auto_id({"type": "homepot/subscribe"})
    sub_resp = await household.alex.receive_json()
    assert sub_resp["success"] is True
    resp = await ws_call(
        household.admin,
        {"type": "homepot/settings/update", "publish_sensors": True},
    )
    assert resp["success"], resp
    event = await household.alex.receive_json()
    assert event["type"] == "event"
    assert event["id"] == sub_resp["id"]
    assert event["event"] == {"changed": "settings"}


async def test_notify_targets_lists_notify_entities(
    household: Household, hass: HomeAssistant
) -> None:
    """Members get the live list of notify entities as picker options."""
    hass.states.async_set("notify.phone", "unknown", {"friendly_name": "My Phone"})
    hass.states.async_set("notify.tablet", "unknown")
    result = await call(household.alex, {"type": "homepot/notify/targets"})
    assert result["targets"] == [
        {"id": "notify.phone", "name": "My Phone"},
        {"id": "notify.tablet", "name": "notify.tablet"},
    ]


async def test_notify_targets_requires_active_member(household: Household) -> None:
    resp = await ws_call(household.guest, {"type": "homepot/notify/targets"})
    assert not resp["success"]
    assert resp["error"]["code"] == "not_member"


async def test_settings_erase_all_resets_to_fresh_install(household: Household) -> None:
    """Erase is the only delete path (plan §7): everything goes back."""
    await call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 10000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    await call(
        household.admin, {"type": "homepot/settings/update", "publish_sensors": True}
    )
    result = await call(household.admin, {"type": "homepot/settings/erase_all"})
    assert result == {"erased": True}
    members = await call(household.admin, {"type": "homepot/members/list"})
    assert members["members"] == []
    assert await call(household.admin, {"type": "homepot/settings/get"}) == {
        "publish_sensors": False
    }


async def test_settings_erase_all_requires_admin(household: Household) -> None:
    resp = await ws_call(household.alex, {"type": "homepot/settings/erase_all"})
    assert not resp["success"]
    assert resp["error"]["code"] == "unauthorized"


async def test_settings_erase_all_fires_the_all_area_event(
    household: Household,
) -> None:
    # alex subscribes while still a member; the admin then erases, and
    # every client must refetch everything (members, sensors included).
    await household.alex.send_json_auto_id({"type": "homepot/subscribe"})
    sub_resp = await household.alex.receive_json()
    assert sub_resp["success"] is True
    resp = await ws_call(household.admin, {"type": "homepot/settings/erase_all"})
    assert resp["success"], resp
    event = await household.alex.receive_json()
    assert event["type"] == "event"
    assert event["id"] == sub_resp["id"]
    assert event["event"] == {"changed": "all"}
