"""Preisprognose von Zonneplan (Issue 6).

Die Daten in fixtures/zonneplan_issue6.json sind die Attribute des Sensors
"ZonneplanEnergie Current quarter hourly electricity tariff" aus dem Issue.
Braucht kein Home Assistant. Aufruf: python tests/test_prices.py
"""

import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1] / "custom_components" / "smartflow_preisampel"))

from prices import forecast_points  # noqa: E402

CET = timezone(timedelta(hours=1))
NOW = datetime(2026, 12, 18, 12, 0, tzinfo=CET)
ATTRS = json.loads((Path(__file__).parent / "fixtures" / "zonneplan_issue6.json").read_text(encoding="utf-8"))


def parse(text):
    """Wie dt_util.parse_datetime: None statt Fehler."""
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        return None


def points(attrs, currency="EUR", now=NOW):
    return forecast_points(attrs, now, currency, CET, parse)


def check(label, got, expected):
    ok = got == expected
    print(f"{'ok ' if ok else 'FEHLER'} {label}: {got!r}" + ("" if ok else f" (erwartet {expected!r})"))
    return ok


def main():
    results = []
    found = points(ATTRS)
    # 212 Viertelstunden vom 17.12. 19:00 bis 20.12. 00:00; ab heute (18.12.) zaehlen 192
    results.append(check("Viertelstunden ab heute", len(found), 192))
    results.append(check("erster Slot", found[0][0].isoformat(), "2026-12-18T00:00:00+01:00"))
    results.append(check("letzter Slot endet", found[-1][1].isoformat(), "2026-12-20T00:00:00+01:00"))
    results.append(check("alle 15 Minuten", {end - start for start, end, _ in found}, {timedelta(minutes=15)}))
    results.append(check("Preise plausibel (0,1 bis 0,6 EUR/kWh)", all(0.1 < p < 0.6 for *_, p in found), True))

    first = points(ATTRS, now=datetime(2026, 12, 17, 19, 5, tzinfo=CET))[0]
    # price_tax_included.amount 3892666 -> 0,3892666 EUR/kWh, wie BSFAI rechnet
    results.append(check("Preis aus price_tax_included", round(first[2], 7), 0.3892666))

    results.append(check("andere Waehrung als EUR", points(ATTRS, currency="CHF"), []))

    hourly = {"forecast": [
        {"start_date": "2026-12-18T10:00:00+01:00", "electricity_price": 2500000},
        {"start_date": "2026-12-18T11:00:00+01:00", "electricity_price": 2600000},
    ]}
    got = [(s.hour, e.hour, round(p, 4)) for s, e, p in points(hourly)]
    results.append(check("Stundenwerte mit electricity_price", got, [(10, 11, 0.25), (11, 12, 0.26)]))

    broken = {"forecast": [
        {"start_date": "kaputt", "price_tax_included": {"amount": 1}},
        {"start_date": "2026-12-18T10:00:00+01:00", "price_tax_included": {"amount": "x"}},
        {"start_date": "2026-12-18T10:15:00+01:00", "price_tax_included": {"amount": True}},
        {"start_date": "2026-12-18T10:30:00+01:00", "end_date": "2026-12-18T10:30:00+01:00",
         "price_tax_included": {"amount": 1}},
    ]}
    results.append(check("kaputte Eintraege werden uebersprungen", points(broken), []))

    # Andere Anbieter mit einem Attribut "forecast" bleiben unberuehrt
    other = {"forecast": [{"start_time": "2026-12-18T10:00:00+01:00", "price": 0.3}]}
    results.append(check("fremdes forecast-Attribut", points(other), []))

    print(f"{sum(results)} von {len(results)} ok")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
