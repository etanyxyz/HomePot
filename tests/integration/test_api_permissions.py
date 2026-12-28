"""Permission matrix for the HomePot WebSocket API (plan phase 3 exit).

Covers: HA admin, active member, other member, turned-off member and
non-member — plus the not_loaded, unauthorized and invalid-payload
paths. Every command takes identity only from the connection (plan §3).
"""

from __future__ import annotations

from typing import Any

import pytest
from homeassistant.auth import models as auth_models
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from custom_components.homepot.const import DOMAIN
from custom_components.homepot.store import COLOR_PALETTE

from .conftest import create_test_user, ws_access_token

#: The allow-listed fields a member view may contain (plan §3).
MEMBER_VIEW_FIELDS = {
    "id",
    "ha_user_id",
    "display_name",
    "colour",
    "active",
    "share_income_for_splits",
    "notify_target",
    "remind_days_before",
    "remind_time",
}


async def ws_call(client: MockHAClientWebSocket, msg: dict[str, Any]) -> dict[str, Any]:
    """Send one command and return the full response message."""
    await client.send_json_auto_id(msg)
    resp: dict[str, Any] = await client.receive_json()
    return resp


@pytest.fixture
async def users(hass: HomeAssistant) -> dict[str, auth_models.User]:
    """HA admin, two members-to-be and one non-member.

    The admin is created first: with no other user in the store, the
    first user created becomes the HA owner (and therefore admin).
    """
    admin = await create_test_user(hass, "Admin")
    assert admin.is_owner, "the first created user becomes the HA owner"
    return {
        "admin": admin,
        "alex": await create_test_user(hass, "Alex"),
        "sam": await create_test_user(hass, "Sam"),
        "guest": await create_test_user(hass, "Guest"),
    }


@pytest.fixture
async def tokens(
    hass: HomeAssistant,
    users: dict[str, auth_models.User],
    local_auth: Any,
) -> dict[str, str]:
    """A WebSocket access token per test user.

    ``local_auth`` registers the homeassistant auth provider, which
    token creation validates against.
    """
    return {name: await ws_access_token(hass, user) for name, user in users.items()}


async def test_session_get_reports_identity(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """session/get answers who the caller is, for every role."""
    ws = await hass_ws_client(access_token=tokens["alex"])
    resp = await ws_call(ws, {"type": "homepot/session/get"})
    assert resp["success"] is True
    assert resp["result"] == {"member": None, "is_admin": False}

    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    resp = await ws_call(ws_admin, {"type": "homepot/session/get"})
    assert resp["result"]["is_admin"] is True
    assert resp["result"]["member"] is None


async def test_admin_enables_members(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Journey 1: the admin enables members; candidates drive the picker."""
    ws = await hass_ws_client(access_token=tokens["admin"])

    resp = await ws_call(ws, {"type": "homepot/members/candidates"})
    assert resp["success"] is True
    candidates = {c["ha_user_id"] for c in resp["result"]["candidates"]}
    assert {u.id for u in users.values()} <= candidates
    for candidate in resp["result"]["candidates"]:
        assert set(candidate) == {"ha_user_id", "name"}

    resp = await ws_call(
        ws,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["alex"].id,
            "active": True,
        },
    )
    assert resp["success"] is True
    member = resp["result"]["member"]
    assert member["ha_user_id"] == users["alex"].id
    assert member["display_name"] == "Alex"
    assert member["active"] is True
    assert member["colour"] in COLOR_PALETTE
    assert set(member) == MEMBER_VIEW_FIELDS

    resp = await ws_call(
        ws,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": True,
        },
    )
    assert resp["success"] is True

    # Enabled members drop out of the candidate list.
    resp = await ws_call(ws, {"type": "homepot/members/candidates"})
    candidates = {c["ha_user_id"] for c in resp["result"]["candidates"]}
    assert users["alex"].id not in candidates
    assert users["sam"].id not in candidates


async def test_members_list_and_erase(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """members/list is allow-listed; erase removes a member."""
    ws = await hass_ws_client(access_token=tokens["admin"])
    for name in ("alex", "sam"):
        resp = await ws_call(
            ws,
            {
                "type": "homepot/members/set_active",
                "ha_user_id": users[name].id,
                "active": True,
            },
        )
        assert resp["success"] is True

    resp = await ws_call(ws, {"type": "homepot/members/list"})
    members = resp["result"]["members"]
    assert len(members) == 2
    for member in members:
        assert set(member) == MEMBER_VIEW_FIELDS

    alex_id = next(m["id"] for m in members if m["ha_user_id"] == users["alex"].id)
    resp = await ws_call(ws, {"type": "homepot/members/erase", "member_id": alex_id})
    assert resp["result"] == {"erased": True}

    resp = await ws_call(ws, {"type": "homepot/members/list"})
    assert [m["ha_user_id"] for m in resp["result"]["members"]] == [users["sam"].id]

    resp = await ws_call(ws, {"type": "homepot/members/erase", "member_id": "nope"})
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_found"


async def test_set_active_unknown_and_non_member(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Turning off an unknown user, or a user who was never a member,
    is not_found."""
    ws = await hass_ws_client(access_token=tokens["admin"])

    resp = await ws_call(
        ws,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": "ghost",
            "active": False,
        },
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_found"

    resp = await ws_call(
        ws,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["guest"].id,
            "active": False,
        },
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_found"


async def test_member_session_and_profile(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A member sees themselves and edits only their own record."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["alex"].id,
            "active": True,
        },
    )
    assert resp["success"] is True

    ws = await hass_ws_client(access_token=tokens["alex"])
    resp = await ws_call(ws, {"type": "homepot/session/get"})
    member = resp["result"]["member"]
    assert member["ha_user_id"] == users["alex"].id
    assert resp["result"]["is_admin"] is False

    resp = await ws_call(
        ws,
        {
            "type": "homepot/profile/update",
            "display_name": "Alexandra",
            "share_income_for_splits": True,
        },
    )
    assert resp["success"] is True
    assert resp["result"]["member"]["display_name"] == "Alexandra"
    assert resp["result"]["member"]["share_income_for_splits"] is True

    # The change persisted for everyone else to see.
    resp = await ws_call(ws_admin, {"type": "homepot/members/list"})
    stored = next(
        m for m in resp["result"]["members"] if m["ha_user_id"] == users["alex"].id
    )
    assert stored["display_name"] == "Alexandra"
    assert stored["share_income_for_splits"] is True


async def test_other_member_cannot_touch_your_record(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Two members: each edit leaves the other untouched (there is no
    member id in any message — identity comes from the connection)."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    for name in ("alex", "sam"):
        resp = await ws_call(
            ws_admin,
            {
                "type": "homepot/members/set_active",
                "ha_user_id": users[name].id,
                "active": True,
            },
        )
        assert resp["success"] is True

    ws_sam = await hass_ws_client(access_token=tokens["sam"])
    resp = await ws_call(
        ws_sam, {"type": "homepot/profile/update", "display_name": "Samuel"}
    )
    assert resp["success"] is True

    resp = await ws_call(ws_admin, {"type": "homepot/members/list"})
    by_user = {m["ha_user_id"]: m for m in resp["result"]["members"]}
    assert by_user[users["alex"].id]["display_name"] == "Alex"
    assert by_user[users["sam"].id]["display_name"] == "Samuel"


async def test_member_cannot_use_admin_commands(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Member management is for HA admins only."""
    ws = await hass_ws_client(access_token=tokens["alex"])
    for command in ("homepot/members/list", "homepot/members/candidates"):
        resp = await ws_call(ws, {"type": command})
        assert resp["success"] is False
        assert resp["error"]["code"] == "unauthorized"


async def test_roster_is_public_fields_for_members(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Every active member sees the roster; an admin who is not a
    member sees it too; a non-member does not. The roster carries only
    the public fields — never ha_user_id or personal settings."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    for name in ("alex", "sam"):
        resp = await ws_call(
            ws_admin,
            {
                "type": "homepot/members/set_active",
                "ha_user_id": users[name].id,
                "active": True,
            },
        )
        assert resp["success"] is True

    # An active member can read the roster.
    ws_alex = await hass_ws_client(access_token=tokens["alex"])
    resp = await ws_call(ws_alex, {"type": "homepot/members/roster"})
    assert resp["success"] is True
    members = resp["result"]["members"]
    assert {m["display_name"] for m in members} == {"Alex", "Sam"}
    for member in members:
        assert set(member) == {"id", "display_name", "colour", "active"}

    # The admin is not a member here, yet may still read the roster.
    resp = await ws_call(ws_admin, {"type": "homepot/members/roster"})
    assert resp["success"] is True

    # A turned-off member is no longer entitled to it.
    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": False,
        },
    )
    assert resp["success"] is True
    resp = await ws_call(ws_alex, {"type": "homepot/members/roster"})
    assert resp["success"] is True
    by_name = {m["display_name"]: m for m in resp["result"]["members"]}
    assert by_name["Sam"]["active"] is False  # still listed, flagged off

    # A non-member cannot.
    ws_guest = await hass_ws_client(access_token=tokens["guest"])
    resp = await ws_call(ws_guest, {"type": "homepot/members/roster"})
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_member"


async def test_turned_off_member(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Journey 8: turned off keeps the data, blocks writes, and the
    member still learns their status from session/get."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": True,
        },
    )
    assert resp["success"] is True

    ws_sam = await hass_ws_client(access_token=tokens["sam"])
    resp = await ws_call(
        ws_sam, {"type": "homepot/profile/update", "display_name": "Samuel"}
    )
    assert resp["success"] is True

    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": False,
        },
    )
    assert resp["result"]["member"]["active"] is False

    resp = await ws_call(ws_sam, {"type": "homepot/session/get"})
    assert resp["result"]["member"]["active"] is False

    resp = await ws_call(
        ws_sam, {"type": "homepot/profile/update", "display_name": "Nope"}
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "forbidden"

    # Re-enabling keeps the data.
    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": True,
        },
    )
    assert resp["result"]["member"]["display_name"] == "Samuel"


async def test_non_member(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A non-member cannot change anything; subscribe stays open because
    notifications carry no data."""
    ws = await hass_ws_client(access_token=tokens["guest"])

    resp = await ws_call(
        ws, {"type": "homepot/profile/update", "display_name": "Ghost"}
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_member"

    resp = await ws_call(ws, {"type": "homepot/subscribe"})
    assert resp["success"] is True


async def test_not_loaded_after_unload(
    hass: HomeAssistant,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Commands answer not_loaded once the entry is unloaded."""
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()

    ws = await hass_ws_client(access_token=tokens["guest"])
    resp = await ws_call(ws, {"type": "homepot/session/get"})
    assert resp["success"] is False
    assert resp["error"]["code"] == "not_loaded"


async def test_subscribe_receives_area_only(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Notifications carry only the changed area (plan §3)."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    ws_alex = await hass_ws_client(access_token=tokens["alex"])

    await ws_alex.send_json_auto_id({"type": "homepot/subscribe"})
    sub_resp = await ws_alex.receive_json()
    assert sub_resp["success"] is True

    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["guest"].id,
            "active": True,
        },
    )
    assert resp["success"] is True

    event = await ws_alex.receive_json()
    assert event["type"] == "event"
    assert event["id"] == sub_resp["id"]
    assert event["event"] == {"changed": "members"}


async def test_invalid_payloads_rejected(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Bad types are rejected by the schema; bad values by validation."""
    ws_admin = await hass_ws_client(access_token=tokens["admin"])
    resp = await ws_call(
        ws_admin,
        {"type": "homepot/members/set_active", "ha_user_id": 123, "active": True},
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "invalid_format"

    # Identity cannot be smuggled in: extra keys are rejected.
    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/session/get",
            "member_id": users["alex"].id,
        },
    )
    assert resp["success"] is False
    assert resp["error"]["code"] == "invalid_format"

    resp = await ws_call(
        ws_admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["alex"].id,
            "active": True,
        },
    )
    assert resp["success"] is True

    ws = await hass_ws_client(access_token=tokens["alex"])
    for updates in (
        {"colour": "not-a-colour"},
        {"remind_time": "25:00"},
        {"remind_days_before": 99},
        {"display_name": "   "},
    ):
        resp = await ws_call(ws, {"type": "homepot/profile/update", **updates})
        assert resp["success"] is False, updates
        assert resp["error"]["code"] == "invalid", updates
