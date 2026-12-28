"""Erzeugt demo.json: erfundene Beispieldaten für den Prüfstand und die README-Bilder.

Nichts davon stammt aus einem echten Haus. Preise, Haus, PV und zwei Akkus
werden je 5 Minuten durchgerechnet, die Preisstufen mit derselben ladder()
wie in der Integration. Aufruf: python tests/harness/make_demo.py
"""
import json
import math
import os
import random
import sys
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "custom_components", "smartflow_preisampel"))
import ladder as L  # noqa: E402

random.seed(7)
TZ = timezone(timedelta(hours=1))  # Winterzeit Europe/Berlin
DAY0 = datetime(2026, 12, 9, 0, 0, tzinfo=TZ)
NOW = datetime(2026, 12, 9, 17, 35, tzinfo=TZ)

# Preise in EUR/kWh je Stunde (Endkundenpreis mit dynamischem Tarif), zwei Tage
day1 = [0.29, 0.28, 0.27, 0.27, 0.28, 0.30, 0.34, 0.40, 0.42, 0.39, 0.34, 0.31,
        0.30, 0.31, 0.33, 0.36, 0.40, 0.44, 0.46, 0.43, 0.38, 0.34, 0.31, 0.29]
day2 = [0.27, 0.25, 0.22, 0.20, 0.20, 0.23, 0.30, 0.37, 0.41, 0.38, 0.33, 0.30,
        0.29, 0.30, 0.32, 0.35, 0.39, 0.43, 0.45, 0.42, 0.37, 0.33, 0.30, 0.28]
points = []
for h, price in enumerate(day1 + day2):
    for q in range(4):
        start = DAY0 + timedelta(hours=h, minutes=15 * q)
        points.append((start, start + timedelta(minutes=15), round(price + random.uniform(-0.012, 0.012), 4)))

S = L.Settings(valley_factor=0.88, peak_factor=1.35, margin_pct=20.0, very_cheap=0.1, very_expensive=0.0,
               expensive_threshold=0.35, avg_charge_price=0.27, feed_in=0.08)
slots = L.fill_gaps(L.split_slots(points, fill=False))
lad = L.ladder(slots, S, NOW.astimezone(timezone.utc))
lad.update({
    "currency": "EUR", "valley_factor": S.valley_factor, "peak_factor": S.peak_factor, "margin_pct": S.margin_pct,
    "very_cheap": S.very_cheap, "very_expensive": S.very_expensive, "expensive_threshold": S.expensive_threshold,
    "avg_charge_price": S.avg_charge_price, "feed_in": S.feed_in, "efficiency": 0.86,
    "battery": {"capacity_kwh": 5.76, "soc": None, "soc_min": 10.0, "soc_max": 95.0,
                "max_charge_w": 1200.0, "max_discharge_w": 800.0, "base_load_w": 450.0},
})
cls = lad["cls"]

ID = {
    "soc": "sensor.zendure_ladestand", "bat": "sensor.zendure_akkuleistung", "grid": "sensor.netz_leistung",
    "pv": "sensor.pv_leistung", "a2c": "sensor.akku_2_ladeleistung", "a2d": "sensor.akku_2_entladeleistung",
    "a2soc": "sensor.akku_2_ladestand",
    "ai": "sensor.battery_smartflow_ai_ki_status", "why": "sensor.battery_smartflow_ai_entscheidungsgrund",
}


def local_h(t):
    lt = t.astimezone(TZ)
    return lt.hour + lt.minute / 60


def pv_w(t):
    h = local_h(t)
    if not 8.3 < h < 15.9:
        return 0.0
    return 2600 * math.sin(math.pi * (h - 8.3) / 7.6) ** 1.6 * random.uniform(0.9, 1.0)


def house_w(t):
    h = local_h(t)
    w = 330 + random.uniform(-40, 60)
    if 6.5 < h < 8: w += 700
    if 11.5 < h < 13: w += 1400
    if 9 < h < 10.5: w += 1800  # Waschmaschine
    if 17.5 < h < 21: w += 650
    return w


def cls_at(t):
    i = int((t - DAY0).total_seconds() // 900)
    return cls[i] if 0 <= i < len(cls) else "m"


soc_z, soc_2 = 24.0, 38.0
CAP_Z, CAP_2 = 5.76, 10.0
rows = {k: [] for k in ("bat", "grid", "pv", "a2c", "a2d")}
hist = {ID["soc"]: [], ID["a2soc"]: [], ID["ai"]: [], ID["why"]: []}
t = DAY0
last_ai = None
while t <= NOW:
    pv, house, c = pv_w(t), house_w(t), cls_at(t)
    surplus = max(0.0, pv - house)
    chz = dz = ch2 = d2 = 0.0
    ai, why = "standby", "state_idle"
    if surplus > 50:
        chz = min(1200.0, surplus * 0.6) if soc_z < 95 else 0.0
        ch2 = min(2500.0, (surplus - chz) * 0.8) if soc_2 < 95 else 0.0
        if chz: ai, why = "charge_surplus", "pv_surplus_charge"
    elif c in "bl" and soc_z < 70 and local_h(t) < 6:
        chz, ai, why = 900.0, "price_charge", "valley_opportunity_charge"
    elif c in "hpx":
        need = house - pv
        if soc_z > 12 and need > 0:
            dz, ai, why = min(800.0, need * 0.55), "expensive_discharge", "price_based_discharge"
            need -= dz
        if soc_2 > 20 and need > 50 and local_h(t) > 17:
            d2 = need * 0.5
    if 2.0 < local_h(t) < 4.0 and soc_2 < 60:
        ch2 = 900.0  # Akku 2 lädt nachts nach eigenem Zeitplan
    grid = house + chz + ch2 - dz - d2 - pv
    soc_z = min(100.0, max(0.0, soc_z + (chz * 0.93 - dz / 0.93) / 12 / 1000 / CAP_Z * 100))
    soc_2 = min(100.0, max(0.0, soc_2 + (ch2 * 0.95 - d2 / 0.95) / 12 / 1000 / CAP_2 * 100))
    ms = int(t.timestamp() * 1000)
    for k, v in (("bat", dz - chz), ("grid", grid), ("pv", pv), ("a2c", ch2), ("a2d", d2)):
        rows[k].append({"start": ms, "end": ms + 300000, "mean": round(v, 1)})
    lu = t.timestamp()
    hist[ID["soc"]].append({"s": f"{soc_z:.1f}", "lu": lu})
    hist[ID["a2soc"]].append({"s": f"{soc_2:.1f}", "lu": lu})
    if ai != last_ai:
        hist[ID["ai"]].append({"s": ai, "lu": lu})
        hist[ID["why"]].append({"s": why, "lu": lu})
        last_ai = ai
    t += timedelta(minutes=5)

# Vortage fürs Zurückblättern: Bezugspreis und BSFAI-Schwellen je Viertelstunde, wie sie
# im Verlauf von HA stehen. Eigener Zufall, damit der heutige Tag (README-Bilder) gleich bleibt.
# 8.12. ganzer Tag, 7.12. erst ab 06:00 (wie am Tag der Installation), davor nichts.
rnd = random.Random(11)
PAST = {"price": [], "valley": [], "peak": [], "effective": [], "avg": []}
past_days = [(DAY0 - timedelta(days=2), [p + 0.02 for p in day2], 24), (DAY0 - timedelta(days=1), [p - 0.01 for p in day1], 0)]
for d0, hours, skip in past_days:
    pts = []
    for h, price in enumerate(hours + day1):  # Vorschau: der Tag selbst und der nächste
        for q in range(4):
            st0 = d0 + timedelta(hours=h, minutes=15 * q)
            pts.append((st0, st0 + timedelta(minutes=15), round(price + rnd.uniform(-0.015, 0.015), 4)))
    sl = L.fill_gaps(L.split_slots(pts, fill=False))
    for i in range(skip, 96):
        # BSFAI rechnet zu jeder Viertelstunde mit den Preisen ab jetzt
        lad_i = L.ladder(sl[i:], S, sl[i][0])
        lu = sl[i][0].timestamp() + 3
        PAST["price"].append({"s": str(sl[i][1]), "lu": lu})
        for k in ("valley", "peak", "effective"):
            PAST[k].append({"s": str(lad_i[k][0]), "lu": lu})
        if i % 4 == 0:  # Ø Ladepreis steigt über die Tage langsam auf den heutigen Wert
            PAST["avg"].append({"s": str(round(0.25 + 0.02 * len(PAST["avg"]) / 42, 4)), "lu": lu})
    # Haus, PV, Akku und BSFAI an diesem Tag (einfaches Muster)
    socp = 40.0
    t5 = d0 + timedelta(hours=skip / 4)
    while t5 < d0 + timedelta(days=1):
        pv, house = pv_w(t5), house_w(t5)
        lh = local_h(t5)
        chz = 900.0 if lh < 5 and socp < 80 else 0.0
        dz = min(700.0, house * 0.6) if 17 <= lh < 21 and socp > 15 else 0.0
        socp = min(100.0, max(0.0, socp + (chz * 0.93 - dz / 0.93) / 12 / 1000 / CAP_Z * 100))
        ms = int(t5.timestamp() * 1000)
        for kk, v in (("bat", dz - chz), ("grid", house + chz - dz - pv), ("pv", pv), ("a2c", 0.0), ("a2d", 0.0)):
            rows[kk].append({"start": ms, "end": ms + 300000, "mean": round(v, 1)})
        lu = t5.timestamp()
        hist[ID["soc"]].append({"s": f"{socp:.1f}", "lu": lu})
        ai, why = ("price_charge", "valley_opportunity_charge") if chz else ("expensive_discharge", "price_based_discharge") if dz else ("standby", "state_idle")
        if not hist[ID["ai"]] or hist[ID["ai"]][-1]["s"] != ai or hist[ID["ai"]][-1]["lu"] > lu:
            hist[ID["ai"]].append({"s": ai, "lu": lu})
            hist[ID["why"]].append({"s": why, "lu": lu})
        t5 += timedelta(minutes=5)
for k in (*rows, ):
    rows[k].sort(key=lambda r: r["start"])
for k in (ID["soc"], ID["ai"], ID["why"]):
    hist[k].sort(key=lambda e: e["lu"])
PID = {"price": "sensor.battery_smartflow_ai_aktuell_bezugspreis", "valley": "sensor.battery_smartflow_ai_aktuelle_valley_schwelle",
       "peak": "sensor.battery_smartflow_ai_aktuelle_peak_schwelle", "effective": "sensor.battery_smartflow_ai_effektive_entladeschwelle",
       "avg": "sensor.battery_smartflow_ai_o_akku_ladepreis"}
# Bezugspreis von heute bis jetzt: daraus rechnet die Karte, was der Strom im Akku gekostet hat
for i, price in enumerate(lad["p"]):
    lu = (DAY0 + timedelta(minutes=15 * i)).timestamp() + 3
    if lu <= NOW.timestamp():
        PAST["price"].append({"s": str(price), "lu": lu})
for k, id_ in PID.items():
    hist[id_] = PAST[k]

w = lambda name, unit="W", dc="power": {"unit_of_measurement": unit, "device_class": dc, "friendly_name": name}
last = lambda k: str(rows[k][-1]["mean"])
lad["battery"]["soc"] = round(soc_z, 1)
ents = {
    "valley_factor": "number.battery_smartflow_ai_talpreis_abschlag",
    "peak_factor": "number.battery_smartflow_ai_peakpreis_aufschlag",
    "profit_margin_pct": "number.battery_smartflow_ai_gewinnmarge",
    "very_cheap_price": "number.battery_smartflow_ai_sehr_billig_schwelle",
    "very_expensive_threshold": None,
    "ai_status": ID["ai"], "decision_reason": ID["why"], "soc": ID["soc"],
    "battery_power": ID["bat"], "grid_power": [ID["grid"]], "grid_import": None, "pv": [ID["pv"]],
    "additional_battery_charge": ID["a2c"], "additional_battery_discharge": ID["a2d"],
    "price_now": PID["price"], "current_valley_threshold": PID["valley"],
    "current_peak_threshold": PID["peak"], "effective_discharge_threshold": PID["effective"],
    "economics_average_battery_charge_price": PID["avg"],
}
entity = "sensor.preisampel_battery_smartflow_ai_preisstufe"
num = lambda v, mn, mx, st, unit, name: {"state": str(v), "attributes": {"min": mn, "max": mx, "step": st, "mode": "box", "unit_of_measurement": unit, "friendly_name": name}}
states = {
    entity: {"state": cls[lad["now_index"]], "attributes": {
        "options": list("blmhpx"), "ladder": lad, "entities": ents, "bsfai_version": "5.2.6",
        "selftest": {"status": "ok"}, "device_class": "enum", "icon": "mdi:traffic-light",
        "friendly_name": "Preisampel Battery SmartFlow AI Preisstufe"}},
    ents["valley_factor"]: num(12.0, 0, 50, 1, "%", "Talpreis-Abschlag"),
    ents["peak_factor"]: num(35.0, 0, 150, 1, "%", "Peakpreis-Aufschlag"),
    ents["profit_margin_pct"]: num(20.0, 0, 1000, 1, "%", "Gewinnmarge"),
    ents["very_cheap_price"]: num(0.1, -2.0, 5.0, 0.01, "€/kWh", "Sehr-billig-Schwelle"),
    ID["ai"]: {"state": hist[ID["ai"]][-1]["s"], "attributes": {"device_class": "enum", "friendly_name": "KI-Status"}},
    ID["why"]: {"state": hist[ID["why"]][-1]["s"], "attributes": {"device_class": "enum", "friendly_name": "Entscheidungsgrund"}},
    ID["soc"]: {"state": f"{soc_z:.1f}", "attributes": w("Zendure Ladestand", "%", "battery")},
    ID["a2soc"]: {"state": f"{soc_2:.1f}", "attributes": w("Akku 2 Ladestand", "%", "battery")},
    ID["bat"]: {"state": last("bat"), "attributes": w("Zendure Akkuleistung")},
    ID["grid"]: {"state": last("grid"), "attributes": w("Netzleistung")},
    ID["pv"]: {"state": last("pv"), "attributes": w("PV-Leistung")},
    ID["a2c"]: {"state": last("a2c"), "attributes": w("Akku 2 Ladeleistung")},
    ID["a2d"]: {"state": last("a2d"), "attributes": w("Akku 2 Entladeleistung")},
    **{id_: {"state": PAST[k][-1]["s"], "attributes": w(k, "€/kWh", "monetary")} for k, id_ in PID.items()},
}
for k, v in states.items():
    v["entity_id"] = k
out = {
    "now": NOW.astimezone(timezone.utc).isoformat(), "entity": entity,
    "config": {"time_zone": "Europe/Berlin", "currency": "EUR"},
    "states": states, "wattrio": None, "history": hist, "stats_hour": {},
    "stats_5minute": {ID[k]: v for k, v in rows.items()},
}
with open(os.path.join(HERE, "demo.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False)
print("demo.json:", lad["n"], "Slots, jetzt", cls[lad["now_index"]], f"Zendure {soc_z:.0f} %, Akku 2 {soc_2:.0f} %")
