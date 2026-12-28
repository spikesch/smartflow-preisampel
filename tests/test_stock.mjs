// Rechnet nach, was der Strom im Akku gekostet hat (paStock/paSplit aus der Karte).
// Aufruf: node tests/test_stock.mjs
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../custom_components/smartflow_preisampel/www/smartflow-preisampel-card.js", import.meta.url), "utf8");
const cut = (name) => { const a = src.indexOf(`function ${name}(`); return src.slice(a, src.indexOf("\n}", a) + 2); };
const { paStock, paSplit } = new Function(`${cut("paSplit").replace(/\r/g, "")}\n${cut("paStock").replace(/\r/g, "")}\nreturn { paStock, paSplit };`)();

let bad = 0, n = 0;
const check = (name, got, want) => {
  const ok = typeof want === "number" ? got !== null && Math.abs(got - want) < 1e-6 : got === want;
  n += 1; if (!ok) bad += 1;
  console.log(`${ok ? "ok  " : "FEHLER"} ${name}: ${got}${ok ? "" : ` statt ${want}`}`);
};
// Schritte [Ladestand am Ende, geladene kWh, Preis] zu je 5 Minuten; der erste setzt den Anfang
const run = (steps, opt = { soc_min: 10 }) => {
  const rows = steps.map(([, ch, price], i) => ({ t: i * 300, ch: ch || 0, cost: ch ? (price === null ? null : ch * price) : 0 }));
  return paStock(rows, (t) => steps[Math.min(steps.length - 1, Math.round(t / 300) - 1)][0], opt);
};

check("leer, dann zu 20 ct geladen", run([[10], [30, 1, 0.2]]).avg, 0.2);
check("zwei Ladungen mischen sich nach Menge", run([[10], [30, 1, 0.2], [40, 0.5, 0.35]]).avg, 0.25);
check("Entladen ändert den Preis je kWh nicht", run([[10], [50, 2, 0.2], [20]]).avg, 0.2);
check("nach Entladen zählt der Rest nur noch klein", run([[10], [50, 2, 0.4], [20], [50, 1.5, 0.2]]).avg, 0.25);
check("ganz leer: die alte Ladung ist vergessen", run([[10], [50, 2, 0.4], [10], [50, 2, 0.2]]).avg, 0.2);
check("leer erkannt", run([[10], [50, 2, 0.4], [10]]).empty, true);
check("negativer Preis", run([[10], [50, 2, -0.05]]).avg, -0.05);
check("Ladestand hängt nach: Kosten sammeln", run([[10], [10, 0.5, 0.2], [30, 0.5, 0.4]]).avg, 0.3);
check("Inhalt von früher, Preis unbekannt", run([[90], [89]]).avg, null);
check("überwiegend unbekannt: kein Wert", run([[60], [70, 0.5, 0.2]]).avg, null);
check("kleiner unbekannter Rest stört nicht", run([[20], [90, 4, 0.2]]).avg, 0.2);
check("Ladung ohne Preis zählt als unbekannt", run([[10], [50, 2, null]]).avg, null);
check("Sprung im Ladestand ohne Ladung ändert nichts", run([[10], [50, 2, 0.2], [60]]).avg, 0.2);
check("Sprung während der Ladung: nur Geladenes zählt", Math.round(run([[10], [50, 2, 0.2], [90, 0.05, 1]], { soc_min: 10, capacity_kwh: 5 }).avg * 100), 24);
check("ohne Daten", run([]).avg, null);

const s = (imp, exp, pv, ch, dis) => { const r = paSplit(imp, exp, pv, ch, dis); return `${r.pvToBat}/${r.gridToBat}`; };
check("nachts: alles aus dem Netz", s(1.5, 0, 0, 1, 0), "0/1");
check("Sonne: alles aus PV", s(0, 1, 3, 1, 0), "1/0");
check("gemischt", s(0.5, 0, 1.5, 1, 0), "0.5/0.5");
check("anderer Akku speist mit", s(0.5, 0, 0, 1, 1), "0/0.5");

console.log(`${n - bad} von ${n} ok`);
process.exit(bad ? 1 : 0);
