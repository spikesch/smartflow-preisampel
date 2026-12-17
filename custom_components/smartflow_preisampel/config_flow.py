"""Einrichtung: BSFAI-Instanz, Preisprognose und Messsensoren waehlen."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntryState, ConfigFlow, ConfigFlowResult
from homeassistant.helpers import selector
from homeassistant.util import dt as dt_util

from .bsfai import currency_code
from .const import (
    BSFAI_DOMAIN,
    CONF_ADDITIONAL_CHARGE,
    CONF_ADDITIONAL_DISCHARGE,
    CONF_BATTERY_POWER,
    CONF_BSFAI_ENTRY,
    CONF_CAPACITY,
    CONF_EXPENSIVE_THRESHOLD,
    CONF_GRID_IMPORT,
    CONF_GRID_POWER,
    CONF_PRICE_ENTITY,
    CONF_PV,
    CONF_SOC_ENTITY,
    DOMAIN,
    SOURCE_KEYS,
    default_expensive_threshold,
)
from .prices import forecast_points


def _sensor(multiple: bool = False) -> selector.EntitySelector:
    return selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", multiple=multiple))


def _number(minimum: float, maximum: float, unit: str) -> selector.NumberSelector:
    return selector.NumberSelector(selector.NumberSelectorConfig(
        min=minimum, max=maximum, step="any", mode=selector.NumberSelectorMode.BOX,
        unit_of_measurement=unit))


class PreisampelConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 2
    MINOR_VERSION = 2

    def __init__(self) -> None:
        self._bsfai_entry_id: str | None = None
        self._title = ""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entries = self.hass.config_entries.async_entries(BSFAI_DOMAIN)
        if not entries:
            return self.async_abort(reason="bsfai_missing")
        running = {e.entry_id: e.title for e in entries if e.state is ConfigEntryState.LOADED}
        if not running:
            return self.async_abort(reason="bsfai_not_running")

        if user_input is not None:
            entry_id = user_input[CONF_BSFAI_ENTRY]
            await self.async_set_unique_id(entry_id)
            self._abort_if_unique_id_configured()
            self._bsfai_entry_id = entry_id
            self._title = f"Preisampel {running[entry_id]}"
            return await self.async_step_sources()

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({
                vol.Required(CONF_BSFAI_ENTRY, default=next(iter(running))): vol.In(running),
            }),
        )

    async def async_step_sources(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors = self._check(user_input)
        if user_input is not None and not errors:
            return self.async_create_entry(
                title=self._title, data={CONF_BSFAI_ENTRY: self._bsfai_entry_id, **user_input})
        return self._form("sources", user_input or {}, errors)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry = self.hass.config_entries.async_get_entry(self.context["entry_id"])
        errors = self._check(user_input)
        if user_input is not None and not errors:
            # Geleerte Felder sollen auch wirklich leer sein
            data = {key: value for key, value in entry.data.items() if key not in SOURCE_KEYS}
            return self.async_update_reload_and_abort(
                entry, data={**data, **user_input}, reason="reconfigure_successful")
        return self._form("reconfigure", user_input or dict(entry.data), errors)

    def _form(self, step: str, values: dict[str, Any], errors: dict[str, str]) -> ConfigFlowResult:
        currency = currency_code(self.hass)
        schema = vol.Schema({
            vol.Required(CONF_PRICE_ENTITY): _sensor(),
            vol.Optional(CONF_SOC_ENTITY): _sensor(),
            vol.Optional(CONF_BATTERY_POWER): _sensor(),
            vol.Optional(CONF_GRID_POWER): _sensor(multiple=True),
            vol.Optional(CONF_GRID_IMPORT): _sensor(multiple=True),
            vol.Optional(CONF_PV): _sensor(multiple=True),
            vol.Optional(CONF_ADDITIONAL_CHARGE): _sensor(),
            vol.Optional(CONF_ADDITIONAL_DISCHARGE): _sensor(),
            vol.Optional(CONF_CAPACITY): _number(0, 1000, "kWh"),
            vol.Optional(CONF_EXPENSIVE_THRESHOLD): _number(-1000, 10000, f"{currency}/kWh"),
        })
        suggested = {CONF_EXPENSIVE_THRESHOLD: default_expensive_threshold(currency), **values}
        return self.async_show_form(
            step_id=step, errors=errors,
            data_schema=self.add_suggested_values_to_schema(schema, suggested))

    def _check(self, user_input: dict[str, Any] | None) -> dict[str, str]:
        """Der Preissensor muss eine lesbare Prognose liefern."""
        if user_input is None:
            return {}
        state = self.hass.states.get(user_input[CONF_PRICE_ENTITY])
        points = state and forecast_points(
            state.attributes, dt_util.now(), currency_code(self.hass),
            dt_util.get_default_time_zone(), dt_util.parse_datetime)
        return {} if points else {CONF_PRICE_ENTITY: "no_forecast"}
