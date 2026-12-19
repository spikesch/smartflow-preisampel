"""Konstanten der SmartFlow Preisampel."""

DOMAIN = "smartflow_preisampel"
BSFAI_DOMAIN = "battery_smartflow_ai"

CONF_BSFAI_ENTRY = "bsfai_entry_id"
CONF_PRICE_ENTITY = "price_entity"
CONF_SOC_ENTITY = "soc_entity"
CONF_BATTERY_POWER = "battery_power"
CONF_GRID_POWER = "grid_power"
CONF_GRID_IMPORT = "grid_import"
CONF_PV = "pv"
CONF_ADDITIONAL_CHARGE = "additional_battery_charge"
CONF_ADDITIONAL_DISCHARGE = "additional_battery_discharge"
CONF_CAPACITY = "capacity_kwh"
CONF_EXPENSIVE_THRESHOLD = "expensive_threshold"
# Nur von der Uebernahme aus 2.0 gesetzt: Groesse je Akkupack, mal BSFAIs Anzahl
CONF_PACK_CAPACITY = "pack_capacity_kwh"
# Ebenso: in BSFAI von Hand eingetragene Groesse, falls die Sensoren keine liefern
CONF_CAPACITY_FALLBACK = "capacity_fallback_kwh"

# Felder des Einrichtungsformulars
SOURCE_KEYS = (
    CONF_PRICE_ENTITY, CONF_SOC_ENTITY, CONF_BATTERY_POWER, CONF_GRID_POWER, CONF_GRID_IMPORT,
    CONF_PV, CONF_ADDITIONAL_CHARGE, CONF_ADDITIONAL_DISCHARGE, CONF_CAPACITY, CONF_EXPENSIVE_THRESHOLD,
)

CARD_FILENAME = "smartflow-preisampel-card.js"
STATIC_URL = f"/{DOMAIN}"

# Reihenfolge = Rangfolge der Einstufung im Chart (sehr billig ... sehr teuer).
CLASSES = ("b", "l", "m", "h", "p", "x")

# BSFAI-Regler, die die Karte simuliert und uebernehmen kann.
# Schluessel = BSFAI-Setting-Key (unique_id-Suffix der number-Entity).
REGULATOR_KEYS = (
    "valley_factor",
    "peak_factor",
    "profit_margin_pct",
    "very_cheap_price",
    "very_expensive_threshold",
)

# Regler, die nicht jede BSFAI-Version hat. Fehlen sie, gilt die Funktion als
# aus (spikesch-Fork: "Sehr teuer" ist dort komplett entfernt).
OPTIONAL_REGULATOR_KEYS = ("very_expensive_threshold",)

# BSFAI-Sensoren, deren Historie der Verlaufsbalken braucht.
STATUS_SENSOR_KEYS = ("ai_status", "decision_reason")

# BSFAI-Sensoren, die nur die Karte beim Zurueckblaettern braucht (Verlauf des
# Bezugspreises). Loesen keine Neuberechnung aus; aeltere BSFAI-Versionen
# haben sie evtl. nicht - dann bleibt das Zurueckblaettern ohne Preise.
HISTORY_SENSOR_KEYS = ("price_now",)

# BSFAI-Sensoren mit Zahlenwerten (unique_id-Suffix)
VALUE_SENSOR_KEYS = (
    "current_valley_threshold",
    "current_peak_threshold",
    "effective_discharge_threshold",
    "economics_average_battery_charge_price",
    "avg_charge_price",
    "feed_in_tariff",
    "economics_total_grid_to_battery_kwh",
    "economics_total_pv_to_battery_kwh",
    "economics_total_battery_to_home_kwh",
    "economics_total_battery_to_grid_kwh",
)

# BSFAI-number-Entities fuer die Ersparnis-Schaetzung: Schluessel in der Leiter -> unique_id-Suffix
BATTERY_NUMBERS = {
    "soc_min": "soc_min",
    "soc_max": "soc_max",
    "max_charge_w": "max_charge",
    "max_discharge_w": "max_discharge",
    "base_load_w": "forecast_base_load",
}

# Messsensoren aus der Einrichtung. Die Ampel reicht die entity_ids nur an die
# Karte weiter (Akku-, Netz- und PV-Anzeige). Alle optional.
#   battery_power   Akku-AC-Leistung in W, + = Entladen, - = Laden (wie BSFAI)
#   grid_power      Liste von Netzleistungen in W, + = Bezug, - = Einspeisung;
#                   die Summe ist die Netzleistung
#   grid_import     Liste von Bezugsleistungen in W, Summe = Bezug
#   pv              Liste von PV-Leistungen in W, Summe = PV
#   additional_battery_charge / _discharge   Lade-/Entladeleistung eines zweiten Akkus in W
MEASUREMENT_KEYS = (
    "battery_power",
    "grid_power",
    "grid_import",
    "pv",
    "additional_battery_charge",
    "additional_battery_discharge",
)

# Sensoren, die BSFAI 6 bei direkter Anbindung des Zendure-Geraets selbst anlegt
# (unique_id-Suffix): Ladestand, Akkuleistung (+ = Entladen), PV am Geraet,
# Groesse, Anzahl Packs.
NATIVE_SENSOR_KEYS = ("soc_pct", "power_w", "pv_power_w", "capacity_kwh", "pack_count")

# BSFAI-Defaults (const.py 5.1.2) als letzte Rueckfallebene.
DEFAULT_VALLEY_FACTOR = 0.85
DEFAULT_PEAK_FACTOR = 1.35
DEFAULT_PROFIT_MARGIN_PCT = 27.0


def default_expensive_threshold(currency: str) -> float:
    """BSFAIs Teuer-Schwelle, wenn nichts eingestellt ist - je nach Groessenordnung
    der Waehrung. BSFAI bietet dafuer keine Entity an."""
    if currency in ("EUR", "CHF", "GBP", "USD", "CAD", "AUD", "NZD"):
        return 0.35
    if currency in ("DKK", "SEK", "NOK"):
        return 3.5
    if currency in ("CZK", "PLN"):
        return 17.5
    return 700.0
