"""Einmalige Uebernahme fuer Installationen bis Version 2.0.

Bis 2.0 folgte die Preisampel der Sensor-Auswahl aus Battery SmartFlow AI. Seit
2.1 waehlt man die Sensoren in der Preisampel selbst. Damit beim Update niemand
etwas tun muss, wird die bisherige Auswahl EINMAL aus BSFAIs gespeicherter
Konfiguration uebernommen. Danach liest die Preisampel dort nichts mehr; neue
Einrichtungen kommen hier nie vorbei.
"""

from __future__ import annotations

import hashlib
from collections.abc import Mapping
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .bsfai import native_devices
from .const import (
    CONF_ADDITIONAL_CHARGE,
    CONF_ADDITIONAL_DISCHARGE,
    CONF_BATTERY_POWER,
    CONF_CAPACITY_FALLBACK,
    CONF_EXPENSIVE_THRESHOLD,
    CONF_GRID_IMPORT,
    CONF_GRID_POWER,
    CONF_PACK_CAPACITY,
    CONF_PRICE_ENTITY,
    CONF_PV,
    CONF_SOC_ENTITY,
)


def _list(*values: Any) -> list[str]:
    """Erste nicht leere Angabe als Liste ohne Doppelte."""
    for value in values:
        if isinstance(value, str):
            value = [value]
        if isinstance(value, (list, tuple)):
            found = list(dict.fromkeys(v for v in value if isinstance(v, str) and v.strip()))
            if found:
                return found
    return []


def _scope(options: Mapping[str, Any], device: str | None) -> Mapping[str, Any]:
    """Energie-Bereich (BSFAI 6) der Gruppe, zu der das gesteuerte Geraet gehoert."""
    groups = (options.get("battery_groups") or {}).get("groups") or {}
    group = next((gid for gid, g in groups.items() if device and device in (g.get("members") or ())), None)
    scopes = (options.get("energy_scopes") or {}).get("scopes") or {}
    return next((s for s in scopes.values() if group and str(group) in (s.get("group_ids") or ())), {})


def capacity_override(options: Mapping[str, Any]) -> float | None:
    """In BSFAI von Hand eingetragene Akkugroesse; 0 heisst dort "keine"."""
    try:
        value = float(options.get("native_capacity_override_kwh") or 0)
    except (TypeError, ValueError):
        return None
    return value if 0 < value < float("inf") else None


def missing_from_2_1_0(hass: HomeAssistant, entry_id: str) -> dict[str, Any]:
    """Was die Uebernahme in 2.1.0 ausgelassen hat: die eingetragene Akkugroesse."""
    entry = hass.config_entries.async_get_entry(entry_id)
    value = capacity_override(entry.options or {}) if entry else None
    return {CONF_CAPACITY_FALLBACK: value} if value else {}


def settings_from_bsfai(hass: HomeAssistant, entry_id: str) -> dict[str, Any]:
    """BSFAIs bisherige Auswahl in den Schluesseln der Preisampel."""
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None:
        return {}
    data = dict(entry.data or {})
    options = dict(entry.options or {})
    both = {**data, **options}
    device = both.get("native_zendure_selected_device")
    scope = _scope(options, device)

    out: dict[str, Any] = {
        CONF_PRICE_ENTITY: both.get("price_export_entity"),
        CONF_ADDITIONAL_CHARGE: both.get("additional_battery_charge_entity"),
        CONF_ADDITIONAL_DISCHARGE: both.get("additional_battery_discharge_entity"),
        CONF_EXPENSIVE_THRESHOLD: options.get("price_threshold"),
    }

    # Netz in derselben Rangfolge wie BSFAI: Leistung mit Vorzeichen, sonst Bezug
    mode = scope.get("grid_mode") if scope else data.get("grid_mode")
    if mode not in ("none", "shelly_pro_3em", "shelly_pro_3em_modbus", "shelly_3em"):
        if scope:
            power = _list(scope.get("grid_power_entities"), scope.get("grid_phase_power_entities"))
            imports = _list(scope.get("grid_import_entities"))
        else:
            power = _list(data.get("grid_power_entity")) if mode in (None, "single") else []
            imports = _list(data.get("grid_import_entity")) if mode in (None, "split") else []
        out[CONF_GRID_POWER] = power
        out[CONF_GRID_IMPORT] = [] if power else imports

    scoped_pv = [e for source in scope.get("pv_sources") or () for e in source.get("power_entities") or ()]
    pv = _list(scoped_pv, data.get("pv_entity"))

    soc = data.get("soc_entity")
    battery_power = both.get("battery_ac_power_entity")

    # Direkte Anbindung: BSFAIs eigene Sensoren des gesteuerten Geraets gehen vor
    native_on = data.get("connection_type") == "native" or both.get("native_zendure_control_enabled")
    if native_on:
        devices = native_devices(er.async_get(hass), entry_id)
        public = f"ZD_DEVICE_{hashlib.sha256(f'bsfai:DEVICE:{device}'.encode()).hexdigest()[:12]}" if device else None
        native = devices.get(public) or (next(iter(devices.values())) if len(devices) == 1 else {})
        soc = native.get("soc_pct") or soc
        battery_power = native.get("power_w") or battery_power
        pv = pv or _list(native.get("pv_power_w"))
        out[CONF_CAPACITY_FALLBACK] = capacity_override(options)
    else:
        out[CONF_PACK_CAPACITY] = data.get("pack_capacity_kwh")

    out[CONF_SOC_ENTITY] = soc
    out[CONF_BATTERY_POWER] = battery_power
    out[CONF_PV] = pv or _list(data.get("native_pv_entity"))
    return {key: value for key, value in out.items() if value not in (None, "", [])}
