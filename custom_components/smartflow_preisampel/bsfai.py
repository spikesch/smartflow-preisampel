"""Zugriff auf eine laufende Battery-SmartFlow-AI-Instanz.

Einzige Stelle, die BSFAI-Interna anfasst. Preise, Regler, Durchschnitts-
Ladepreis und Einspeisepreis kommen direkt aus dem BSFAI-Coordinator - damit
rechnet die Ampel mit genau den Werten, mit denen BSFAI entscheidet, egal
welcher Stromanbieter dahinter steckt. Baut eine kuenftige BSFAI-Version etwas
um, meldet BsfaiIncompatible klar, WAS fehlt, statt still falsch zu rechnen.
"""

from __future__ import annotations

import importlib
import logging
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .const import (
    BSFAI_DOMAIN,
    DEFAULT_PEAK_FACTOR,
    DEFAULT_PROFIT_MARGIN_PCT,
    DEFAULT_VALLEY_FACTOR,
    MEASUREMENT_KEYS,
    NATIVE_SENSOR_KEYS,
    OPTIONAL_REGULATOR_KEYS,
    REGULATOR_KEYS,
    STATUS_SENSOR_KEYS,
)
from .ladder import Settings

_LOGGER = logging.getLogger(__name__)


class BsfaiNotRunning(Exception):
    """BSFAI ist nicht geladen (noch im Start, deaktiviert oder entfernt)."""


class BsfaiIncompatible(Exception):
    """Diese BSFAI-Version passt nicht zu dem, was die Ampel erwartet."""


@dataclass
class BsfaiReading:
    points: list[tuple[datetime, datetime, float]]
    settings: Settings
    currency: str
    version: str | None
    live: dict[str, float | None]
    entities: dict[str, str | None] = field(default_factory=dict)
    efficiency: float | None = None
    battery: dict[str, float | None] | None = None
    # Hinweise fuer Diagnose und Debug-Protokoll (z. B. warum Akkudaten fehlen)
    notes: list[str] = field(default_factory=list)


# Unter dieser Lademenge haengt das Verhaeltnis Entladen/Laden noch stark vom
# Ladestand beim Start ab - dann lieber gar keine Verlustkorrektur.
MIN_EFFICIENCY_KWH = 20.0

# Geraete-Kennung in den unique_ids der direkten Anbindung (BSFAI _public_id)
NATIVE_DEVICE_ID = re.compile(r"ZD_DEVICE_[0-9a-f]+")


# Akku-Regler fuer die Ersparnis-Schaetzung: Schluessel in der Leiter -> BSFAI-Setting-Key
BATTERY_SETTINGS = {
    "soc_min": "soc_min",
    "soc_max": "soc_max",
    "max_charge_w": "max_charge",
    "max_discharge_w": "max_discharge",
    "base_load_w": "forecast_base_load",
}


def _setting_value(hass: HomeAssistant, entry_id: str, coord: Any, key: str) -> float | None:
    """Wert eines BSFAI-Reglers, wie BSFAI ihn anzeigt.

    Zuerst die number-Entity: sie zeigt auch BSFAIs Standardwert, wenn der
    Nutzer den Regler nie verstellt hat. NICHT _get_setting(key, None) - fehlt
    der Schluessel in den Optionen, ruft BSFAI float(None) auf und wirft.
    """
    entity_id = er.async_get(hass).async_get_entity_id("number", BSFAI_DOMAIN, f"{entry_id}_{key}")
    state = hass.states.get(entity_id) if entity_id else None
    value = _float(state.state, None) if state else None
    if value is not None:
        return value
    runtime = getattr(coord, "runtime_settings", None) or {}
    value = _float(runtime.get(key), None)
    if value is not None:
        return value
    options = getattr(getattr(coord, "entry", None), "options", None) or {}
    return _float(options.get(key), None)


def _soc(hass: HomeAssistant, coord: Any, soc_entity: str | None) -> float | None:
    """Ladestand in %: aus dem Sensor, sonst der Wert, mit dem BSFAI zuletzt
    gerechnet hat (z. B. Sensor deaktiviert oder gerade nicht verfuegbar)."""
    state = hass.states.get(soc_entity) if soc_entity else None
    value = _float(state.state, None) if state else None
    if value is None:
        details = (getattr(coord, "data", None) or {}).get("details") or {}
        value = _float(details.get("soc"), None)
    return value


def _battery(hass: HomeAssistant, entry_id: str, coord: Any,
             soc_entity: str | None, notes: list[str]) -> dict[str, float | None] | None:
    """Akkugroesse, Grenzen und Leistungen fuer Ersparnis in Euro und Optimieren.

    Rein optional: was hier schiefgeht, darf die Integration nicht aufhalten -
    dann zeigt die Karte nur keinen Euro-Betrag und kann nicht optimieren.
    """
    try:
        capacity = float(coord._get_battery_capacity())
        if not capacity > 0.0:
            notes.append(f"Akkukapazitaet von BSFAI ist {capacity} - keine Akkudaten")
            return None
        result: dict[str, float | None] = {
            "capacity_kwh": capacity,
            "soc": _soc(hass, coord, soc_entity),
        }
        for name, key in BATTERY_SETTINGS.items():
            result[name] = _setting_value(hass, entry_id, coord, key)
        missing = [name for name, value in result.items() if value is None]
        if missing:
            notes.append(f"Akkudaten unvollstaendig, fehlt: {', '.join(missing)}")
        return result
    except Exception as err:  # noqa: BLE001
        notes.append(f"Akkudaten von BSFAI nicht lesbar: {type(err).__name__}: {err}")
        return None


def _efficiency(economics: Any, notes: list[str]) -> float | None:
    """Gemessener Wirkungsgrad seit Start: kWh aus dem Akku / kWh hinein.

    Aus BSFAIs Kostenbuch (EconomicsEngine._total, intern). Naeherung: was der
    Akku ins Netz statt ins Haus abgibt, zaehlt BSFAI dort nicht als Entladung.
    """
    totals = getattr(economics, "_total", None)
    try:
        charged = float(totals.grid_charge_kwh) + float(totals.pv_charge_kwh)
        discharged = float(totals.battery_discharge_kwh)
    except Exception as err:  # noqa: BLE001
        notes.append(f"Wirkungsgrad nicht lesbar: {type(err).__name__}: {err}")
        return None
    if charged < MIN_EFFICIENCY_KWH or discharged <= 0.0:
        notes.append(f"Wirkungsgrad: erst {charged:.1f} kWh geladen (ab {MIN_EFFICIENCY_KWH:.0f} kWh) - ohne Ladeverluste")
        return None
    ratio = discharged / charged
    if not 0.5 <= ratio <= 1.0:
        notes.append(f"Wirkungsgrad unplausibel ({ratio:.2f}) - ohne Ladeverluste")
        return None
    return ratio


def coordinator(hass: HomeAssistant, entry_id: str) -> Any:
    coord = hass.data.get(BSFAI_DOMAIN, {}).get(entry_id)
    if coord is None:
        raise BsfaiNotRunning(entry_id)
    return coord


def _float(value: Any, default: float | None) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _require(obj: Any, name: str) -> Any:
    if not hasattr(obj, name):
        raise BsfaiIncompatible(f"BSFAI-Coordinator hat kein '{name}'")
    return getattr(obj, name)


def _price_profile(currency: Any) -> Any:
    try:
        module = importlib.import_module(f"custom_components.{BSFAI_DOMAIN}.price_currency")
        return module.price_input_profile(currency)
    except Exception as err:  # noqa: BLE001
        raise BsfaiIncompatible(f"price_currency.price_input_profile: {err}") from err


def read(hass: HomeAssistant, entry_id: str, now: datetime) -> BsfaiReading:
    coord = coordinator(hass, entry_id)

    import_price = _require(coord, "_get_import_market_price")(now)
    forecast = getattr(import_price, "forecast", None)
    points = []
    for point in getattr(forecast, "points", None) or ():
        try:
            points.append((point.start, point.end, float(point.price)))
        except (AttributeError, TypeError, ValueError) as err:
            raise BsfaiIncompatible(f"Preispunkt unlesbar: {err}") from err

    runtime = _require(coord, "runtime_settings")
    get_setting = _require(coord, "_get_setting")
    currency = _require(coord, "price_currency")
    profile = _price_profile(currency)

    very_cheap = runtime.get("very_cheap_price")
    avg_charge = None
    economics = getattr(coord, "_economics_engine", None)
    if economics is not None:
        try:
            avg_charge = economics.total_snapshot().average_battery_charge_price
        except Exception:  # noqa: BLE001
            avg_charge = None
    data = getattr(coord, "data", None) or {}
    if avg_charge is None:
        avg_charge = data.get("avg_charge_price")

    feed_in = None
    try:
        export_price = coord._get_export_market_price(now)
        if getattr(export_price, "valid", False):
            feed_in = _float(export_price.current_price, None)
    except Exception:  # noqa: BLE001
        feed_in = None

    settings = Settings(
        valley_factor=_float(runtime.get("valley_factor"), DEFAULT_VALLEY_FACTOR),
        peak_factor=_float(runtime.get("peak_factor"), DEFAULT_PEAK_FACTOR),
        margin_pct=_float(get_setting("profit_margin_pct", DEFAULT_PROFIT_MARGIN_PCT),
                          DEFAULT_PROFIT_MARGIN_PCT),
        very_cheap=_float(very_cheap, 0.0) or 0.0,
        very_expensive=_very_expensive(get_setting, profile),
        expensive_threshold=_float(get_setting("price_threshold",
                                               profile.default_expensive_threshold), 0.0),
        avg_charge_price=_float(avg_charge, None),
        feed_in=feed_in,
    )

    live = {
        "valley": _float(data.get("current_valley_threshold"), None),
        "peak": _float(data.get("current_peak_threshold"), None),
        "effective": _float(data.get("effective_discharge_threshold"), None),
    }

    entities = entity_ids(hass, entry_id, coord)
    notes: list[str] = []
    missing = [key for key, entity_id in entities.items()
               if not entity_id and key not in OPTIONAL_REGULATOR_KEYS
               and key not in MEASUREMENT_KEYS]
    if missing:
        notes.append(f"BSFAI-Entities nicht gefunden: {', '.join(missing)}")
    return BsfaiReading(
        points=points,
        settings=settings,
        currency=getattr(currency, "code", str(currency)),
        version=_version(),
        live=live,
        entities=entities,
        efficiency=_efficiency(economics, notes),
        battery=_battery(hass, entry_id, coord, entities.get("soc"), notes),
        notes=notes,
    )


def _very_expensive(get_setting, profile) -> float:
    """Sehr-teuer-Schwelle, 0 = aus.

    BSFAI-Versionen ohne diese Einstellung (spikesch-Fork) haben auch keinen
    Profil-Default dafuer; ein dort noch gespeicherter Altwert zaehlt nicht.
    """
    default = getattr(profile, "default_very_expensive_threshold", None)
    if default is None:
        return 0.0
    return _float(get_setting("very_expensive_threshold", default), 0.0)


def _version() -> str | None:
    try:
        return importlib.import_module(f"custom_components.{BSFAI_DOMAIN}.const").INTEGRATION_VERSION
    except Exception:  # noqa: BLE001
        return None


def entity_ids(hass: HomeAssistant, entry_id: str, coord: Any) -> dict[str, Any]:
    """Regler und Statussensoren ueber ihre festen unique_ids finden - die
    entity_ids haengen von Sprache und Umbenennungen des Nutzers ab."""
    registry = er.async_get(hass)
    found: dict[str, Any] = {}
    for key in REGULATOR_KEYS:
        found[key] = registry.async_get_entity_id("number", BSFAI_DOMAIN, f"{entry_id}_{key}")
    for key in STATUS_SENSOR_KEYS:
        found[key] = registry.async_get_entity_id(
            "sensor", BSFAI_DOMAIN, f"{BSFAI_DOMAIN}_{entry_id}_{key}")
    selected = getattr(coord, "entities", None)
    native = native_entities(registry, entry_id, coord)
    found["soc"] = native.get("soc_pct") or _entity(selected, "soc")
    found.update(measurement_entities(selected, native))
    return found


def is_native(coord: Any) -> bool:
    """BSFAI 6 spricht direkt mit dem Zendure-Geraet (Cloud, lokales MQTT,
    ZenSDK) statt ueber HA-Sensoren - dieselbe Bedingung wie in BSFAI."""
    native = getattr(coord, "native_zendure", None)
    if native is None:
        return False
    data = getattr(getattr(coord, "entry", None), "data", None) or {}
    return bool(getattr(native, "control_enabled", False)) or data.get("connection_type") == "native"


def native_entities(registry: er.EntityRegistry, entry_id: str, coord: Any) -> dict[str, str]:
    """Sensoren, die BSFAI bei direkter Anbindung selbst anlegt, fuer das
    gesteuerte Geraet: Schluessel aus NATIVE_SENSOR_KEYS -> entity_id.

    In BSFAIs Einstellung gibt es dann keine Felder fuer Ladestand und
    Akkuleistung. Leer ohne direkte Anbindung, oder solange BSFAI das Geraet
    nach dem Start noch nicht gefunden hat.
    """
    if not is_native(coord):
        return {}
    prefix = f"{BSFAI_DOMAIN}_{entry_id}_native_main_"
    devices: dict[str, dict[str, str]] = {}
    for entry in er.async_entries_for_config_entry(registry, entry_id):
        if entry.domain != "sensor" or entry.disabled_by or not entry.unique_id.startswith(prefix):
            continue
        for key in NATIVE_SENSOR_KEYS:
            if entry.unique_id.endswith(f"_{key}"):
                # Die Geraete-Kennung hat eine feste Form (ZD_DEVICE_<hash>); so
                # zaehlt "..._charge_power_w" nicht als "power_w".
                device = entry.unique_id[len(prefix):-len(key) - 1]
                if NATIVE_DEVICE_ID.fullmatch(device):
                    devices.setdefault(device, {})[key] = entry.entity_id
    selected = _native_device_id(coord)
    if selected in devices:
        return devices[selected]
    # Kennung nicht ermittelbar: nur bei genau einem Geraet ist klar, welches
    if selected is None and len(devices) == 1:
        return next(iter(devices.values()))
    return {}


def _native_device_id(coord: Any) -> str | None:
    """Kennung des gesteuerten Geraets, wie BSFAI sie in die unique_ids schreibt."""
    device = getattr(coord.native_zendure, "selected_device_id", None)
    if not device:
        return None
    try:
        module = importlib.import_module(f"custom_components.{BSFAI_DOMAIN}.native_device_overview")
        return module._public_id("DEVICE", device)
    except Exception:  # noqa: BLE001
        return None


def _entity(selected: Any, name: str) -> str | None:
    """Eine in BSFAI eingetragene entity_id; leer oder fehlend -> None."""
    value = getattr(selected, name, None)
    return value if isinstance(value, str) and value.strip() else None


def _entity_list(selected: Any, *names: str) -> list[str]:
    """Erste nicht leere Quelle aus BSFAIs Auswahl als Liste: Energiebereiche
    (BSFAI 6) liefern Tupel, aeltere Versionen einzelne entity_ids."""
    for name in names:
        value = getattr(selected, name, None)
        if isinstance(value, str):
            value = (value,)
        if isinstance(value, (list, tuple)):
            found = list(dict.fromkeys(v for v in value if isinstance(v, str) and v.strip()))
            if found:
                return found
    return []


def measurement_entities(selected: Any, native: dict[str, str]) -> dict[str, Any]:
    """Messsensoren aus BSFAIs Einstellung (coordinator.entities), siehe
    MEASUREMENT_KEYS. Netz in derselben Reihenfolge wie BSFAIs _get_grid:
    Netzleistungen (Energiebereich, je Phase oder ein Sensor), sonst
    Bezugssensoren. Bei Shelly direkt oder ohne Netzmessung gibt es keinen.
    native: Sensoren der direkten Anbindung, siehe native_entities."""
    grid_mode = getattr(selected, "grid_mode", None)
    found: dict[str, Any] = {key: None for key in MEASUREMENT_KEYS}
    # power_w = Entladen minus Laden, also dasselbe Vorzeichen
    found["battery_power"] = native.get("power_w") or _entity(selected, "battery_ac_power")
    if grid_mode not in ("none", "shelly_pro_3em", "shelly_pro_3em_modbus", "shelly_3em"):
        power = _entity_list(selected, "grid_power_entities", "grid_phase_power_entities")
        if not power and grid_mode in (None, "single"):
            power = _entity_list(selected, "grid_power")
        imports = [] if power else _entity_list(selected, "grid_import_entities")
        if not power and not imports and grid_mode in (None, "split"):
            imports = _entity_list(selected, "grid_import")
        found["grid_power"] = power or None
        found["grid_import"] = imports or None
    found["pv"] = _entity_list(selected, "pv_entities", "pv") or None
    if not found["pv"]:
        native_pv = native.get("pv_power_w")
        found["pv"] = [native_pv] if native_pv else _entity_list(selected, "native_pv") or None
    found["additional_battery_charge"] = _entity(selected, "additional_battery_charge")
    found["additional_battery_discharge"] = _entity(selected, "additional_battery_discharge")
    return found
