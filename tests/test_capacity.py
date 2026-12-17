"""Akkugroesse bei direkter Anbindung in BSFAI 6 (Issue 5).

Laeuft mit den echten Registries von Home Assistant, BSFAIs Geraete und
Sensoren sind nachgestellt. Aufruf: python tests/test_capacity.py
"""

import asyncio
import sys
import tempfile
from pathlib import Path
from types import MappingProxyType

sys.path.insert(0, str(Path(__file__).parents[1]))

from homeassistant.config_entries import ConfigEntries, ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from custom_components.smartflow_preisampel import async_migrate_entry, bsfai
from custom_components.smartflow_preisampel.legacy import settings_from_bsfai

BSFAI = "battery_smartflow_ai"
A, B = "ZD_DEVICE_aaaaaaaaaaaa", "ZD_DEVICE_bbbbbbbbbbbb"


def entry(domain, data, options=None, version=1, minor=1):
    return ConfigEntry(
        domain=domain, title=domain, data=data, options=options or {}, version=version, minor_version=minor,
        source="user", unique_id=None, discovery_keys=MappingProxyType({}), subentries_data=None)


class Setup:
    """Ein frisches Home Assistant mit BSFAI-Eintrag und direkter Anbindung."""

    async def __aenter__(self):
        self.dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.hass = HomeAssistant(self.dir.name)
        self.hass.config_entries = ConfigEntries(self.hass, {})
        self.hass.config_entries._initialized.set()
        dr.async_setup(self.hass)
        await dr.async_load(self.hass, load_empty=True)
        await er.async_load(self.hass, load_empty=True)
        return self

    async def __aexit__(self, *_):
        await self.hass.async_stop(force=True)
        self.dir.cleanup()

    def add(self, item):
        self.hass.config_entries._entries[item.entry_id] = item
        return item

    def bsfai(self, options=None):
        self.entry = self.add(entry(BSFAI, {"connection_type": "native"}, options))
        return self.entry

    def sensor(self, kind, public, key, value, device):
        found = er.async_get(self.hass).async_get_or_create(
            "sensor", BSFAI, f"{BSFAI}_{self.entry.entry_id}_native_{kind}_{public}_{key}",
            config_entry=self.entry, device_id=device.id)
        self.hass.states.async_set(found.entity_id, value)
        return found.entity_id

    def device(self, public, capacity, packs, count="unknown"):
        """packs: Groesse je Pack als Zustandstext. Liefert den Ladestand-Sensor."""
        devices = dr.async_get(self.hass)
        main = devices.async_get_or_create(
            config_entry_id=self.entry.entry_id, identifiers={(BSFAI, f"native_zendure_{public}")})
        soc = self.sensor("main", public, "soc_pct", "55", main)
        self.sensor("main", public, "capacity_kwh", capacity, main)
        self.sensor("main", public, "pack_count", count, main)
        for index, size in enumerate(packs):
            pack = f"ZD_PACK_{public[-6:]}{index:06d}"
            child = devices.async_get_or_create(
                config_entry_id=self.entry.entry_id, identifiers={(BSFAI, f"native_zendure_pack_{pack}")},
                via_device_id=main.id)
            self.sensor("pack", pack, "capacity_kwh", size, child)
        return soc

    def capacity(self, config=None):
        config = config or {}
        entities = bsfai.entity_ids(self.hass, self.entry.entry_id, config)
        bsfai.watched_entities(entities)
        return bsfai._capacity(self.hass, config, entities)


async def check(name, actual, expected):
    print("ok  " if actual == expected else "FEHLER", name, "->", actual)
    return actual == expected


async def main():
    results = []

    async def one(name, expected, devices, config=None, options=None):
        async with Setup() as s:
            s.bsfai(options)
            socs = [s.device(*d) for d in devices]
            chosen = config(socs) if callable(config) else config
            results.append(await check(name, s.capacity(chosen), expected))

    await one("Geraetesensor liefert", 5.76, [(A, "5.76", ["2.88", "2.88"], "2")])
    await one("Geraetesensor unbekannt: Packs addieren", 5.76, [(A, "unknown", ["2.88", "2.88"], "2")])
    await one("Anzahl auch unbekannt", 5.76, [(A, "unknown", ["2.88", "2.88"])])
    await one("ein Pack fehlt: keine zu kleine Groesse", None, [(A, "unknown", ["2.88", "unavailable"], "2")])
    await one("ausgebautes Pack zaehlt nicht", 2.88, [(A, "unknown", ["2.88", "unavailable"], "1")])
    two = [(A, "5.76", ["2.88", "2.88"], "2"), (B, "1.92", ["1.92"], "1")]
    await one("zwei Geraete, zweites gewaehlt", 1.92, two, lambda socs: {"soc_entity": socs[1]})
    two_unknown = [(A, "unknown", ["2.88", "2.88"], "2"), (B, "unknown", ["1.92"], "1")]
    await one("zwei Geraete, nur eigene Packs", 5.76, two_unknown, lambda socs: {"soc_entity": socs[0]})
    await one("zwei Geraete, keines gewaehlt", None, two)
    await one("eigene Angabe geht vor", 7.0, [(A, "5.76", ["5.76"], "1")], {"capacity_kwh": 7.0})
    unknown_type = [(A, "unknown", ["unknown"], "1")]
    await one("Angabe aus BSFAI als letzte Stufe", 4.0, unknown_type, {"capacity_fallback_kwh": 4.0})
    await one("Sensor geht vor Angabe aus BSFAI", 5.76, [(A, "5.76", ["5.76"], "1")], {"capacity_fallback_kwh": 4.0})

    for label, version, minor, value, expected in (
        ("Update von 2.0", 1, 1, 4.0, 4.0), ("Update von 2.1.0", 2, 1, 4.0, 4.0),
        ("Update von 2.1.0 ohne Angabe", 2, 1, 0, None),
    ):
        async with Setup() as s:
            s.bsfai({"native_capacity_override_kwh": value})
            s.device(*unknown_type[0])
            own = s.add(entry("smartflow_preisampel", {"bsfai_entry_id": s.entry.entry_id}, None, version, minor))
            migrated = await async_migrate_entry(s.hass, own)
            results.append(await check(label, s.capacity(own.data), expected))
            results.append(await check(f"{label}: Version", (migrated, own.version, own.minor_version), (True, 2, 2)))

    async with Setup() as s:
        s.add(entry(BSFAI, {"pack_capacity_kwh": 2.88}))
        bsfai_id = next(iter(s.hass.config_entries._entries))
        s.entry = s.hass.config_entries.async_get_entry(bsfai_id)
        packs = er.async_get(s.hass).async_get_or_create("number", BSFAI, f"{bsfai_id}_battery_packs")
        s.hass.states.async_set(packs.entity_id, "2")
        results.append(await check("BSFAI 5: Packgroesse x Anzahl", s.capacity(settings_from_bsfai(s.hass, bsfai_id)), 5.76))

    print(f"{sum(results)} von {len(results)} ok")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
