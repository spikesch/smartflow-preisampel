"""Preisprognose aus den Attributen eines Sensors lesen.

Reine Rechenlogik ohne Home-Assistant-Abhaengigkeit. Versteht die gaengigen
Formen der Strompreis-Integrationen (Tibber-Export, Nord Pool, EPEX Spot,
Octopus, aWATTar, Zonneplan ...) so, wie Battery SmartFlow AI sie auch liest:
alle Intervalle ab Beginn des heutigen Tages, Preise je kWh.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Mapping
from datetime import datetime, timedelta, tzinfo

CONTAINER_KEYS = ("rates", "data", "unit_rate_forecast", "timeslots",
                  "today", "tomorrow", "raw_today", "raw_tomorrow")
START_KEYS = ("start_time", "starts_at", "start", "time")
END_KEYS = ("end_time", "ends_at", "end")
PRICE_KEYS = ("price_per_kwh", "value_inc_vat", "total", "value", "unit_rate", "price")
CENT_UNITS = ("ct/kwh", "cent/kwh", "c/kwh")
# Zonneplan: Liste "forecast" mit start_date/end_date, Bruttopreis als
# Ganzzahl in 1/10.000.000 Euro (price_tax_included.amount, bei den
# Stundenwerten electricity_price) - wie BSFAIs ZonneplanForecastAdapter
ZONNEPLAN_DIVISOR = 10_000_000.0
SHORTEST = timedelta(minutes=15)
LONGEST = timedelta(hours=2)


def _first(item: Mapping, keys: tuple[str, ...]):
    for key in keys:
        if item.get(key) is not None:
            return item[key]
    return None


def _items(attributes: Mapping) -> list[Mapping]:
    """Alle Preiseintraege, auch aus verschachtelten today/tomorrow-Behaeltern."""
    found: list[Mapping] = []
    visited: set[int] = set()

    def visit(value) -> None:
        if isinstance(value, (list, tuple)):
            found.extend(entry for entry in value if isinstance(entry, Mapping))
        elif isinstance(value, Mapping) and id(value) not in visited:
            visited.add(id(value))
            for key in CONTAINER_KEYS:
                if key in value:
                    visit(value[key])

    for key in CONTAINER_KEYS:
        if key in attributes:
            visit(attributes[key])
    return found


def _zonneplan(attributes: Mapping) -> list[tuple]:
    """Zonneplan-Eintraege als (Beginn, Ende, Preis in EUR/kWh) - roh, ungeprueft."""
    items = attributes.get("forecast")
    if not isinstance(items, (list, tuple)):
        return []
    found = []
    for item in items:
        if not isinstance(item, Mapping) or "start_date" not in item:
            continue
        price = item.get("price_tax_included")
        amount = price.get("amount") if isinstance(price, Mapping) else item.get("electricity_price")
        if amount is None or isinstance(amount, bool):
            continue
        try:
            value = float(amount) / ZONNEPLAN_DIVISOR
        except (TypeError, ValueError, OverflowError):
            continue
        found.append((item.get("start_date"), item.get("end_date"), value))
    return found


def per_kwh(value, unit, currency, active_currency: str) -> float | None:
    """Preis in Hauptwaehrung je kWh; None bei fremder Waehrung oder Unsinn.
    Es wird nie mit Wechselkursen gerechnet."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(number):
        return None
    if currency is not None and str(currency).strip().upper() != active_currency:
        return None
    text = str(unit or "").replace(" ", "").lower()
    if not text:
        return number
    if text in CENT_UNITS:
        return number / 100.0
    code, _, energy = text.partition("/")
    if code == "€":
        code = "eur"
    if code.upper() != active_currency or energy not in ("kwh", "mwh"):
        return None
    return number / 1000.0 if energy == "mwh" else number


def forecast_points(
    attributes: Mapping,
    now: datetime,
    currency: str,
    timezone: tzinfo,
    parse: Callable[[str], datetime | None],
) -> list[tuple[datetime, datetime, float]]:
    """(Beginn, Ende, Preis je kWh) ab Beginn des heutigen Tages, zeitlich sortiert."""

    def when(value) -> datetime | None:
        parsed = parse(str(value))
        if parsed is None:
            return None
        return parsed.replace(tzinfo=timezone) if parsed.tzinfo is None else parsed.astimezone(timezone)

    day_start = datetime.combine(now.astimezone(timezone).date(), datetime.min.time(), tzinfo=timezone)

    def relevant(start: datetime, end: datetime) -> bool:
        return end > start and end > day_start

    source_unit = _first(attributes, ("unit_of_measurement", "unit"))
    source_currency = attributes.get("currency")
    pending: list[tuple] = []  # (start, end | None, price, unit, currency)

    # Zonneplan gibt es nur in Euro; per_kwh verwirft es bei anderer Waehrung
    for raw_start, raw_end, price in _zonneplan(attributes):
        start = when(raw_start) if raw_start else None
        end = when(raw_end) if raw_end else None
        if start is None or (raw_end and (end is None or end <= start)):
            continue
        pending.append((start, end, price, "EUR/kWh", None))

    for item in _items(attributes):
        if "validFrom" in item and "validTo" in item:
            # Tarif-Struktur mit Bruttopreisen in Cent
            info = item.get("unitRateInformation") or {}
            rates = info.get("rates") if isinstance(info, Mapping) else None
            first = rates[0] if isinstance(rates, (list, tuple)) and rates else None
            cents = first.get("latestGrossUnitRateCentsPerKwh") if isinstance(first, Mapping) else None
            start, end = when(item.get("validFrom")), when(item.get("validTo"))
            if start and end and cents is not None and relevant(start, end):
                pending.append((start, end, cents, "ct/kWh", item.get("currency", source_currency)))
            continue

        raw_start, raw_end = _first(item, START_KEYS), _first(item, END_KEYS)
        price = _first(item, PRICE_KEYS)
        if not raw_start or price is None:
            continue
        start = when(raw_start)
        end = when(raw_end) if raw_end else None
        if start is None or (raw_end and (end is None or end <= start)):
            continue
        pending.append((start, end, price,
                        _first(item, ("unit_of_measurement", "unit")) or source_unit,
                        item.get("currency", source_currency)))

    pending.sort(key=lambda point: point[0])

    # Fehlende Enden: naechster Beginn, sonst die zuletzt beobachtete Laenge
    known = [end - start for start, end, *_ in pending if end and SHORTEST <= end - start <= LONGEST]
    adjacent = [b[0] - a[0] for a, b in zip(pending, pending[1:]) if SHORTEST <= b[0] - a[0] <= LONGEST]
    fallback = known[-1] if known else adjacent[-1] if adjacent else SHORTEST

    points: list[tuple[datetime, datetime, float]] = []
    seen: set[tuple[datetime, datetime]] = set()
    for index, (start, end, price, unit, item_currency) in enumerate(pending):
        if end is None:
            following = next((p[0] for p in pending[index + 1:] if p[0] > start), None)
            end = following if following and following - start <= LONGEST else start + fallback
        if not relevant(start, end) or (start, end) in seen:
            continue
        value = per_kwh(price, unit, item_currency, currency)
        if value is None:
            continue
        seen.add((start, end))
        points.append((start, end, value))
    return points
