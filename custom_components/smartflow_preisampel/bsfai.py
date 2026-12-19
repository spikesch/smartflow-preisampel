"""Werte von Battery SmartFlow AI aus ihren Entities lesen.

Gelesen wird nur, was BSFAI oeffentlich anbietet: die Zustaende ihrer Regler
(number) und Sensoren, gefunden ueber die Entity-Registry. Preisprognose,
Messsensoren und Akkugroesse waehlt der Nutzer in der Einrichtung der
Preisampel.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .const import (
    BATTERY_NUMBERS,
    BSFAI_DOMAIN,
    CONF_ADDITIONAL_CHARGE,
    CONF_ADDITIONAL_DISCHARGE,
    CONF_BATTERY_POWER,
    CONF_CAPACITY,
    CONF_CAPACITY_FALLBACK,
    CONF_EXPENSIVE_THRESHOLD,
    CONF_GRID_IMPORT,
    CONF_GRID_POWER,
    CONF_PACK_CAPACITY,
    CONF_PRICE_ENTITY,
    CONF_PV,
    CONF_SOC_ENTITY,
    DEFAULT_PEAK_FACTOR,
    DEFAULT_PROFIT_MARGIN_PCT,
    DEFAULT_VALLEY_FACTOR,
    HISTORY_SENSOR_KEYS,
    MEASUREMENT_KEYS,
    NATIVE_SENSOR_KEYS,
    OPTIONAL_REGULATOR_KEYS,
    REGULATOR_KEYS,
    STATUS_SENSOR_KEYS,
    VALUE_SENSOR_KEYS,
    default_expensive_threshold,
)
from .ladder import Settings
from .prices import forecast_points


class BsfaiNotRunning(Exception):
    """BSFAI oder ein benoetigter Sensor ist (noch) nicht verfuegbar."""


class BsfaiIncompatible(Exception):
    """Eine benoetigte Entity gibt es nicht oder sie ist deaktiviert."""


@dataclass
class BsfaiReading:
    points: list[tuple[datetime, datetime, float]]
    settings: Settings
    currency: str
    live: dict[str, float | None]
    entities: dict[str, Any] = field(default_factory=dict)
    efficiency: float | None = None
    battery: dict[str, float | None] | None = None
    # Hinweise fuer Diagnose und Debug-Protokoll (z. B. warum Akkudaten fehlen)
    notes: list[str] = field(default_factory=list)


# Unter dieser Lademenge haengt das Verhaeltnis Entladen/Laden noch stark vom
# Ladestand beim Start ab - dann lieber gar keine Verlustkorrektur.
MIN_EFFICIENCY_KWH = 20.0


def currency_code(hass: HomeAssistant) -> str:
    """Waehrung aus den HA-Einstellungen, wie BSFAI sie auch verwendet."""
    code = str(getattr(hass.config, "currency", "") or "").strip().upper()
    return code if len(code) == 3 and code.isascii() and code.isalpha() else "EUR"


def _float(value: Any, default: float | None = None) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _state_float(hass: HomeAssistant, entity_id: str | None) -> float | None:
    state = hass.states.get(entity_id) if entity_id else None
    return _float(state.state) if state else None


def regulator_entities(registry: er.EntityRegistry, entry_id: str) -> dict[str, str | None]:
    """BSFAIs Regler und Sensoren ueber ihre festen unique_ids finden - die
    entity_ids haengen von Sprache und Umbenennungen des Nutzers ab."""
    found: dict[str, str | None] = {}
    for key in (*REGULATOR_KEYS, *BATTERY_NUMBERS.values(), "battery_packs"):
        found[key] = registry.async_get_entity_id("number", BSFAI_DOMAIN, f"{entry_id}_{key}")
    for key in (*STATUS_SENSOR_KEYS, *VALUE_SENSOR_KEYS, *HISTORY_SENSOR_KEYS):
        found[key] = registry.async_get_entity_id("sensor", BSFAI_DOMAIN, f"{BSFAI_DOMAIN}_{entry_id}_{key}")
    return found


def native_devices(registry: er.EntityRegistry, entry_id: str) -> dict[str, dict[str, str]]:
    """Sensoren, die BSFAI bei direkter Anbindung je Geraet anlegt:
    Geraete-Kennung -> {Schluessel aus NATIVE_SENSOR_KEYS: entity_id}."""
    prefix = f"{BSFAI_DOMAIN}_{entry_id}_native_main_"
    devices: dict[str, dict[str, str]] = {}
    for entry in er.async_entries_for_config_entry(registry, entry_id):
        if entry.domain != "sensor" or entry.disabled_by or not entry.unique_id.startswith(prefix):
            continue
        rest = entry.unique_id[len(prefix):]
        for key in NATIVE_SENSOR_KEYS:
            # Die Kennung hat die feste Form ZD_DEVICE_<hash>; so zaehlt
            # "..._charge_power_w" nicht als "power_w".
            device = rest[: -len(key) - 1]
            if rest.endswith(f"_{key}") and device.startswith("ZD_DEVICE_") and device.count("_") == 2:
                devices.setdefault(device, {})[key] = entry.entity_id
    return devices


def _native(registry: er.EntityRegistry, entry_id: str, config: Mapping[str, Any]) -> dict[str, str]:
    """Das gemeinte Geraet: bei mehreren das, dessen Ladestand gewaehlt ist."""
    devices = native_devices(registry, entry_id)
    if len(devices) == 1:
        return next(iter(devices.values()))
    soc = config.get(CONF_SOC_ENTITY)
    return next((found for found in devices.values() if soc and found.get("soc_pct") == soc), {})


def _native_packs(hass: HomeAssistant, registry: er.EntityRegistry, entry_id: str,
                  native: Mapping[str, str]) -> list[str]:
    """Groessen-Sensoren der Akkupacks, die in HA am gewaehlten Geraet haengen."""
    main = next((entry for key in NATIVE_SENSOR_KEYS
                 if (entry := registry.async_get(native.get(key) or "")) and entry.device_id), None)
    if main is None:
        return []
    prefix = f"{BSFAI_DOMAIN}_{entry_id}_native_pack_"
    devices = dr.async_get(hass)
    found = []
    for entry in er.async_entries_for_config_entry(registry, entry_id):
        if (entry.domain != "sensor" or entry.disabled_by or not entry.device_id
                or not entry.unique_id.startswith(prefix) or not entry.unique_id.endswith("_capacity_kwh")):
            continue
        pack = devices.async_get(entry.device_id)
        if pack is not None and pack.via_device_id == main.device_id:
            found.append(entry.entity_id)
    return sorted(found)


def measurement_entities(config: Mapping[str, Any], native: Mapping[str, str]) -> dict[str, Any]:
    """Messsensoren fuer die Karte: die in der Einrichtung gewaehlten, sonst
    die von BSFAI bei direkter Anbindung angelegten."""
    found: dict[str, Any] = {key: None for key in MEASUREMENT_KEYS}
    found["battery_power"] = config.get(CONF_BATTERY_POWER) or native.get("power_w")
    found["grid_power"] = list(config.get(CONF_GRID_POWER) or []) or None
    found["grid_import"] = list(config.get(CONF_GRID_IMPORT) or []) or None
    native_pv = native.get("pv_power_w")
    found["pv"] = list(config.get(CONF_PV) or []) or ([native_pv] if native_pv else None)
    found["additional_battery_charge"] = config.get(CONF_ADDITIONAL_CHARGE)
    found["additional_battery_discharge"] = config.get(CONF_ADDITIONAL_DISCHARGE)
    return found


def entity_ids(hass: HomeAssistant, entry_id: str, config: Mapping[str, Any]) -> dict[str, Any]:
    """Alle entity_ids: BSFAIs Regler und Sensoren plus die gewaehlten Messsensoren."""
    registry = er.async_get(hass)
    native = _native(registry, entry_id, config)
    found: dict[str, Any] = dict(regulator_entities(registry, entry_id))
    found["price"] = config.get(CONF_PRICE_ENTITY)
    found["soc"] = config.get(CONF_SOC_ENTITY) or native.get("soc_pct")
    found["native_capacity"] = native.get("capacity_kwh")
    found["native_pack_count"] = native.get("pack_count")
    found["native_packs"] = _native_packs(hass, registry, entry_id, native)
    found.update(measurement_entities(config, native))
    return found


def watched_entities(entities: Mapping[str, Any]) -> list[str]:
    """Entities, deren Aenderung eine neue Berechnung ausloest."""
    keys = ("price", "soc", "native_capacity", "native_pack_count", "battery_packs",
            *REGULATOR_KEYS, *BATTERY_NUMBERS.values(), *VALUE_SENSOR_KEYS)
    return sorted({entities[key] for key in keys if entities.get(key)} | set(entities["native_packs"]))


def _require(hass: HomeAssistant, entities: Mapping[str, Any], key: str) -> float:
    entity_id = entities.get(key)
    if not entity_id:
        raise BsfaiIncompatible(f"BSFAI-Entity '{key}' nicht gefunden")
    registry_entry = er.async_get(hass).async_get(entity_id)
    if registry_entry and registry_entry.disabled_by:
        raise BsfaiIncompatible(f"{entity_id} ist deaktiviert - bitte aktivieren")
    value = _state_float(hass, entity_id)
    if value is None:
        raise BsfaiNotRunning(f"{entity_id} liefert noch keinen Wert")
    return value


def _packs_capacity(hass: HomeAssistant, entities: Mapping[str, Any]) -> float | None:
    """Summe der einzelnen Akkupacks. BSFAIs Sensor fuer das ganze Geraet steht
    auf "unbekannt", solange ein Pack keinen frischen Ladestand meldet; die
    Groesse der Packs bleibt dabei bekannt. Nur wenn kein Pack fehlt: lieber
    keine Groesse als eine zu kleine."""
    sizes = [_state_float(hass, entity_id) for entity_id in entities.get("native_packs") or ()]
    known = [size for size in sizes if size]
    count = _state_float(hass, entities.get("native_pack_count"))
    # Ein ausgebautes Pack bleibt ohne Wert in HA stehen - dann zaehlt BSFAIs Anzahl
    expected = int(count) if count else len(sizes)
    return round(sum(known), 3) if known and len(known) == expected else None


def _capacity(hass: HomeAssistant, config: Mapping[str, Any], entities: Mapping[str, Any]) -> float | None:
    """Akkugroesse: eigene Angabe, sonst Kapazitaet je Pack x BSFAIs Anzahl
    Packs, sonst BSFAIs Sensoren bei direkter Anbindung, zuletzt die in BSFAI
    von Hand eingetragene Groesse (BSFAI nutzt sie bei unbekanntem Packtyp)."""
    own = _float(config.get(CONF_CAPACITY))
    if own:
        return own
    per_pack = _float(config.get(CONF_PACK_CAPACITY))
    packs = _state_float(hass, entities.get("battery_packs"))
    if per_pack and packs:
        return per_pack * int(packs)
    return (_state_float(hass, entities.get("native_capacity"))
            or _packs_capacity(hass, entities)
            or _float(config.get(CONF_CAPACITY_FALLBACK)))


def _battery(hass: HomeAssistant, config: Mapping[str, Any], entities: Mapping[str, Any],
             notes: list[str]) -> dict[str, float | None] | None:
    """Akkugroesse, Grenzen und Leistungen fuer Ersparnis in Euro und Optimieren.
    Rein optional: fehlt etwas, zeigt die Karte nur keinen Betrag."""
    capacity = _capacity(hass, config, entities)
    if not capacity or capacity <= 0:
        notes.append("Akkugroesse unbekannt - in den Einstellungen der Preisampel angeben")
        return None
    result: dict[str, float | None] = {
        "capacity_kwh": capacity,
        "soc": _state_float(hass, entities.get("soc")),
    }
    for name, key in BATTERY_NUMBERS.items():
        result[name] = _state_float(hass, entities.get(key))
    missing = [name for name, value in result.items() if value is None]
    if missing:
        notes.append(f"Akkudaten unvollstaendig, fehlt: {', '.join(missing)}")
    return result


def _efficiency(hass: HomeAssistant, entities: Mapping[str, Any], notes: list[str]) -> float | None:
    """Gemessener Wirkungsgrad seit Start: kWh aus dem Akku / kWh hinein."""
    values = [_state_float(hass, entities.get(f"economics_total_{key}_kwh"))
              for key in ("grid_to_battery", "pv_to_battery", "battery_to_home", "battery_to_grid")]
    if any(value is None for value in values):
        notes.append("Wirkungsgrad: BSFAIs Energiezaehler nicht verfuegbar")
        return None
    charged, discharged = values[0] + values[1], values[2] + values[3]
    if charged < MIN_EFFICIENCY_KWH or discharged <= 0.0:
        notes.append(f"Wirkungsgrad: erst {charged:.1f} kWh geladen (ab {MIN_EFFICIENCY_KWH:.0f} kWh) - ohne Ladeverluste")
        return None
    ratio = discharged / charged
    if not 0.5 <= ratio <= 1.0:
        notes.append(f"Wirkungsgrad unplausibel ({ratio:.2f}) - ohne Ladeverluste")
        return None
    return ratio


def read(hass: HomeAssistant, entry_id: str, config: Mapping[str, Any], now: datetime) -> BsfaiReading:
    bsfai_entry = hass.config_entries.async_get_entry(entry_id)
    if bsfai_entry is None or bsfai_entry.state is not ConfigEntryState.LOADED:
        raise BsfaiNotRunning("Battery SmartFlow AI läuft nicht")

    entities = entity_ids(hass, entry_id, config)
    currency = currency_code(hass)
    notes: list[str] = []

    price_state = hass.states.get(entities["price"]) if entities["price"] else None
    if price_state is None or price_state.state == "unavailable":
        raise BsfaiNotRunning(f"Preissensor {entities['price']} ist nicht verfügbar")
    points = forecast_points(price_state.attributes, now, currency,
                             dt_util.get_default_time_zone(), dt_util.parse_datetime)

    # Die number-Entities zeigen Talpreis-Abschlag und Peakpreis-Aufschlag in %
    discount = _require(hass, entities, "valley_factor")
    markup = _require(hass, entities, "peak_factor")
    margin = _require(hass, entities, "profit_margin_pct")

    # Nicht jede BSFAI-Version hat alle Regler - fehlt einer, ist die Funktion aus
    optional = {key: _state_float(hass, entities.get(key))
                for key in ("very_cheap_price", *OPTIONAL_REGULATOR_KEYS)}

    avg_charge = _state_float(hass, entities.get("economics_average_battery_charge_price"))
    if avg_charge is None:
        avg_charge = _state_float(hass, entities.get("avg_charge_price"))

    expensive = _float(config.get(CONF_EXPENSIVE_THRESHOLD))
    settings = Settings(
        valley_factor=1.0 - discount / 100.0 if discount is not None else DEFAULT_VALLEY_FACTOR,
        peak_factor=1.0 + markup / 100.0 if markup is not None else DEFAULT_PEAK_FACTOR,
        margin_pct=margin if margin is not None else DEFAULT_PROFIT_MARGIN_PCT,
        very_cheap=optional["very_cheap_price"] or 0.0,
        very_expensive=optional.get("very_expensive_threshold") or 0.0,
        expensive_threshold=default_expensive_threshold(currency) if expensive is None else expensive,
        avg_charge_price=avg_charge,
        feed_in=_state_float(hass, entities.get("feed_in_tariff")),
    )

    live = {
        "valley": _state_float(hass, entities.get("current_valley_threshold")),
        "peak": _state_float(hass, entities.get("current_peak_threshold")),
        "effective": _state_float(hass, entities.get("effective_discharge_threshold")),
    }

    missing = [key for key in (*REGULATOR_KEYS, *STATUS_SENSOR_KEYS)
               if not entities.get(key) and key not in OPTIONAL_REGULATOR_KEYS]
    if missing:
        notes.append(f"BSFAI-Entities nicht gefunden: {', '.join(missing)}")

    return BsfaiReading(
        points=points,
        settings=settings,
        currency=currency,
        live=live,
        entities=entities,
        efficiency=_efficiency(hass, entities, notes),
        battery=_battery(hass, config, entities, notes),
        notes=notes,
    )
