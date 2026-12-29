"""The sensor platform (plan phase 8): entities appear, track the store
and disappear with the ``publish_sensors`` switch — and never from
private data.

The clock is frozen at 2027-03-15 like the rest of the money tests.
"""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry

from .conftest import Household, equal_split, ws_call


async def call(client: Any, message: dict[str, Any]) -> dict[str, Any]:
    resp = await ws_call(client, message)
    assert resp["success"], resp
    result: dict[str, Any] = resp["result"]
    return result


def find_entity(hass: HomeAssistant, unique_id: str) -> str | None:
    """The entity_id of a HomePot sensor by its unique_id, if any."""
    registry = entity_registry.async_get(hass)
    for entry in registry.entities.values():
        if entry.domain == "sensor" and entry.unique_id == unique_id:
            return entry.entity_id
    return None


async def publish(household: Household, on: bool) -> None:
    await call(
        household.admin,
        {"type": "homepot/settings/update", "publish_sensors": on},
    )


async def test_no_sensors_before_the_switch(
    hass: HomeAssistant, household: Household
) -> None:
    """publish_sensors defaults to off: the platform is loaded but empty."""
    await hass.async_block_till_done()
    assert find_entity(hass, "monthly_bills_total") is None
    assert find_entity(hass, "next_bill_due") is None


async def test_switch_on_creates_the_fixed_sensors(
    hass: HomeAssistant, household: Household
) -> None:
    await publish(household, True)
    await hass.async_block_till_done()
    for unique_id in (
        "monthly_bills_total",
        "yearly_bills_total",
        "next_bill_due",
    ):
        assert find_entity(hass, unique_id) is not None, unique_id
    # Payment state is not tracked, so there is no "unpaid" sensor.
    assert find_entity(hass, "unpaid_this_month") is None


async def test_switch_off_removes_the_entities(
    hass: HomeAssistant, household: Household
) -> None:
    await publish(household, True)
    await hass.async_block_till_done()
    entity_id = find_entity(hass, "monthly_bills_total")
    assert entity_id is not None
    await publish(household, False)
    await hass.async_block_till_done()
    assert find_entity(hass, "monthly_bills_total") is None
    assert hass.states.get(entity_id) is None


async def test_erase_all_tears_down_the_entities(
    hass: HomeAssistant, household: Household
) -> None:
    """The erase event carries the ``all`` area, so sensors go too."""
    await publish(household, True)
    goal = await call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "Holiday",
            "target": 100000,
            "target_date": "2027-12-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    await hass.async_block_till_done()
    fixed = [find_entity(hass, uid) for uid in ("monthly_bills_total", "next_bill_due")]
    goal_sensor = find_entity(hass, f"goal_{goal['goal']['id']}")
    assert all(entity is not None for entity in fixed)
    assert goal_sensor is not None
    await call(household.admin, {"type": "homepot/settings/erase_all"})
    await hass.async_block_till_done()
    for unique_id in ("monthly_bills_total", "yearly_bills_total", "next_bill_due"):
        assert find_entity(hass, unique_id) is None, unique_id
    assert find_entity(hass, f"goal_{goal['goal']['id']}") is None
    for entity_id in (*fixed, goal_sensor):
        assert hass.states.get(entity_id or "") is None


async def test_monthly_total_reflects_a_bill(
    hass: HomeAssistant, household: Household
) -> None:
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
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    entity_id = find_entity(hass, "monthly_bills_total")
    assert entity_id is not None
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "10000"  # £100.00 monthly


async def test_next_due_tracks_entries(
    hass: HomeAssistant, household: Household
) -> None:
    # Anchored on the 20th so the only March entry (due 2027-03-20) is
    # still upcoming at the frozen today (2027-03-15).
    await call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 10000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-20",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    next_due = hass.states.get(find_entity(hass, "next_bill_due") or "")
    assert next_due is not None and next_due.state == "2027-03-20"
    assert next_due.attributes.get("bill") == "Rent"


async def test_joint_goal_gets_a_sensor_personal_does_not(
    hass: HomeAssistant, household: Household
) -> None:
    joint = await call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "Holiday",
            "target": 100000,
            "target_date": "2027-12-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    personal = await call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "Secret fund",
            "target": 50000,
            "target_date": "2027-12-01",
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    joint_id = joint["goal"]["id"]
    personal_id = personal["goal"]["id"]
    assert find_entity(hass, f"goal_{joint_id}") is not None
    # A personal goal is private (plan §1 rule 1): no entity may exist.
    assert find_entity(hass, f"goal_{personal_id}") is None


async def test_goal_sensor_progress_updates(
    hass: HomeAssistant, household: Household
) -> None:
    joint = await call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "Holiday",
            "target": 100000,
            "target_date": "2027-12-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    entity_id = find_entity(hass, f"goal_{joint['goal']['id']}")
    assert entity_id is not None
    await call(
        household.sam,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": joint["goal"]["id"],
            "amount": 40000,
        },
    )
    await hass.async_block_till_done()
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "40000"
    assert state.attributes.get("percent") == 40


async def test_sensors_hold_no_private_data(
    hass: HomeAssistant, household: Household
) -> None:
    """A member's income never reaches an entity (plan §1 rule 5)."""
    await call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 300000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    # Every published sensor is a household figure; none carries the
    # member's income amount or name.
    for unique_id in (
        "monthly_bills_total",
        "yearly_bills_total",
        "next_bill_due",
    ):
        entity_id = find_entity(hass, unique_id)
        assert entity_id is not None, unique_id
        state = hass.states.get(entity_id)
        assert state is not None
        assert state.state != "300000", entity_id
        assert "Salary" not in str(state.attributes), entity_id


async def test_personal_bills_stay_out_of_household_sensors(
    hass: HomeAssistant, household: Household
) -> None:
    """Personal bills are private to their owner (feedback round 3): no
    sensor total or next-due entity may include them."""
    await call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 10000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-20",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    await call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Phone",
            "category": "utility",
            "amount": 3000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-18",
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    await publish(household, True)
    await hass.async_block_till_done()
    monthly = hass.states.get(find_entity(hass, "monthly_bills_total") or "")
    assert monthly is not None and monthly.state == "10000"
    next_due = hass.states.get(find_entity(hass, "next_bill_due") or "")
    assert next_due is not None and next_due.state == "2027-03-20"
    assert next_due.attributes.get("bill") == "Rent"
