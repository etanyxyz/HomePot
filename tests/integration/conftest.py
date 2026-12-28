"""Shared fixtures and helpers for HomePot integration tests."""

from __future__ import annotations

import sys
import types
from collections.abc import AsyncGenerator
from pathlib import Path

import pytest
from homeassistant.auth import models as auth_models
from homeassistant.core import HomeAssistant
from pytest_homeassistant.common import (
    CLIENT_ID,
    MockConfigEntry,
    ensure_auth_manager_loaded,
)

from custom_components.homepot.const import DOMAIN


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
