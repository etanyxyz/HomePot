"""Shared fixtures and helpers for HomePot integration tests."""

from __future__ import annotations

import sys
import types
from collections.abc import AsyncGenerator
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from homeassistant.auth import models as auth_models
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import (
    CLIENT_ID,
    MockConfigEntry,
    ensure_auth_manager_loaded,
)
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from custom_components.homepot.const import DOMAIN

#: The clock every money test freezes at: 15 March 2027, midday UTC
#: (05:00 US/Pacific, the test instance's time zone — same calendar day).
FROZEN = datetime(2027, 3, 15, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def stub_hass_frontend(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Stub the frontend bundle for tests that never serve files.

    The frontend component imports ``hass_frontend`` at setup to locate
    its static files. The WebSocket API tests never serve files, so a
    stub keeps the test venv free of the frontend bundle.
    """
    module = types.ModuleType("hass_frontend")
    module.__dict__["where"] = lambda: tmp_path
    monkeypatch.setitem(sys.modules, "hass_frontend", module)


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Give every test its own writable configuration folder."""
    return hass_tmp_config_dir


@pytest.fixture
async def loaded_entry(hass: HomeAssistant) -> AsyncGenerator[MockConfigEntry]:
    """A loaded HomePot config entry with its store initialised."""
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    yield entry
    await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


async def create_test_user(hass: HomeAssistant, name: str) -> auth_models.User:
    """Create an active local user; the first one created becomes owner."""
    ensure_auth_manager_loaded(hass.auth)
    return await hass.auth.async_create_user(name)


async def ws_access_token(hass: HomeAssistant, user: auth_models.User) -> str:
    """Mint a WebSocket access token for a test user."""
    ensure_auth_manager_loaded(hass.auth)
    credential = auth_models.Credentials(
        id=f"homepot-test-{user.id}",
        auth_provider_type="homeassistant",
        auth_provider_id=None,
        data={"username": user.name or "test"},
        is_new=False,
    )
    user.credentials.append(credential)
    refresh_token = await hass.auth.async_create_refresh_token(
        user, CLIENT_ID, client_name="homepot-tests", credential=credential
    )
    return hass.auth.async_create_access_token(refresh_token)


# --- Shared household fixtures (plan phase 4+) ------------------------------


@dataclass
class Household:
    """Two enabled members plus the admin and a non-member, connected."""

    admin: MockHAClientWebSocket
    alex: MockHAClientWebSocket
    sam: MockHAClientWebSocket
    guest: MockHAClientWebSocket
    member_ids: dict[str, str]


async def ws_call(client: MockHAClientWebSocket, msg: dict[str, Any]) -> dict[str, Any]:
    """Send one command and receive its reply."""
    await client.send_json_auto_id(msg)
    resp: dict[str, Any] = await client.receive_json()
    return resp


def equal_split(participants: list[str]) -> dict[str, Any]:
    """An equal split over the given member ids."""
    return {"method": "equal", "participants": participants, "values": []}


@pytest.fixture
async def users(hass: HomeAssistant) -> dict[str, auth_models.User]:
    """Admin, two members-to-be and a non-member."""
    admin = await create_test_user(hass, "Admin")
    assert admin.is_owner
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
    freezer: Any,
) -> dict[str, str]:
    # Freeze before minting so the JWTs' issue/expiry sit at the frozen
    # clock; authenticating later at the same frozen time stays valid.
    freezer.move_to(FROZEN)
    return {name: await ws_access_token(hass, user) for name, user in users.items()}


@pytest.fixture
async def household(
    hass: HomeAssistant,
    loaded_entry: MockConfigEntry,
    users: dict[str, auth_models.User],
    tokens: dict[str, str],
    hass_ws_client: WebSocketGenerator,
) -> Household:
    """Connected clients: alex and sam active members, guest not."""
    # The clock is already frozen at FROZEN by the ``tokens`` fixture.
    admin = await hass_ws_client(access_token=tokens["admin"])
    for name in ("alex", "sam"):
        resp = await ws_call(
            admin,
            {
                "type": "homepot/members/set_active",
                "ha_user_id": users[name].id,
                "active": True,
            },
        )
        assert resp["success"], resp
    resp = await ws_call(admin, {"type": "homepot/members/list"})
    by_user = {m["ha_user_id"]: m["id"] for m in resp["result"]["members"]}
    return Household(
        admin=admin,
        alex=await hass_ws_client(access_token=tokens["alex"]),
        sam=await hass_ws_client(access_token=tokens["sam"]),
        guest=await hass_ws_client(access_token=tokens["guest"]),
        member_ids={name: by_user[users[name].id] for name in ("alex", "sam")},
    )
