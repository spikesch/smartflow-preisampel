"""Konstanten der SmartFlow Preisampel."""

DOMAIN = "smartflow_preisampel"
BSFAI_DOMAIN = "battery_smartflow_ai"

CONF_BSFAI_ENTRY = "bsfai_entry_id"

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

# Messsensoren, die der Nutzer in BSFAI eingetragen hat. Die Ampel liest sie nur
# aus BSFAIs Einstellung und reicht die entity_ids an die Karte weiter (Akku-,
# Netz- und PV-Anzeige) - sie fragt nichts davon selbst ab. Alle optional:
# leer, wenn BSFAI den Wert anders bekommt (z. B. Shelly direkt oder nativ).
#   battery_power   Akku-AC-Leistung in W, + = Entladen, - = Laden (wie BSFAI)
#   grid_power      Liste von Netzleistungen in W, + = Bezug, - = Einspeisung;
#                   die Summe ist die Netzleistung (wie BSFAI rechnet)
#   grid_import     Liste von Bezugsleistungen in W (BSFAI "split"), Summe = Bezug
#   pv              Liste von PV-Leistungen in W, Summe = PV
#   additional_battery_charge / _discharge   die beiden Sperr-Sensoren von BSFAI
#                   ("Entladen/Laden sperren, wenn aktiv"), Leistung in W
MEASUREMENT_KEYS = (
    "battery_power",
    "grid_power",
    "grid_import",
    "pv",
    "additional_battery_charge",
    "additional_battery_discharge",
)

# Sensoren, die BSFAI 6 bei direkter Anbindung des Zendure-Geraets selbst anlegt
# (unique_id-Suffix): Ladestand, Akkuleistung (+ = Entladen), PV am Geraet.
NATIVE_SENSOR_KEYS = ("soc_pct", "power_w", "pv_power_w")

# BSFAI-Defaults (const.py 5.1.2) als letzte Rueckfallebene.
DEFAULT_VALLEY_FACTOR = 0.85
DEFAULT_PEAK_FACTOR = 1.35
DEFAULT_PROFIT_MARGIN_PCT = 27.0
