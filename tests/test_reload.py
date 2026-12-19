"""BSFAI laedt sich nach jeder Regler-Aenderung neu (Issue 7).

Die Ampel soll dabei die letzten Werte stehen lassen, statt "Battery SmartFlow
AI laeuft nicht" zu melden - aber nur kurz und nur, wenn es schon Werte gibt.
Aufruf: python tests/test_reload.py
"""

import asyncio
import sys
import tempfile
from datetime import timedelta
from pathlib import Path
from types import MappingProxyType, SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parents[1]))

from homeassistant.config_entries import ConfigEntries, ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.update_coordinator import UpdateFailed
from homeassistant.util import dt as dt_util

from custom_components.smartflow_preisampel import bsfai, coordinator as coord

BSFAI = "battery_smartflow_ai"
LAST = {"ladder": {"cls": ["m"], "now_index": 0}, "entities": {}, "bsfai_entry_id": "x"}


def entry(domain, data):
    return ConfigEntry(
        domain=domain, title=domain, data=data, options={}, version=2, minor_version=2,
        source="user", unique_id=None, discovery_keys=MappingProxyType({}), subentries_data=None)


async def check(label, got, expected):
    ok = got == expected
    print(f"{'ok ' if ok else 'FEHLER'} {label}: {got!r}" + ("" if ok else f" (erwartet {expected!r})"))
    return ok


async def outcome(c, now):
    try:
        return "Werte" if c._update(now) is c.data else "neu"
    except UpdateFailed as err:
        return f"Fehler: {err}"


async def main():
    results = []
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        hass = HomeAssistant(folder)
        hass.config_entries = ConfigEntries(hass, {})
        hass.config_entries._initialized.set()
        dr.async_setup(hass)
        await dr.async_load(hass, load_empty=True)
        await er.async_load(hass, load_empty=True)

        source = entry(BSFAI, {})
        hass.config_entries._entries[source.entry_id] = source
        own = entry("smartflow_preisampel", {"bsfai_entry_id": source.entry_id, "price_entity": "sensor.preis"})
        hass.config_entries._entries[own.entry_id] = own
        c = coord.PreisampelCoordinator(hass, own)
        t0 = dt_util.now()

        for state in (ConfigEntryState.UNLOAD_IN_PROGRESS, ConfigEntryState.NOT_LOADED,
                      ConfigEntryState.SETUP_IN_PROGRESS):
            source._async_set_state(hass, state, None)
            try:
                bsfai.read(hass, source.entry_id, own.data, t0)
                got = "gelesen"
            except bsfai.BsfaiNotRunning:
                got = "laeuft nicht"
            results.append(await check(f"BSFAI {state.value}: read meldet", got, "laeuft nicht"))

        # Noch keine Werte (z. B. Einrichtung): weiter ein Fehler wie bisher
        results.append(await check("ohne letzte Werte", await outcome(c, t0),
                                   "Fehler: Battery SmartFlow AI läuft nicht"))

        # Mit letzten Werten: BSFAI laedt neu -> Werte bleiben stehen, Nachversuch geplant
        c.data, c.last_update_success = LAST, True
        results.append(await check("BSFAI laedt neu", await outcome(c, t0), "Werte"))
        results.append(await check("Nachversuch geplant", c._unsub_retry is not None, True))
        results.append(await check("eine Notiz fuer die Diagnose", len(c.events), 1))
        results.append(await check("nach 1 Minute", await outcome(c, t0 + timedelta(minutes=1)), "Werte"))
        results.append(await check("weiter nur eine Notiz", len(c.events), 1))

        # Nach Ablauf der Frist ist es ein echter Fehler
        late = await outcome(c, t0 + coord.BRIDGE_GRACE + timedelta(seconds=1))
        results.append(await check("nach Ablauf der Frist", late.startswith("Fehler: Battery SmartFlow AI läuft nicht"), True))

        # Nach einem Fehler keine alten Werte mehr ausgeben
        c.last_update_success = False
        results.append(await check("nach einem Fehler", (await outcome(c, t0)).startswith("Fehler"), True))

        # Klappt das Lesen wieder, beginnt die Frist beim naechsten Mal von vorn
        c.last_update_success = True
        c._not_ready_since = t0 - timedelta(hours=1)
        with patch.object(coord.bsfai, "read", return_value=SimpleNamespace(points=[])), \
                patch.object(coord, "split_slots", side_effect=RuntimeError("Rest egal")):
            try:
                c._update(t0)
            except RuntimeError:
                pass
        results.append(await check("erfolgreiches Lesen setzt die Frist zurueck", c._not_ready_since, None))

        # Inkompatibel ist nie voruebergehend
        with patch.object(coord.bsfai, "read", side_effect=bsfai.BsfaiIncompatible("Regler fehlt")):
            results.append(await check("inkompatibel", await outcome(c, t0),
                                       "Fehler: Battery SmartFlow AI nicht kompatibel: Regler fehlt"))

        c.detach()
        results.append(await check("Abmelden raeumt den Nachversuch ab", c._unsub_retry, None))
        await hass.async_stop(force=True)

    print(f"{sum(results)} von {len(results)} ok")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
