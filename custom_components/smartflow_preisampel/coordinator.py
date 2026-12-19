"""Rechnet die Preisleiter, sobald sich Preise oder BSFAI-Werte aendern."""

from __future__ import annotations

import logging
import traceback
from collections import deque
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_change
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from . import bsfai
from .const import CONF_BSFAI_ENTRY, DOMAIN
from .ladder import fill_gaps, ladder, split_slots

_LOGGER = logging.getLogger(__name__)

# Toleranz des Selbsttests: BSFAI rundet seine Sensoren nicht, wir runden auf
# 5 Stellen - alles darueber ist eine echte Abweichung der Formel.
SELFTEST_TOLERANCE = 0.0005

# BSFAI laedt sich bei jeder Aenderung eines Reglers komplett neu (Issue 7).
# Solange es dabei kurz nicht bereit ist, bleiben die letzten Werte stehen;
# erst wenn es laenger nicht wiederkommt, gilt das als Fehler.
BRIDGE_GRACE = timedelta(minutes=2)
BRIDGE_RETRY_SECONDS = 5


class PreisampelCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, bsfai_version: str | None = None) -> None:
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            # Rueckfallebene; im Normalfall stossen Zustandsaenderungen die Berechnung an.
            update_interval=timedelta(minutes=5),
        )
        self.bsfai_entry_id = entry.data[CONF_BSFAI_ENTRY]
        self.config = dict(entry.data)
        self.bsfai_version = bsfai_version
        self._watched: list[str] = []
        self._unsub_states: CALLBACK_TYPE | None = None
        self._unsub_time: CALLBACK_TYPE | None = None
        self._unsub_retry: CALLBACK_TYPE | None = None
        # Seit wann BSFAI nicht bereit ist, waehrend die letzten Werte stehen bleiben
        self._not_ready_since: datetime | None = None
        # Fuer "Diagnose herunterladen": die letzten Fehler/Hinweise und der
        # Stand des letzten Abrufs - auch wenn die Einrichtung scheitert.
        self.events: deque[dict[str, str]] = deque(maxlen=30)
        self.last_info: dict[str, Any] = {}
        self._last_notes: list[str] = []
        self._last_selftest: str | None = None

    def note(self, level: int, message: str) -> None:
        """Ins HA-Protokoll schreiben und fuer die Diagnose merken."""
        _LOGGER.log(level, message)
        self.events.append({
            "time": dt_util.now().isoformat(timespec="seconds"),
            "level": logging.getLevelName(level),
            "message": message,
        })

    @callback
    def _follow(self) -> None:
        """Auf Zustandsaenderungen der verwendeten Entities hoeren. Kommt eine
        dazu (z. B. BSFAI neu eingerichtet), neu anmelden."""
        watched = bsfai.watched_entities(bsfai.entity_ids(self.hass, self.bsfai_entry_id, self.config))
        if watched == self._watched:
            return
        if self._unsub_states is not None:
            self._unsub_states()
        self._watched = watched
        self._unsub_states = async_track_state_change_event(self.hass, watched, self._changed)

    @callback
    def follow_time(self) -> None:
        """Zu jeder Viertelstunde neu rechnen - dann beginnt ein neuer Slot."""
        self._unsub_time = async_track_time_change(
            self.hass, self._changed, minute=(0, 15, 30, 45), second=5)

    @callback
    def _changed(self, _event: Any) -> None:
        self.hass.async_create_task(self.async_request_refresh())

    @callback
    def _retry_soon(self) -> None:
        """Kurz danach noch einmal versuchen - falls BSFAI nach dem Neuladen
        keine Zustandsaenderung meldet, auf die wir hoeren."""
        if self._unsub_retry is not None:
            return

        @callback
        def _retry(_now: Any) -> None:
            self._unsub_retry = None
            self._changed(None)

        self._unsub_retry = async_call_later(self.hass, BRIDGE_RETRY_SECONDS, _retry)

    @callback
    def detach(self) -> None:
        for unsub in (self._unsub_states, self._unsub_time, self._unsub_retry):
            if unsub is not None:
                unsub()
        self._unsub_states = self._unsub_time = self._unsub_retry = None
        self._watched = []

    async def _async_update_data(self) -> dict[str, Any]:
        try:
            return self._update(dt_util.now())
        except UpdateFailed as err:
            self.note(logging.WARNING, str(err))
            raise
        except Exception as err:  # noqa: BLE001
            # Unerwartet: mit den letzten Zeilen des Tracebacks merken, damit
            # ein Fehlerbericht ohne HA-Protokoll auskommt.
            tail = " | ".join(line.strip() for line in traceback.format_exc().strip().splitlines()[-6:])
            self.note(logging.ERROR, f"Unerwarteter Fehler: {type(err).__name__}: {err} ({tail})")
            raise UpdateFailed(f"{type(err).__name__}: {err}") from err

    def _update(self, now: Any) -> dict[str, Any]:
        self._follow()
        try:
            reading = bsfai.read(self.hass, self.bsfai_entry_id, self.config, now)
        except bsfai.BsfaiNotRunning as err:
            return self._bridge(err, now)
        except bsfai.BsfaiIncompatible as err:
            raise UpdateFailed(f"Battery SmartFlow AI nicht kompatibel: {err}") from err
        self._not_ready_since = None

        raw = split_slots(reading.points, fill=False)
        slots = fill_gaps(raw)
        result = ladder(slots, reading.settings, now)
        s = reading.settings
        result.update({
            "currency": reading.currency,
            "valley_factor": s.valley_factor,
            "peak_factor": s.peak_factor,
            "margin_pct": s.margin_pct,
            "very_cheap": s.very_cheap,
            "very_expensive": s.very_expensive,
            "expensive_threshold": s.expensive_threshold,
            "avg_charge_price": s.avg_charge_price,
            "feed_in": s.feed_in,
            "efficiency": reading.efficiency,
            "battery": reading.battery,
        })
        check = selftest(result, reading.live)
        self._remember(reading, raw, slots, result, check, now)
        return {
            "ladder": result,
            "entities": reading.entities,
            "bsfai_version": self.bsfai_version,
            "bsfai_entry_id": self.bsfai_entry_id,
            "selftest": check,
        }

    def _bridge(self, err: bsfai.BsfaiNotRunning, now: datetime) -> dict[str, Any]:
        """BSFAI ist gerade nicht bereit, meist weil es sich nach einer
        Regler-Aenderung neu laedt: die letzten Werte stehen lassen, statt die
        Ampel auf "nicht verfuegbar" zu schalten. Ohne letzte Werte oder nach
        Ablauf der Frist ist es ein echter Fehler."""
        if self.data is None or not self.last_update_success:
            raise UpdateFailed(str(err)) from err
        if self._not_ready_since is None:
            self._not_ready_since = now
            self.note(logging.DEBUG, f"{err} - letzte Werte bleiben stehen (BSFAI laedt vermutlich neu)")
        elif now - self._not_ready_since > BRIDGE_GRACE:
            self._not_ready_since = None
            raise UpdateFailed(f"{err} (seit mehr als {int(BRIDGE_GRACE.total_seconds() // 60)} Minuten)") from err
        self._retry_soon()
        return self.data

    def _remember(self, reading: Any, raw: list, slots: list, result: dict, check: dict, now: Any) -> None:
        """Stand des Abrufs fuer die Diagnose; Hinweise und Selbsttest-Wechsel
        nur bei Aenderung protokollieren, sonst liefe das Protokoll voll."""
        self.last_info = {
            "time": now.isoformat(timespec="seconds"),
            "price_points_from_bsfai": len(reading.points),
            "slots": len(slots),
            "slots_filled": len(slots) - len(raw),
            "first_slot": slots[0][0].isoformat() if slots else None,
            "last_slot": slots[-1][0].isoformat() if slots else None,
            "now_index": result.get("now_index"),
            "selftest": check.get("status"),
            "efficiency": reading.efficiency,
            "battery_ok": reading.battery is not None,
            "notes": reading.notes,
        }
        _LOGGER.debug("Abruf: %s Preispunkte, %s Slots (%s aufgefuellt), jetzt=%s, Selbsttest=%s, Wirkungsgrad=%s, Akkudaten=%s",
                      len(reading.points), len(slots), len(slots) - len(raw), result.get("now_index"),
                      check.get("status"), reading.efficiency, "ok" if reading.battery else "fehlen")
        if reading.notes != self._last_notes:
            for message in reading.notes:
                self.note(logging.INFO, message)
            self._last_notes = list(reading.notes)
        if len(slots) != len(raw) and not any("aufgefuellt" in e["message"] for e in self.events):
            self.note(logging.INFO, f"{len(slots) - len(raw)} fehlende Viertelstunden aufgefuellt (z. B. Zeitumstellung)")
        status = check.get("status")
        if status != self._last_selftest:
            if status == "mismatch":
                self.note(logging.WARNING, f"Selbsttest: Schwellen weichen von BSFAI ab ({check.get('values')})")
            elif self._last_selftest == "mismatch":
                self.note(logging.INFO, "Selbsttest wieder in Ordnung")
            self._last_selftest = status


def selftest(result: dict, live: dict[str, float | None]) -> dict:
    """Unsere Schwellen im Jetzt-Slot gegen die Live-Sensoren von BSFAI.

    Stimmen sie nicht, rechnet diese BSFAI-Version anders als die Ampel - dann
    sind die Farben nicht vertrauenswuerdig, und die Karte sagt das.

    Kurz nach dem Viertelstundenwechsel stehen in BSFAIs Daten oft noch die
    Schwellen der vorigen Viertelstunde, bis BSFAI neu gerechnet hat. Passen
    alle Werte zur vorigen Viertelstunde, ist das kein Fehler der Formel.
    """
    index = result.get("now_index")
    if index is None:
        return {"status": "no_now_slot"}
    compare, ok = _compare(result, live, index)
    if not ok and index > 0:
        _, previous_ok = _compare(result, live, index - 1)
        if previous_ok:
            return {"status": "ok", "values": compare, "bsfai_slot": "previous"}
    return {"status": "ok" if ok else "mismatch", "values": compare}


def _compare(result: dict, live: dict[str, float | None], index: int) -> tuple[dict, bool]:
    compare = {}
    ok = True
    for key in ("valley", "peak", "effective"):
        ours = result[key][index]
        theirs = live.get(key)
        if theirs is None:
            compare[key] = {"ours": ours, "bsfai": None}
            continue
        match = abs(ours - theirs) <= SELFTEST_TOLERANCE
        ok = ok and match
        compare[key] = {"ours": ours, "bsfai": round(theirs, 5), "ok": match}
    return compare, ok
