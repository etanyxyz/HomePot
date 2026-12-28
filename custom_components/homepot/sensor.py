"""The sensor platform (plan §6): household finance figures as entities.

The platform is forwarded once at entry setup and stays loaded; a
manager adds and removes the entities at runtime as ``publish_sensors``
and the joint-goal set change, so the toggle never needs a platform
reload (which would duplicate the change listener). Every entity reads
its figure live from the store, so a change event only has to trigger a
state rewrite.

Only household-level figures are published — bills, the next due date
and **joint** goals. Personal goals, incomes and left-over figures are
never turned into entities (plan §1 rule 5, §6).
"""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry
from homeassistant.helpers.entity_platform import (
    AddConfigEntryEntitiesCallback,
    async_get_current_platform,
)
from homeassistant.util import dt as dt_util

from .api.session import EVENT_CHANGED
from .const import DOMAIN
from .services import sensors as sensor_service
from .store import GoalRecord, HomePotRuntime


def _today(hass: HomeAssistant) -> date:
    """The instance's local date (the store's dates are local)."""
    return dt_util.now(dt_util.get_time_zone(hass.config.time_zone)).date()


class HomePotSensorBase(SensorEntity):
    """A sensor whose value is read live from the store on every write."""

    _attr_should_poll = False

    def __init__(self, runtime: HomePotRuntime) -> None:
        """Initialise with the live runtime (its ``data`` is the source)."""
        self._runtime = runtime


class MonthlyBillsTotalSensor(HomePotSensorBase):
    """The household's monthly bill figure (pence): summed monthly averages."""

    _attr_name = "Monthly bills total"
    _attr_unique_id = "monthly_bills_total"
    _attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def native_value(self) -> int:
        """Summed monthly averages of the active recurring bills."""
        return sensor_service.monthly_bills_total(self._runtime.data, _today(self.hass))


class YearlyBillsTotalSensor(HomePotSensorBase):
    """The household's yearly bill figure (pence): summed exact annuals."""

    _attr_name = "Yearly bills total"
    _attr_unique_id = "yearly_bills_total"
    _attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def native_value(self) -> int:
        """Summed exact annual amounts of the active recurring bills."""
        return sensor_service.yearly_bills_total(self._runtime.data, _today(self.hass))


class UnpaidThisMonthSensor(HomePotSensorBase):
    """What is still unpaid this month (pence), skipped entries excluded."""

    _attr_name = "Unpaid this month"
    _attr_unique_id = "unpaid_this_month"
    _attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def native_value(self) -> int:
        """The current month's owed-minus-paid total."""
        return sensor_service.unpaid_this_month(self._runtime.data, _today(self.hass))


class NextBillDueSensor(HomePotSensorBase):
    """The soonest upcoming unpaid due date, with the bill name as an attribute."""

    _attr_name = "Next bill due"
    _attr_unique_id = "next_bill_due"

    @property
    def native_value(self) -> str | None:
        """The ISO due date, or ``None`` when nothing is upcoming."""
        result = sensor_service.next_bill_due(self._runtime.data, _today(self.hass))
        return None if result is None else result[0]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """The name of the bill that is due next (plan §6)."""
        result = sensor_service.next_bill_due(self._runtime.data, _today(self.hass))
        return {} if result is None else {"bill": result[1]}


class GoalProgressSensor(HomePotSensorBase):
    """One joint goal's progress: saved pence, with target and percent."""

    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, runtime: HomePotRuntime, goal: GoalRecord) -> None:
        """Bind to one joint goal record."""
        super().__init__(runtime)
        self._goal_id = goal["id"]
        self._goal_name = goal["name"]
        self._attr_name = goal["name"]
        self._attr_unique_id = f"goal_{goal['id']}"

    def apply_goal(self, goal: GoalRecord) -> None:
        """Track a rename so the entity's friendly name stays current."""
        self._goal_name = goal["name"]
        self._attr_name = goal["name"]

    @property
    def native_value(self) -> int:
        """The amount saved so far (pence)."""
        return sensor_service.goal_progress(self._runtime.data, self._goal_id)["saved"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Target and percent saved."""
        progress = sensor_service.goal_progress(self._runtime.data, self._goal_id)
        return {"target": progress["target"], "percent": progress["percent"]}


class _SensorManager:
    """Keeps the entity set in step with the store; one listener drives it."""

    def __init__(
        self, hass: HomeAssistant, runtime: HomePotRuntime, entry: ConfigEntry
    ) -> None:
        """Capture the platform and start with an empty entity set."""
        self._hass = hass
        self._runtime = runtime
        self._entry = entry
        self._platform = async_get_current_platform()
        self._fixed: dict[str, HomePotSensorBase] = {}
        self._goals: dict[str, GoalProgressSensor] = {}

    @callback
    def on_event(self, _event: Event) -> None:
        """React to any store change by re-syncing the entity set."""
        self._hass.async_create_task(self.sync())

    async def _remove(self, entity: HomePotSensorBase) -> None:
        """Fully remove an entity: registry entry, platform slot and state.

        ``platform.async_remove_entity`` alone only marks the state
        unavailable+restored (the registry entry survives), so the
        registry entry and the state are cleared explicitly — the switch
        turning off must leave no trace (plan §6).
        """
        entity_id = entity.entity_id
        if entity_id is None:
            return
        entity_registry.async_get(self._hass).async_remove(entity_id)
        await self._platform.async_remove_entity(entity_id)
        self._hass.states.async_remove(entity_id)

    async def sync(self) -> None:
        """Add, remove and refresh entities to match the store."""
        data = self._runtime.data
        publish: bool = data["settings"]["publish_sensors"]

        # --- goal sensors: one per active joint goal -----------------------
        wanted_goals: set[str] = set()
        if publish:
            wanted_goals = {
                goal["id"]
                for goal in data["goals"].values()
                if goal["type"] == "joint" and not goal["archived"]
            }
        to_add: list[HomePotSensorBase] = []
        for goal_id in list(self._goals):
            if goal_id not in wanted_goals:
                await self._remove(self._goals.pop(goal_id))
        for goal_id in wanted_goals - set(self._goals):
            goal = data["goals"][goal_id]
            sensor = GoalProgressSensor(self._runtime, goal)
            self._goals[goal_id] = sensor
            to_add.append(sensor)
        # A renamed joint goal keeps its entity; refresh the displayed name.
        for goal_id, existing in self._goals.items():
            current = data["goals"].get(goal_id)
            if current is not None:
                existing.apply_goal(current)

        # --- the four fixed household sensors ------------------------------
        if publish and not self._fixed:
            self._fixed = {
                "monthly": MonthlyBillsTotalSensor(self._runtime),
                "yearly": YearlyBillsTotalSensor(self._runtime),
                "unpaid": UnpaidThisMonthSensor(self._runtime),
                "next_bill": NextBillDueSensor(self._runtime),
            }
            to_add.extend(self._fixed.values())
        elif not publish and self._fixed:
            for stale in self._fixed.values():
                await self._remove(stale)
            self._fixed = {}

        if to_add:
            await self._platform.async_add_entities(to_add)

        # --- refresh every current entity from the live store --------------
        for entity in (*self._fixed.values(), *self._goals.values()):
            entity.async_schedule_update_ha_state(True)

    def async_register_listener(self) -> None:
        """Listen for store changes; cleaned up when the entry unloads."""
        self._entry.async_on_unload(
            self._hass.bus.async_listen(EVENT_CHANGED, self.on_event)
        )


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    _async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the manager, which owns the entity set from here on."""
    runtime: HomePotRuntime | None = hass.data.get(DOMAIN)
    if runtime is None:
        return
    manager = _SensorManager(hass, runtime, entry)
    manager.async_register_listener()
    await manager.sync()
