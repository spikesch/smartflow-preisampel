/*
 * SmartFlow Preisampel – Karte
 *
 * Zeichnet die Preisleiter der Integration smartflow_preisampel als SVG (ohne
 * apexcharts-card): Preisstufen, Schwellen, was BSFAI getan hat, dazu Ladestand
 * des von BSFAI gesteuerten Akkus, Netzbezug je Stunde (antippbar: wohin der Kauf
 * ging) und PV. Alle Sensoren kommen aus der BSFAI-Einstellung des Nutzers, die
 * Integration reicht sie im Attribut "entities" durch.
 *
 * Die Preisampel bleibt eine reine Anzeige: BSFAI steuert, die Karte zeigt.
 * Rechenkern ladder() wie ladder.py der Integration (nur für den Simulator).
 */

const PA_VERSION = "2.4.0";
// Akkudaten, die Ersparnis in Euro und Optimieren brauchen (Attribut ladder.battery)
const PA_BATTERY_KEYS = ["capacity_kwh", "soc", "soc_min", "soc_max", "max_charge_w", "max_discharge_w", "base_load_w"];
// Standardwerte von BSFAI (const.py: DEFAULT_VALLEY_FACTOR 0.85, DEFAULT_PEAK_FACTOR 1.35).
// Bringen beim Optimieren mehrere Einstellungen gleich viel, nimmt die Karte die
// Einstellung, die am naechsten an diesen gemaessigten Werten liegt.
const PA_DEFAULT_DISCOUNT = 15;
const PA_DEFAULT_MARKUP = 35;
// So viele Tage zurück sucht die Karte die Ladungen, aus denen der Akku-Inhalt stammt
const PA_STOCK_DAYS = 5;
const PA_TAG = "smartflow-preisampel-card";

const PA_TEXT = {
  de: {
    title: "Preisampel",
    classes: { b: "sehr billig", l: "Talpreis", m: "neutral", h: "teuer", p: "Peak", x: "sehr teuer" },
    valley: "Ladeschwelle (Tal)", effective: "Entladeschwelle", peak: "Peak-Schwelle",
    very_cheap: "Sehr-billig-Schwelle", very_expensive: "Sehr-teuer-Schwelle",
    short: { valley: "Ladeschwelle", effective: "Entladeschwelle", peak: "Peak", very_cheap: "sehr billig", very_expensive: "sehr teuer" },
    act: { c: "lädt", d: "entlädt", i: "bereit" },
    now: "jetzt", price: "Preis", soc: "Ladestand", did: "BSFAI", bsfai_soc: "Akku (BSFAI)", second: "Akku 2", second_hint: "zweiter Akku, den BSFAI überwacht",
    grid: "Netzbezug", pv: "PV", bezug: "Bezug",
    simulation: "Simulation",
    sim_hint: "Die Farben zeigen die Schieberwerte. BSFAI regelt weiter mit den echten Werten, bis du übernimmst.",
    discount: "Talpreis-Abschlag", markup: "Peakpreis-Aufschlag", margin: "Gewinnmarge",
    reset: "Auf echte Werte", apply: "In BSFAI übernehmen",
    apply_confirm: "Diese Werte in Battery SmartFlow AI übernehmen? BSFAI regelt danach damit.",
    applied: "Übernommen.",
    applying: (i, n) => `Übernehme ${i} von ${n} … BSFAI lädt nach jedem Wert kurz neu.`,
    apply_failed: (names) => `Nicht übernommen: ${names}. BSFAI war nicht rechtzeitig wieder bereit – bitte noch einmal übernehmen.`,
    no_entity: "Entity nicht gefunden",
    unavailable: "Keine Daten: Battery SmartFlow AI läuft nicht oder ist nicht kompatibel (siehe HA-Protokoll).",
    mismatch: "Achtung: Diese BSFAI-Version rechnet die Schwellen anders als die Ampel. Die Farben können abweichen.",
    no_prices: "BSFAI hat gerade keine Preisvorschau.",
    day_back: "Einen Tag zurück", day_fwd: "Einen Tag vor", to_now: "Zurück zu jetzt", today: "heute", yesterday: "gestern",
    past_none: "Für diesen Tag ist kein Preisverlauf gespeichert. Home Assistant behält den Verlauf normalerweise 10 Tage.",
    past_old: "Für frühere Tage braucht die Preisampel den BSFAI-Sensor „Aktuell Bezugspreis“. Er wurde nicht gefunden – ist er in BSFAI deaktiviert?",
    stored: "Strom im Akku: bezahlt", stored_loss: (cost) => `mit Ladeverlusten ${cost}`, stored_empty: "Akku leer",
    stock_line: "Strom im Akku", stock_pill: (price) => `Akku ${price}`,
    stock_line_title: "Was eine kWh gekostet hat, die jetzt im Akku steckt (ohne Ladeverluste). Liegt der Strompreis über der Linie, ist der Strom aus dem Akku billiger als der aus dem Netz.",
    stock_loss_line: "inkl. Ladeverlusten", stock_loss_pill: (price) => `inkl. Verluste ${price}`,
    stock_loss_title: "Was eine kWh aus dem Akku wirklich kostet, Ladeverluste eingerechnet. Liegt der Strompreis über dieser Linie, lohnt sich Entladen.",
    stored_none: "Strom im Akku: Kosten noch unbekannt",
    stored_none_title: "Dafür braucht die Preisampel aus den letzten Tagen: Ladestand, Akkuleistung und den BSFAI-Sensor „Aktuell Bezugspreis“ – und den Preis, zu dem der größte Teil des Akku-Inhalts geladen wurde.",
    stored_title: "Was der Strom gekostet hat, der jetzt im Akku steckt – aus den Ladungen der letzten Tage: Netzstrom zum Preis beim Laden, PV-Überschuss zur entgangenen Einspeisevergütung, Strom aus einem anderen Akku zum Netzpreis in dem Moment. Der zweite Wert rechnet die Ladeverluste ein: Ab diesem Strompreis lohnt sich Entladen.",
    pays: "Entladen lohnt sich:", pays_not: "Entladen lohnt sich nicht:",
    pays_title: "Preis jetzt minus Kosten des Stroms im Akku samt Ladeverlusten. Ob BSFAI jetzt entlädt, hängt trotzdem von der Entladeschwelle ab: Kommen noch teurere Stunden, hebt BSFAI den Strom dafür auf.",
    cost_stock: (paid, eff) => (eff ? `Strom im Akku: bezahlt ${paid} ÷ Wirkungsgrad ${eff}` : `Strom im Akku: bezahlt ${paid}, ohne Ladeverluste (noch zu wenig Messwerte)`),
    margin_now: "Entladen bringt",
    margin_now_title: "Preis jetzt minus Kosten einer kWh aus dem Akku (Ø Ladepreis ÷ Wirkungsgrad). Negativ heißt: Netzstrom ist gerade billiger als Akku-Strom, Entladen würde je kWh so viel kosten.",
    estimate: (end) => `Bis ${end} über der Entladeschwelle`,
    estimate_sim: "mit den Schieberwerten",
    optimize: "Optimieren",
    optimize_title: "Stellt Peakpreis-Aufschlag und Talpreis-Abschlag so ein, dass die geschätzte Ersparnis bis zum Ende der Preisvorschau am größten ist. Nur in der Simulation – BSFAI ändert sich erst mit „In BSFAI übernehmen“.",
    optimize_result: (end, before, after) => `Optimiert auf die Preise bis ${end}: geschätzte Ersparnis ${before} → ${after}. Wirkt erst nach „In BSFAI übernehmen“.`,
    optimize_same: (end) => `Für die Preise bis ${end} sind die Werte schon optimal.`,
    optimize_flat: (end, money, d, m) => `Bis ${end} bringt keine Einstellung mehr als ${money}. Schieber auf gemäßigte Werte gestellt (Abschlag ${d} %, Aufschlag ${m} %, nah am BSFAI-Standard).`,
    optimize_apply: "Wirkt erst nach „In BSFAI übernehmen“.",
    optimize_no_gain: (end, cost, max) => `Entladen lohnt sich bis ${end} kaum: Akku-Strom kostet ${cost}, der höchste Preis ist ${max}.`,
    optimize_tomorrow: "Die Preise für morgen sind noch nicht da – später noch einmal optimieren.",
    optimize_missing: (list) => `Zum Optimieren fehlt noch von BSFAI: ${list}.`,
    missing: { price: "aktueller Preis", avg: "Ø Ladepreis", capacity_kwh: "Akkugröße", soc: "Ladestand", soc_min: "min. Ladestand", soc_max: "max. Ladestand",
      max_charge_w: "Ladeleistung", max_discharge_w: "Entladeleistung", base_load_w: "Grundlast" },
    cost: "Akku-Strom kostet",
    cost_eff: (avg, eff) => `Ø Ladepreis ${avg} ÷ Wirkungsgrad ${eff}`,
    cost_no_eff: (avg) => `Ø Ladepreis ${avg}, ohne Ladeverluste (noch zu wenig Messwerte)`,
    hint_bar: "Klick oder Tippen unten auf den Balken: Kauf und Akkus dieser Stunde", bats_hour: "Akkus in dieser Stunde", charged: "geladen", discharged: "entladen", pv_hour: "PV in dieser Stunde",
    running: "läuft", loading: "Lade …", close: "Schließen",
    bought: "Gekauft", rough: "Ungefähre Werte aus den Messungen in Home Assistant. Keine Abrechnung und nicht als Nachweis gegenüber dem Energieversorger geeignet.",
    where: "Wohin ging der Kauf (geschätzt)", to_house: "ins Haus", into: (n) => `in ${n}`,
    where_note: "Geschätzt aus Netz, PV und Akkuleistung: PV deckt zuerst das Haus, Überschuss lädt die Akkus, den Rest lädt das Netz.",
    values: "Werte in kWh", from_bats: "aus Akkus", error: "Fehler",
    days: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
  },
  en: {
    title: "Price traffic light",
    classes: { b: "very cheap", l: "valley", m: "neutral", h: "expensive", p: "peak", x: "very expensive" },
    valley: "Charge threshold (valley)", effective: "Discharge threshold", peak: "Peak threshold",
    very_cheap: "Very cheap threshold", very_expensive: "Very expensive threshold",
    short: { valley: "Charge", effective: "Discharge", peak: "Peak", very_cheap: "very cheap", very_expensive: "very expensive" },
    act: { c: "charging", d: "discharging", i: "idle" },
    now: "now", price: "Price", soc: "State of charge", did: "BSFAI", bsfai_soc: "Battery (BSFAI)", second: "Battery 2", second_hint: "second battery monitored by BSFAI",
    grid: "Grid import", pv: "PV", bezug: "Import",
    simulation: "Simulation",
    sim_hint: "Colours follow the sliders. BSFAI keeps using its real settings until you apply them.",
    discount: "Valley discount", markup: "Peak markup", margin: "Profit margin",
    reset: "Back to real values", apply: "Apply to BSFAI",
    apply_confirm: "Apply these values to Battery SmartFlow AI? BSFAI will regulate with them.",
    applied: "Applied.",
    applying: (i, n) => `Applying ${i} of ${n} … BSFAI briefly reloads after each value.`,
    apply_failed: (names) => `Not applied: ${names}. BSFAI was not ready again in time – please apply once more.`,
    no_entity: "Entity not found",
    unavailable: "No data: Battery SmartFlow AI is not running or not compatible (see the HA log).",
    mismatch: "Warning: this BSFAI version calculates its thresholds differently. Colours may be off.",
    no_prices: "BSFAI has no price forecast right now.",
    day_back: "One day back", day_fwd: "One day forward", to_now: "Back to now", today: "today", yesterday: "yesterday",
    past_none: "No price history is stored for this day. Home Assistant usually keeps history for 10 days.",
    past_old: "Earlier days need the BSFAI sensor for the current grid price. It was not found – is it disabled in BSFAI?",
    stored: "Energy in the battery: paid", stored_loss: (cost) => `${cost} incl. charging losses`, stored_empty: "Battery empty",
    stock_line: "Energy in battery", stock_pill: (price) => `Battery ${price}`,
    stock_line_title: "What one kWh that is in the battery now has cost (without charging losses). When the electricity price is above the line, energy from the battery is cheaper than from the grid.",
    stock_loss_line: "incl. charging losses", stock_loss_pill: (price) => `incl. losses ${price}`,
    stock_loss_title: "What one kWh from the battery really costs, charging losses included. When the electricity price is above this line, discharging pays off.",
    stored_none: "Energy in the battery: cost not known yet",
    stored_none_title: "This needs data from the last few days: state of charge, battery power and the BSFAI sensor for the current grid price – and the price at which most of the energy in the battery was charged.",
    stored_title: "What the energy now in the battery has cost – from the charging of the last few days: grid energy at the price when it was charged, PV surplus at the feed-in tariff you gave up, energy from another battery at the grid price at that moment. The second value includes charging losses: above this electricity price discharging pays off.",
    pays: "Discharging pays off:", pays_not: "Discharging does not pay off:",
    pays_title: "Current price minus the cost of the energy in the battery including charging losses. Whether BSFAI discharges now still depends on the discharge threshold: if more expensive hours are coming, BSFAI saves the energy for them.",
    cost_stock: (paid, eff) => (eff ? `energy in the battery: paid ${paid} ÷ efficiency ${eff}` : `energy in the battery: paid ${paid}, without losses (not enough data yet)`),
    margin_now: "Discharging gains",
    margin_now_title: "Current price minus the cost of one kWh from the battery (avg. charge price ÷ efficiency). Negative means grid power is cheaper than battery power right now; discharging would cost this much per kWh.",
    estimate: (end) => `Until ${end} above the discharge threshold`,
    estimate_sim: "with the slider values",
    optimize: "Optimise",
    optimize_title: "Sets peak markup and valley discount so that the estimated saving until the end of the price forecast is highest. Simulation only – BSFAI only changes when you press “Apply to BSFAI”.",
    optimize_result: (end, before, after) => `Optimised for the prices until ${end}: estimated saving ${before} → ${after}. Takes effect only after “Apply to BSFAI”.`,
    optimize_same: (end) => `For the prices until ${end} the values are already optimal.`,
    optimize_flat: (end, money, d, m) => `Until ${end} no setting saves more than ${money}. Sliders set to moderate values (discount ${d} %, markup ${m} %, close to the BSFAI default).`,
    optimize_apply: "Takes effect only after “Apply to BSFAI”.",
    optimize_no_gain: (end, cost, max) => `Discharging hardly pays until ${end}: battery energy costs ${cost}, the highest price is ${max}.`,
    optimize_tomorrow: "Tomorrow's prices are not available yet – optimise again later.",
    optimize_missing: (list) => `Optimising still needs from BSFAI: ${list}.`,
    missing: { price: "current price", avg: "average charge price", capacity_kwh: "battery capacity", soc: "state of charge", soc_min: "min. state of charge", soc_max: "max. state of charge",
      max_charge_w: "charge power", max_discharge_w: "discharge power", base_load_w: "base load" },
    cost: "Battery energy costs",
    cost_eff: (avg, eff) => `avg. charge price ${avg} ÷ efficiency ${eff}`,
    cost_no_eff: (avg) => `avg. charge price ${avg}, without losses (not enough data yet)`,
    hint_bar: "Click or tap low on the bar: purchase and batteries of this hour", bats_hour: "Batteries in this hour", charged: "charged", discharged: "discharged", pv_hour: "PV in this hour",
    running: "running", loading: "Loading …", close: "Close",
    bought: "Bought", rough: "Approximate values from Home Assistant measurements. Not a bill and not proof towards your energy supplier.",
    where: "Where the purchase went (estimated)", to_house: "into the house", into: (n) => `into ${n}`,
    where_note: "Estimated from grid, PV and battery power: PV covers the house first, surplus charges the batteries, the grid charges the rest.",
    values: "Values in kWh", from_bats: "from batteries", error: "Error",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  },
};

const PA_CLASS_ORDER = ["b", "l", "m", "h", "p", "x"];
const PA_LINES = ["valley", "effective", "peak", "very_cheap", "very_expensive"];

// Farbwelten: Wattrio und Neon wie der Wattrio Energy Graph, BSFAI wie das Dashboard von Battery SmartFlow AI.
// Laden hat die Farbe der Ladeschwelle, Entladen die der Entladeschwelle – so gehören Linie und Verlauf sichtbar zusammen.
const PA_THEMES = {
  wattrio: {
    cls: { b: "#3ee08f", l: "#3ee08f", m: "#7f9bb8", h: "#ff6a3d", p: "#ff6a3d", x: "#ff6a3d" },
    line: { valley: "#3ee08f", effective: "#ff6a3d", peak: "#cfeaff", very_cheap: "#3ee08f", very_expensive: "#ff6a3d", stock: "#3f8cff" },
    act: { c: "#3ee08f", d: "#ff6a3d", i: "rgba(214,236,255,.18)" },
    bats: ["#e8f4ff", "#ff6b9d", "#8f7dff", "#4dd0e1", "#ffa94d"],
    bar: "#4db2ff", pv: "#ffd43b", now: "#cfeaff",
    surf: "#0b2a47", lbl: "#eaf6ff", ax: "rgba(214,236,255,.62)", ax2: "rgba(214,236,255,.75)",
    grid: "rgba(214,236,255,.08)", hatch: "rgba(214,236,255,.10)", accent: "#4db2ff",
    card: "radial-gradient(38% 30% at 18% 12%, rgba(255,212,59,.10), transparent 70%)," +
      "radial-gradient(34% 32% at 10% 62%, rgba(62,224,143,.08), transparent 70%)," +
      "radial-gradient(60% 50% at 96% 50%, rgba(77,178,255,.10), transparent 70%)," +
      "linear-gradient(165deg, #0d2a47 0%, #0b3150 45%, #0a2440 100%)",
    border: "1px solid rgba(160,215,255,.14)", title: "#eaf6ff", radius: "var(--ha-card-border-radius,12px)",
    shadow: "0 14px 40px rgba(0,10,25,.55), inset 0 1px 0 rgba(255,255,255,.08)", glass: true, glassBars: true,
  },
  neon: {
    cls: { b: "#2ecc71", l: "#2ecc71", m: "#f1c40f", h: "#e74c3c", p: "#e74c3c", x: "#e74c3c" },
    line: { valley: "#2ecc71", effective: "#e74c3c", peak: "#d0d3d4", very_cheap: "#2ecc71", very_expensive: "#e74c3c", stock: "#2f6bff" },
    act: { c: "#2ecc71", d: "#e74c3c", i: "rgba(255,255,255,.14)" },
    bats: ["#38a3ec", "#e0559a", "#9b6cf0", "#4dd0e1", "#ff9f43"],
    bar: "#d7ff1f", pv: "#ffffff", now: "#b06ad0",
    surf: "#1c1c1e", lbl: "#e6e6e6", ax: "#8a8e93", ax2: "#a3a6aa",
    grid: "rgba(255,255,255,.07)", hatch: "rgba(255,255,255,.10)", accent: "#b06ad0",
    card: "#1c1c1e", border: "1px solid #2c2e31", title: "#e6e6e6", shadow: "none", radius: "var(--ha-card-border-radius,12px)",
  },
  bsfai: {
    cls: { b: "#25914d", l: "#56cf83", m: "#f0c34e", h: "#e8964a", p: "#f0765b", x: "#c44830" },
    line: { valley: "#16c4df", effective: "#f4d78b", peak: "#b7c4ce", very_cheap: "#a8e5ba", very_expensive: "#f2aaaa", stock: "#4a8dff" },
    act: { c: "#1bb7df", d: "#f0c34e", i: "#3b4046" },
    bats: ["#e7e9eb", "#f2aaaa", "#a78bfa", "#16c4df", "#e8964a"],
    bar: "#9fb3c8", pv: "#fff3b0", now: "#dff8ff",
    surf: "#1b1e21", lbl: "#e7e9eb", ax: "#8b9197", ax2: "#a4a9af",
    grid: "rgba(255,255,255,.07)", hatch: "rgba(255,255,255,.07)", accent: "#16c4df",
    card: "#1b1e21", border: "1px solid #34383d", title: "#e7e9eb", shadow: "none", radius: "14px",
  },
};

const PA_MINOR = { EUR: "ct", CHF: "Rp.", GBP: "p", USD: "¢" };
const PA_AI_ACT = {
  charge_surplus: "c", price_charge: "c", emergency_charge: "c",
  cover_deficit: "d", expensive_discharge: "d", very_expensive_force: "d",
  standby: "i", manual: "i",
};
const PA_SVG = "http://www.w3.org/2000/svg";

const paSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function paLang(hass) {
  const code = ((hass && (hass.locale?.language || hass.language)) || "en").slice(0, 2);
  return PA_TEXT[code] ? code : "en";
}

/* Rechenkern – Gegenstück zu ladder.py */
function paLadder(p, s) {
  const n = p.length;
  const total = new Array(n), low = new Array(n), high = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    const nxt = i + 1 < n;
    total[i] = p[i] + (nxt ? total[i + 1] : 0);
    low[i] = nxt ? Math.min(p[i], low[i + 1]) : p[i];
    high[i] = nxt ? Math.max(p[i], high[i + 1]) : p[i];
  }
  const margin = 1 + s.margin_pct / 100;
  const avg = s.avg_charge_price;
  const economic = avg !== null && avg !== undefined && avg >= 0 ? avg * margin : null;
  const avgMissing = avg === null || avg === undefined || avg <= 0.0001;
  const valley = [], peak = [], effective = [];
  let cls = "";
  for (let i = 0; i < n; i++) {
    const base = total[i] / (n - i);
    const v = base * s.valley_factor;
    const pk = base + Math.max(Math.abs(base) * Math.max(0, s.peak_factor - 1), Math.max(0, high[i] - low[i]) * 0.1);
    let e;
    {
      const anchor = Math.max(v, pk * 0.82);
      let floor = Math.max(0, v);
      if (s.feed_in !== null && s.feed_in !== undefined) floor = Math.max(floor, Math.max(0, s.feed_in) * margin);
      const cfg = Math.max(0, s.expensive_threshold || 0);
      const mid = v + Math.max(0, anchor - v) * 0.55;
      const dyn = cfg > 0 ? Math.max(mid, cfg * 0.65 + anchor * 0.35) : mid;
      e = Math.min(Math.max(floor, dyn), pk * 0.9);
    }
    if (economic !== null && !avgMissing) {
      const anchor = pk * 0.82;
      const vfloor = v + Math.max(0, anchor - v) * 0.35;
      let x = Math.max(anchor * 0.7 + economic * 0.3, economic);
      x = Math.max(x, vfloor);
      e = Math.max(vfloor, Math.min(x, pk * 0.9));
    }
    valley.push(v); peak.push(pk); effective.push(e);
    const pr = p[i];
    cls += s.very_cheap > 0 && pr <= s.very_cheap ? "b"
      : pr <= v ? "l"
      : s.very_expensive > 0 && pr >= s.very_expensive ? "x"
      : pr >= pk ? "p"
      : pr >= e ? "h" : "m";
  }
  return { valley, peak, effective, cls };
}

/* Woher kam die Ladung? Alle Werte in kWh desselben Zeitraums. Haus = Bezug + PV + Entladen − Laden − Einspeisung;
   PV deckt zuerst das Haus, PV-Überschuss lädt die Akkus, was dann noch geladen wird, kam aus dem Netz. */
function paSplit(imp, exp, pv, ch, dis) {
  const house = Math.max(0, imp + pv + dis - ch - exp);
  const pvToBat = Math.min(ch, Math.max(0, pv - house));
  return { house, pvToBat, gridToBat: Math.min(imp, Math.max(0, ch - pvToBat)) };
}

/* Was hat der Strom gekostet, der jetzt im Akku steckt?
   Spielt die letzten Tage nach: Jede Ladung mischt ihren Preis in den Akku-Inhalt, Entladen lässt den Preis je kWh
   gleich und macht nur den Inhalt kleiner. Wie viel drin ist, sagt der Ladestand (nutzbar ab soc_min).
   rows:  je 5 Minuten { t, ch, cost } – geladene kWh und was sie gekostet haben (cost null = Preis unbekannt)
   socAt: Ladestand in % zum Zeitpunkt t oder null
   Ergebnis: avg je geladener kWh, share = Anteil des Inhalts mit bekanntem Preis, line = Verlauf [t, avg] */
function paStock(rows, socAt, { soc_min = 0, capacity_kwh = null } = {}) {
  let s0 = null, avg = null, known = 0, unknown = 0, kwh = 0, cost = 0, blind = 0;
  const line = [];
  const share = () => (known + unknown > 0 ? known / (known + unknown) : avg === null ? 0 : 1);
  for (const r of rows) {
    const s1 = socAt(r.t + 300);
    if (r.ch > 0.001) { if (r.cost === null) blind += r.ch; else { kwh += r.ch; cost += r.cost; } }
    if (s1 === null) continue;
    const level = Math.max(0, s1 - soc_min);
    if (s0 === null) unknown = level;
    else {
      const all = kwh + blind;
      if (s1 > s0 && all > 0) {
        // Springt der Ladestand (Kalibrierung), zählt höchstens, was wirklich geladen wurde
        const add = capacity_kwh > 0 ? Math.min(s1 - s0, all / capacity_kwh * 100 + 1) : s1 - s0, part = add * kwh / all;
        if (part > 0) { avg = known > 0 ? (avg * known + cost / kwh * part) / (known + part) : cost / kwh; known += part; }
        unknown += add - part;
      }
      if (s1 !== s0) kwh = cost = blind = 0;
      const sum = known + unknown;
      if (sum > 0) { known *= level / sum; unknown *= level / sum; } else unknown = level;
    }
    s0 = s1;
    line.push([r.t + 300, share() >= 0.7 ? avg : null]);
  }
  return { avg: share() >= 0.7 ? avg : null, share: share(), empty: s0 !== null && s0 <= soc_min + 0.5, line };
}

class SmartflowPreisampelCard extends HTMLElement {
  static getStubConfig(hass) {
    const found = Object.keys(hass.states).find((id) => id.startsWith("sensor.") && hass.states[id].attributes
      && "ladder" in hass.states[id].attributes && "bsfai_version" in hass.states[id].attributes);
    return { entity: found || "", theme: "wattrio" };
  }

  static getConfigForm() {
    const de = paLang(document.querySelector("home-assistant")?.hass) === "de";
    const L = de ? {
      entity: "Preisampel-Sensor", title: "Titel", theme: "Farbwelt", height: "Höhe (px)",
      wattrio: "Akkus, Netzbezug und PV aus Wattrio Energiefluss",
      show_history: "Verlauf anzeigen (was BSFAI getan hat)", show_simulator: "Simulator anzeigen", simulation_on: "Simulator beim Öffnen eingeschaltet",
      show_stored_cost: "Kosten des Stroms im Akku anzeigen (lohnt sich Entladen?)",
      battery_power: "Akku-Leistung (W, + = Entladen)", grid_power: "Netzleistung (W, + = Bezug)", pv_power: "PV-Leistung (W)",
      battery_name: "Name des BSFAI-Akkus (leer = Name des Ladestand-Sensors)",
      second_name: "Name", extra_soc: "Ladestand-Sensor", extra_soc_name: "Name der Linie",
      own: "Andere Sensoren nur für diese Karte (leer = wie in der Integration gewählt)", second: "Zweiter Akku", extra: "Zusätzliche Ladestand-Linie",
    } : {
      entity: "Price traffic light sensor", title: "Title", theme: "Colour scheme", height: "Height (px)",
      wattrio: "Batteries, grid import and PV from Wattrio Energiefluss",
      show_history: "Show history (what BSFAI did)", show_simulator: "Show simulator", simulation_on: "Simulator switched on when opened",
      show_stored_cost: "Show the cost of the energy in the battery (does discharging pay off?)",
      battery_power: "Battery power (W, + = discharging)", grid_power: "Grid power (W, + = import)", pv_power: "PV power (W)",
      battery_name: "Name of the BSFAI battery (empty = name of the state of charge sensor)",
      second_name: "Name", extra_soc: "State of charge sensor", extra_soc_name: "Line name",
      own: "Different sensors for this card only (empty = as chosen in the integration)", second: "Second battery", extra: "Additional state of charge line",
    };
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { integration: "smartflow_preisampel", domain: "sensor" } } } },
        { name: "title", selector: { text: {} } },
        { type: "grid", name: "", schema: [
          { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "wattrio", label: "Wattrio" }, { value: "neon", label: "Neon" }, { value: "bsfai", label: "BSFAI" }] } } },
          { name: "height", selector: { number: { min: 250, max: 900, step: 10, mode: "box" } } },
        ] },
        { name: "battery_name", selector: { text: {} } },
        { name: "show_stored_cost", default: true, selector: { boolean: {} } },
        { name: "show_history", selector: { boolean: {} } },
        { name: "show_simulator", selector: { boolean: {} } },
        { name: "simulation_on", selector: { boolean: {} } },
        { type: "expandable", name: "", title: L.extra, schema: [
          { name: "extra_soc", selector: { entity: { filter: { domain: "sensor", device_class: "battery" } } } },
          { name: "extra_soc_name", selector: { text: {} } },
        ] },
        { type: "expandable", name: "", title: L.second, schema: [
          { name: "second_name", selector: { text: {} } },
        ] },
        { type: "expandable", name: "", title: L.own, schema: [
          { name: "battery_power", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
          { name: "grid_power", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
          { name: "pv_power", selector: { entity: { filter: { domain: "sensor", device_class: "power" } } } },
          { name: "wattrio", selector: { boolean: {} } },
        ] },
      ],
      computeLabel: (s) => L[s.name],
    };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("entity required");
    // Aus 1.x: bsfai_style wählt die Farbwelt BSFAI; eigene Farben (colors) gibt es vorerst nicht mehr
    if (config && !config.theme && config.bsfai_style) config = { ...config, theme: "bsfai" };
    this._cfg = { theme: "wattrio", height: 340, simulator_open: true, show_history: true, show_simulator: true, simulation_on: true, show_stored_cost: true, wattrio: false, refresh_minutes: 5, ...config };
    this._T = PA_THEMES[this._cfg.theme] || PA_THEMES.wattrio;
    this._built = false;
    this._src = null; this._x = null; this._act = null; this._sim = null;
    this._off = 0; this._hist = null;
    this._stock = undefined; this._stockAt = 0; this._stockAsked = config.show_stored_cost === true;
    this._hidden = new Set(this._cfg.hidden || ["peak", "very_cheap", "very_expensive"]);
    this._simOpen = this._cfg.simulator_open !== false;
    if (this._hass) this._init();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._cfg) return;
    if (!this._built) { this._init(); return; }
    // hass kommt bei jeder Zustandsänderung im Haus – neu zeichnen nur bei eigenen Werten oder alle 30 s (Jetzt-Linie)
    if (this._watched().some((id) => hass.states[id] !== this._seen[id]) || Date.now() - (this._lastDraw || 0) > 30000) this._update();
  }

  getCardSize() { return Math.ceil((this._cfg?.height || 360) / 50) + (this._cfg?.show_simulator ? 4 : 1); }
  getGridOptions() { return { columns: "full", min_columns: 6, rows: "auto" }; }

  connectedCallback() {
    if (!this._ro) this._ro = new ResizeObserver(() => { clearTimeout(this._rt); this._rt = setTimeout(() => this._update(), 80); });
    if (this._chartEl) this._ro.observe(this._chartEl);
    clearInterval(this._timer);
    this._timer = setInterval(() => { if (!this._off) this._loadExtra(); this._loadStock(); }, (this._cfg?.refresh_minutes || 5) * 60000);
    if (this._built && this._hass) { this._loadExtra(); this._loadStock(); }
    if (!this._outside) this._outside = (ev) => { if (this._svg && this._hideTip && !ev.composedPath().includes(this._svg)) this._hideTip(); };
    window.addEventListener("click", this._outside, true);
  }
  disconnectedCallback() { clearInterval(this._timer); this._ro?.disconnect(); window.removeEventListener("click", this._outside, true); }

  _t() { return PA_TEXT[paLang(this._hass)]; }
  _loc() { return paLang(this._hass) === "de" ? "de-DE" : "en-GB"; }
  _tz() { return (this._hass && this._hass.config && this._hass.config.time_zone) || undefined; }
  _state() { return this._hass.states[this._cfg.entity]; }

  _watched() {
    const ids = [this._cfg.entity];
    const ents = this._hass.states[this._cfg.entity]?.attributes?.entities || {};
    for (const k of ["valley_factor", "peak_factor", "profit_margin_pct", "very_cheap_price", "very_expensive_threshold"]) if (ents[k]) ids.push(ents[k]);
    return ids;
  }

  // Zweiter Akku, den BSFAI überwacht: BSFAI kennt nur seine Lade- und Entladeleistung (blockiert damit Akku-zu-Akku-Laden).
  // Ein Ladestand lässt sich in der Karte eintragen.
  _second() {
    const e = this._state()?.attributes?.entities || {}, c = this._cfg;
    const charge = c.second_charge || e.additional_battery_charge || null, discharge = c.second_discharge || e.additional_battery_discharge || null;
    if (!charge && !discharge) return null;
    return { charge, discharge, name: c.second_name || this._t().second };
  }

  _init() {
    this._build();
    this._setupSimulator();
    this._update();
    this._loadExtra();
    this._loadStock();
  }

  _build() {
    const T = this._T, t = this._t();
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card { display:block; background:${T.card}; border:${T.border}; box-shadow:${T.shadow}; border-radius:${T.radius};
                  padding:14px 14px 10px; color:${T.title}; overflow:visible; container-type:inline-size; }
        .head { display:flex; justify-content:space-between; align-items:center; gap:6px 12px; margin:0 4px 6px; flex-wrap:wrap; }
        .nav { display:inline-flex; align-items:center; gap:4px; margin-right:auto; }
        .nav button { background:transparent; border:1px solid ${T.grid}; color:${T.ax2}; border-radius:6px; font:inherit; font-size:12px; line-height:1; padding:4px 8px; cursor:pointer; }
        .nav button:hover:not(:disabled), .nav button.on { color:${T.lbl}; border-color:${T.ax}; }
        .nav button:disabled { opacity:.35; cursor:default; }
        .nav .when { min-width:52px; }
        .nav .when:disabled { opacity:1; }
        .nav .next { margin-right:6px; }
        .head b { font-weight:500; font-size:16px; }
        .head b.glass { font-weight:700; font-size:clamp(15px, 2.06cqw, 30px); letter-spacing:.08em; line-height:1.15; opacity:.5;
          background:linear-gradient(180deg, rgba(255,255,255,.95) 0%, rgba(216,239,255,.55) 45%, rgba(168,212,255,.3) 55%, rgba(207,234,255,.6) 100%);
          -webkit-background-clip:text; background-clip:text; color:transparent;
          -webkit-text-stroke:.5px rgba(207,234,255,.5); filter:drop-shadow(0 1px 1.5px rgba(0,6,15,.75)); }
        .nowtxt { color:${T.ax2}; font-size:12px; }
        .nowtxt .lv { font-weight:600; white-space:nowrap; }
        .nowtxt .keep { white-space:nowrap; }
        .msg > div { margin:6px 4px; padding:7px 10px; border-radius:8px; font-size:13px; color:${T.lbl}; }
        .msg .warn { background:rgba(234,88,12,.14); border-left:3px solid #ea580c; }
        .msg .info { background:rgba(77,178,255,.12); border-left:3px solid ${T.accent}; }
        .legend { display:flex; gap:4px 12px; flex-wrap:wrap; color:${T.ax2}; font-size:12px; }
        .legend span { display:inline-flex; align-items:center; gap:5px; cursor:pointer; user-select:none; }
        .legend span.off { opacity:.35; }
        .legend .sep { width:1px; height:12px; background:${T.grid}; cursor:default; }
        .sw { width:10px; height:10px; border-radius:2px; display:inline-block; box-sizing:border-box; }
        .sw.ln { height:3px; width:14px; }
        .sw.dash { height:0; width:14px; border-top:2px dashed; border-radius:0; }
        .chart { position:relative; width:100%; }
        .chart.wait { opacity:.55; }
        svg { display:block; width:100%; overflow:visible; font-family:inherit; }
        .ax { fill:${T.ax}; font-size:11px; font-variant-numeric:tabular-nums; }
        .lbl { font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; }
        .tip { position:absolute; pointer-events:none; background:rgba(16,18,22,.96); border:1px solid rgba(255,255,255,.16); border-radius:8px;
               padding:8px 10px; font-size:12px; color:#eee; min-width:200px; max-width:300px; display:none; z-index:5; box-shadow:0 6px 20px rgba(0,0,0,.45); }
        .tip .t { color:#aab; margin-bottom:4px; }
        ${T.glas ? `.tip, .pop { background:rgba(11,42,71,.62) !important; backdrop-filter:blur(12px) saturate(1.3); -webkit-backdrop-filter:blur(12px) saturate(1.3);
          border:1px solid rgba(191,230,255,.28) !important; box-shadow:0 10px 30px rgba(0,8,20,.55), inset 0 1px 0 rgba(255,255,255,.18) !important; border-radius:12px !important; }
          .tip .t, .tip .n { color:rgba(214,236,255,.7) !important; } .tip .r i { color:rgba(214,236,255,.82) !important; }
          .sim button { background:linear-gradient(180deg, rgba(255,255,255,.12), rgba(255,255,255,.03)); border-color:rgba(191,230,255,.25); box-shadow:inset 0 1px 0 rgba(255,255,255,.15); }
          .nav button { background:linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.02)); border-color:rgba(191,230,255,.22); box-shadow:inset 0 1px 0 rgba(255,255,255,.12); }` : ""}
        .tip .r { display:flex; justify-content:space-between; gap:14px; }
        .tip .r i { font-style:normal; display:inline-flex; align-items:center; gap:6px; color:#bbc; }
        .tip .r b { font-weight:500; font-variant-numeric:tabular-nums; white-space:nowrap; }
        .tip .r.hl b, .tip .r.hl i { color:#fff; font-weight:600; }
        .tip .s { border-top:1px solid rgba(255,255,255,.14); margin-top:5px; padding-top:5px; }
        .tip .n { color:#99a; font-size:11px; }
        .pop { position:absolute; top:6px; width:300px; max-width:calc(100% - 12px); max-height:calc(100% - 12px); overflow:auto; z-index:6;
               background:${T.surf}; border:1px solid ${T.bar}; border-radius:10px; padding:10px 12px; box-shadow:0 10px 30px rgba(0,0,0,.5);
               color:${T.lbl}; font-size:12px; }
        .pop .ph { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:2px; }
        .pop .ph b { font-size:13px; font-weight:600; }
        .pop button { background:none; border:0; color:${T.ax2}; font-size:18px; line-height:1; cursor:pointer; padding:0 2px; }
        .pop .ps { color:${T.ax2}; margin-bottom:8px; }
        .pop .ps.buy { color:${T.lbl}; font-size:13px; margin-bottom:4px; }
        .pop .ps.buy b { font-weight:600; }
        .pop .row { display:grid; grid-template-columns: minmax(0,1fr) 70px 58px; gap:8px; align-items:center; padding:2px 0; }
        .pop .row.child { padding-left:12px; color:${T.ax2}; }
        .pop .row span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .pop .row i { display:block; height:6px; border-radius:3px; background:${T.bar}; opacity:.85; }
        .pop .row.rest i { background:${T.ax}; }
        .pop .row b { text-align:right; font-weight:500; font-variant-numeric:tabular-nums; }
        .pop .row.bat { grid-template-columns: minmax(0,1fr) 56px 82px; }
        .pop .row .dot { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:6px; vertical-align:0; opacity:1; }
        .pop .sec { color:${T.ax2}; margin:8px 0 2px; border-top:1px solid ${T.grid}; padding-top:6px; }
        .pop .note { color:${T.ax2}; margin-top:6px; }
        .pop .note.warn { margin:0 0 6px; font-size:11px; font-style:italic; }
        .sim { border-top:1px solid ${T.grid}; margin:6px 4px 0; padding-top:8px; max-width:680px; color:${T.lbl}; font-size:13px; container-type:inline-size;
               --switch-checked-color:${T.accent}; --switch-checked-button-color:${T.accent}; --switch-checked-track-color:${T.accent}; }
        .sim-head { display:flex; align-items:center; gap:10px; font-weight:500; }
        .sim-hint { color:${T.ax2}; font-size:12px; margin:4px 0 6px; }
        .row2 { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,3fr) auto; gap:4px 10px; align-items:center; margin:4px 0; }
        .row2 input[type=range] { width:100%; min-width:0; margin:0; accent-color:${T.accent}; }
        .row2 .val { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; color:${T.ax2}; }
        @container (max-width: 480px) { .row2 { grid-template-columns:1fr auto; margin:8px 0; } .row2 input[type=range] { grid-column:1 / -1; grid-row:2; } }
        .rows.disabled { opacity:.45; pointer-events:none; }
        .buttons { display:flex; gap:8px; justify-content:flex-end; margin-top:8px; flex-wrap:wrap; }
        .sim button { font:inherit; font-size:12px; padding:5px 12px; border-radius:7px; border:1px solid ${T.grid}; background:rgba(255,255,255,.04); color:${T.ax2}; cursor:pointer; }
        .sim button:hover:not(:disabled) { color:${T.lbl}; border-color:${T.ax}; }
        .sim button.primary { border-color:${T.accent}; color:${T.lbl}; background:${T.accent}22; }
        .sim button:disabled { opacity:.35; cursor:default; }
        .estimate { margin:4px 0 8px; color:${T.ax2}; }
        .estimate .big { font-weight:600; color:${T.lbl}; font-variant-numeric:tabular-nums; }
        .estimate .note { font-size:12px; margin-top:2px; padding:2px 6px; margin-left:-6px; border-radius:6px; }
        .estimate .note.flash { animation: pa-flash 1.6s ease-out; }
        @keyframes pa-flash { 0%, 35% { background:${T.accent}55; color:${T.lbl}; } 100% { background:transparent; } }
      </style>
      <ha-card>
        <div class="head"><b${T.glass ? ' class="glass"' : ""}></b><div class="nowtxt"></div><div class="nav"><button class="ar prev" title="${t.day_back}">‹</button><button class="when" title="${t.to_now}"></button><button class="ar next" title="${t.day_fwd}">›</button><button class="simbtn" hidden>${t.simulation} ▾</button></div><div class="legend"></div></div>
        <div class="msg"></div>
        <div class="chart"><div class="ax" style="padding:40px 12px;text-align:center;color:${T.ax2}">${t.loading}</div></div>
        <div class="sim" hidden>
          <div class="sim-head"><ha-switch class="sim-switch"></ha-switch><span>${t.simulation}</span></div>
          <div class="sim-hint">${t.sim_hint}</div>
          <div class="estimate"></div>
          <div class="rows disabled"></div>
          <div class="buttons">
            <button class="optimize" title="${t.optimize_title}">${t.optimize}</button>
            <button class="reset" disabled>${t.reset}</button>
            <button class="apply primary" disabled>${t.apply}</button>
          </div>
        </div>
      </ha-card>`;
    this.shadowRoot.querySelector(".head b").textContent = this._cfg.title ?? t.title;
    this._chartEl = this.shadowRoot.querySelector(".chart");
    if (this._ro) this._ro.observe(this._chartEl);
    this._seen = {};
    this._built = true;
    const nav = this.shadowRoot.querySelector(".nav");
    nav.querySelector(".prev").onclick = () => this._page(-1);
    nav.querySelector(".next").onclick = () => this._page(1);
    nav.querySelector(".when").onclick = () => this._page(0);
    this._updateNav();
  }

  // ---------- Blättern: tageweise zurück (wie im Wattrio Energy Graph), 0 = jetzt ----------
  _page(d) {
    const off = d === 0 ? 0 : Math.min(0, (this._off || 0) + d);
    if (off === (this._off || 0)) return;
    this._off = off;
    this._hist = null; this._x = null; this._act = null; this._act2 = null;
    if (this._hideTip) this._hideTip();
    this._closeHour();
    this._updateNav();
    if (off) this._loadDay();
    this._loadExtra();
    this._update();
  }

  _updateNav() {
    const nav = this.shadowRoot && this.shadowRoot.querySelector(".nav");
    if (!nav) return;
    const t = this._t(), off = this._off || 0;
    nav.querySelector(".when").textContent = off === 0 ? t.today : off === -1 ? t.yesterday
      : new Date(this._day(off).t0 * 1000).toLocaleDateString(this._loc(), { weekday: "short", day: "2-digit", month: "2-digit", timeZone: this._tz() });
    nav.querySelector(".next").disabled = off === 0;
    nav.querySelector(".when").disabled = off === 0;
    // Ohne Verlauf an diesem Tag gibt es davor erst recht keinen
    nav.querySelector(".prev").disabled = !!(off && this._hist && this._hist.off === off && !this._hist.has);
    // Simulator und Optimieren gelten nur für jetzt
    if (this._sim) {
      this.shadowRoot.querySelector(".simbtn").hidden = !!off;
      this.shadowRoot.querySelector(".sim").hidden = !!off || !this._simOpen;
    }
  }

  // Kalendertag off Tage vor heute, 0–24 Uhr in der Zeitzone von HA (Sommerzeit-Tage haben 23 oder 25 Stunden)
  _day(off) {
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: this._tz(), hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    const wall = (t) => { const p = fmt.formatToParts(new Date(t * 1000)).reduce((o, x) => ((o[x.type] = x.value), o), {}); return (+p.hour) * 3600 + (+p.minute) * 60 + (+p.second); };
    const midnight = (t) => {
      let m = t - wall(t);
      const w = wall(m); // an Umstelltagen liegt m eine Stunde daneben
      if (w) m -= w > 43200 ? w - 86400 : w;
      return m;
    };
    const t0 = midnight(midnight(Math.floor(Date.now() / 1000)) + off * 86400 + 12 * 3600);
    return { t0, t1: midnight(t0 + 36 * 3600) };
  }

  // Preise und Schwellen eines vergangenen Tags aus dem Verlauf – so, wie BSFAI sie damals hatte
  async _loadDay() {
    const off = this._off, st = this._state(), hass = this._hass;
    if (!off || !st || !hass) return;
    const ents = st.attributes.entities || {}, L = st.attributes.ladder || {};
    const { t0, t1 } = this._day(off), step = 900, n = Math.round((t1 - t0) / step);
    const ids = { p: ents.price_now, valley: ents.current_valley_threshold, peak: ents.current_peak_threshold,
      effective: ents.effective_discharge_threshold, very_cheap: ents.very_cheap_price, very_expensive: ents.very_expensive_threshold,
      avg: ents.economics_average_battery_charge_price, avg2: ents.avg_charge_price };
    const H = { off, t0, step, n, has: false, missing: !ids.p };
    if (ids.p) {
      try {
        const hi = await hass.callWS({ type: "history/history_during_period", start_time: new Date(t0 * 1000).toISOString(), end_time: new Date(t1 * 1000).toISOString(),
          entity_ids: [...new Set(Object.values(ids).filter(Boolean))], minimal_response: true, no_attributes: true, significant_changes_only: false });
        // in Währung/kWh wie die Leiter – falls ein Sensor in ct/kWh zählt
        const series = (id) => {
          if (!id) return [];
          const u = String(hass.states[id]?.attributes?.unit_of_measurement || ""), f = /^(ct|rp|p\/|¢)/i.test(u) ? 0.01 : 1;
          return ((hi && hi[id]) || []).map((e) => [e.lu != null ? e.lu : Date.parse(e.last_updated) / 1000, parseFloat(e.s != null ? e.s : e.state) * f]);
        };
        // Wert zur Mitte jeder Viertelstunde; „nicht verfügbar“ zählt nicht, dann gilt der Wert davor
        const perSlot = (id) => {
          const pts = series(id), out = new Array(n).fill(null);
          let j = 0, cur = null;
          for (let i = 0; i < n; i++) {
            const mid = t0 + i * step + step / 2;
            while (j < pts.length && pts[j][0] <= mid) { if (isFinite(pts[j][1])) cur = pts[j][1]; j++; }
            out[i] = cur;
          }
          return out;
        };
        const p = perSlot(ids.p);
        if (p.some((v) => v != null)) {
          const last = (id) => { const a = series(id).filter((x) => isFinite(x[1])); return a.length ? a[a.length - 1][1] : 0; };
          const vc = last(ids.very_cheap), vx = last(ids.very_expensive);
          // Lücken in den Schwellen mit dem Nachbarwert füllen; fehlen sie ganz, mit den heutigen Reglern nachrechnen
          const fill = (a) => { let c = a.find((v) => v != null) ?? null; return a.map((v) => (v != null ? (c = v) : c)); };
          let valley = fill(perSlot(ids.valley)), peak = fill(perSlot(ids.peak)), effective = fill(perSlot(ids.effective));
          if ([valley, peak, effective].some((a) => a[0] == null)) {
            const known = p.filter((v) => v != null);
            const calc = paLadder(known, { valley_factor: L.valley_factor ?? 0.85, peak_factor: L.peak_factor ?? 1.35, margin_pct: L.margin_pct ?? 0,
              very_cheap: vc, very_expensive: vx, expensive_threshold: L.expensive_threshold, avg_charge_price: L.avg_charge_price, feed_in: L.feed_in });
            const pad = (a) => new Array(n - a.length).fill(null).concat(a);
            if (valley[0] == null) valley = pad(calc.valley);
            if (peak[0] == null) peak = pad(calc.peak);
            if (effective[0] == null) effective = pad(calc.effective);
          }
          // Viertelstunden ohne Preis (vor dem ersten Wert im Verlauf) bleiben leer
          const gap = (a) => a.map((v, i) => (p[i] == null ? null : v));
          valley = gap(valley); peak = gap(peak); effective = gap(effective);
          const cls = p.map((pr, i) => (pr == null ? "-" : vc > 0 && pr <= vc ? "b" : pr <= valley[i] ? "l" : vx > 0 && pr >= vx ? "x"
            : pr >= peak[i] ? "p" : pr >= effective[i] ? "h" : "m")).join("");
          // Ø Ladepreis von damals für „Akku-Strom kostet“ und „Entladen bringt“ im Tooltip
          let avgs = perSlot(ids.avg);
          if (!avgs.some((v) => v != null)) avgs = perSlot(ids.avg2);
          avgs = avgs.some((v) => v != null) ? gap(fill(avgs)) : null;
          Object.assign(H, { has: true, p, valley, peak, effective, cls, very_cheap: vc, very_expensive: vx, avgs });
        }
      } catch (e) { console.warn("smartflow-preisampel: Verlauf", e); }
    }
    if (this._off !== off) return;
    this._hist = H;
    this._updateNav();
    this._update();
  }

  _message(text, kind) {
    const box = this.shadowRoot.querySelector(".msg");
    box.innerHTML = text ? `<div class="${kind}"></div>` : "";
    if (text) box.firstChild.textContent = text;
  }

  // Die Waehrung ist ein Attribut und landet in innerHTML: nur Drei-Buchstaben-Codes durchlassen
  _currency(c) { return typeof c === "string" && /^[A-Z]{3}$/.test(c) ? c : ""; }

  _unit(value) {
    const currency = this._currency(value), minor = PA_MINOR[currency];
    return minor ? { label: `${minor}/kWh`, short: minor, factor: 100, digits: 1 } : { label: `${currency}/kWh`, short: currency, factor: 1, digits: 3 };
  }

  /* Die sichtbare Leiter: echt oder simuliert */
  _view() {
    if (this._off) {
      const H = this._hist;
      if (!H || !H.has) return null;
      const L = this._state()?.attributes?.ladder || {}, cur = L.currency || this._hass.config?.currency;
      const eff = typeof L.efficiency === "number" && L.efficiency > 0 ? L.efficiency : null;
      return { p: H.p, valley: H.valley, peak: H.peak, effective: H.effective, cls: H.cls, very_cheap: H.very_cheap, very_expensive: H.very_expensive, sim: false,
        n: H.n, t0: H.t0 * 1000, step: H.step * 1000, unit: this._unit(cur), nowIndex: H.n - 1, currency: cur, avg: null, eff, costOut: null, avgs: H.avgs, past: true };
    }
    const L = this._state()?.attributes?.ladder;
    if (!L || !L.n) return null;
    const unit = this._unit(L.currency);
    let v = { p: L.p, valley: L.valley, peak: L.peak, effective: L.effective, cls: L.cls, very_cheap: L.very_cheap, very_expensive: L.very_expensive, sim: false };
    if (this._sim && this._sim.on) {
      const s = {
        valley_factor: 1 - this._sim.discount / 100, peak_factor: 1 + this._sim.markup / 100, margin_pct: this._sim.margin,
        very_cheap: this._sim.very_cheap, very_expensive: this._sim.very_expensive ?? 0,
        expensive_threshold: L.expensive_threshold, avg_charge_price: L.avg_charge_price, feed_in: L.feed_in,
      };
      v = { p: L.p, ...paLadder(L.p, s), very_cheap: s.very_cheap, very_expensive: s.very_expensive, sim: !!this._sim.touched };
    }
    const t0 = Date.parse(L.start), step = (L.step_min || 15) * 60000;
    const nowIndex = Math.min(L.n - 1, Math.max(-1, Math.floor((Date.now() - t0) / step)));
    const avg = typeof L.avg_charge_price === "number" ? L.avg_charge_price : null;
    const eff = typeof L.efficiency === "number" && L.efficiency > 0 ? L.efficiency : null;
    // Mit show_stored_cost zählt, was der Akku-Inhalt gekostet hat – auch für Ersparnis und Optimieren; sonst der Ø Ladepreis von BSFAI
    const stock = this._cfg.show_stored_cost && this._stock && this._stock.avg !== null ? this._stock : null;
    const paid = stock ? stock.avg : avg;
    const costOut = paid === null ? null : paid / (eff || 1);
    return { ...v, n: L.n, t0, step, unit, nowIndex, currency: L.currency, avg, eff, costOut, stock };
  }

  _update() {
    if (!this._built || !this._hass) return;
    const t = this._t(), st = this._state();
    for (const id of this._watched()) this._seen[id] = this._hass.states[id];
    if (!st) { this._message(`${t.no_entity}: ${this._cfg.entity}`, "warn"); return; }
    if (st.state === "unavailable" || !st.attributes?.ladder) { this._message(t.unavailable, "warn"); return; }
    const V = this._view();
    if (this._off) {
      // Vergangener Tag: nur Grafik; solange er lädt, bleibt das alte Bild blass stehen
      const H = this._hist;
      this._chartEl.classList.toggle("wait", !H);
      if (!H) return;
      this._message(V ? "" : H.missing ? t.past_old : t.past_none, "info");
      if (!V) { this.shadowRoot.querySelector(".nowtxt").textContent = ""; this._chartEl.innerHTML = ""; this._svg = null; return; }
      this._V = V;
      this._nowText(V);
      this._renderLegend(V);
      this._draw(V);
      return;
    }
    this._chartEl.classList.remove("wait");
    if (!V) { this._message(t.no_prices, "info"); return; }
    if (this._applyError && !this._applying) this._message(this._applyError, "warn");
    else if (!this._applied && !this._applying) this._message((st.attributes.selftest || {}).status === "mismatch" ? t.mismatch : "", "warn");
    this._syncSimulatorFromReal(false);
    if (this._sim) this._markDirty();
    this._V = V;
    this._nowText(V);
    this._renderEstimate(V);
    this._renderLegend(V);
    this._draw(V);
  }

  _nowText(V) {
    const t = this._t(), T = this._T, box = this.shadowRoot.querySelector(".nowtxt");
    box.textContent = "";
    if (V.nowIndex < 0 || V.past) return;
    const k = V.cls[V.nowIndex];
    const lv = document.createElement("span"); lv.className = "lv"; lv.style.color = T.cls[k];
    lv.textContent = `${t.classes[k]} · ${this._fmtP(V.p[V.nowIndex], V.unit)}`;
    const parts = [`${t.now}: `, lv];
    const span = (cls, title, ...c) => { const e = document.createElement("span"); e.className = cls; e.title = title; e.append(...c); return e; };
    const bold = (text, color) => { const e = document.createElement("span"); e.className = "lv"; e.style.color = color; e.textContent = text; return e; };
    if (V.stock) {
      const loss = V.eff ? `, ${t.stored_loss(this._fmtP(V.costOut, V.unit))}` : "";
      parts.push(" · ", V.stock.empty ? span("stored", t.stored_title, t.stored_empty) : span("stored", t.stored_title, `${t.stored} `, bold(this._fmtP(V.stock.avg, V.unit), T.lbl), loss));
    // Fehlen die Daten dafür, sagt es die Karte nur, wenn jemand die Anzeige selbst eingeschaltet hat
    } else if (this._stockAsked && this._stock !== undefined) parts.push(" · ", span("stored", t.stored_none_title, t.stored_none));
    if (V.costOut !== null && !(V.stock && V.stock.empty)) {
      const m = V.p[V.nowIndex] - V.costOut, val = bold(this._fmtSigned(m, V.unit), m >= 0 ? T.cls.l : T.cls.p);
      parts.push(" · ", V.stock ? span("keep", t.pays_title, `${m >= 0 ? t.pays : t.pays_not} `, val) : span("keep", t.margin_now_title, `${t.margin_now} `, val));
    }
    if (V.sim) parts.push(` · ${t.simulation}`);
    box.append(...parts);
  }

  // ---------- Legende (antippbar: blendet aus und ein) ----------
  _renderLegend(V) {
    const T = this._T, t = this._t(), box = this.shadowRoot.querySelector(".legend");
    const items = [];
    const counts = {};
    for (const k of V.cls) counts[k] = (counts[k] || 0) + 1;
    const groups = [];
    PA_CLASS_ORDER.forEach((k) => {
      if (!counts[k]) return;
      const gr = groups.find((x) => x.c === T.cls[k]);
      if (gr) gr.names.push(t.classes[k]); else groups.push({ c: T.cls[k], names: [t.classes[k]] });
    });
    groups.forEach((gr) => items.push({ key: "col_" + gr.c, sw: `<i class="sw" style="background:${gr.c}"></i>`, label: gr.names.join(" · ") }));
    items.push(null);
    for (const k of PA_LINES) {
      if ((k === "very_cheap" || k === "very_expensive") && !(V[k] > 0)) continue;
      items.push({ key: k, sw: `<i class="sw dash" style="border-color:${T.line[k]}"></i>`, label: t.short[k], title: t[k] });
    }
    if (V.stock && !V.stock.empty) {
      items.push({ key: "stock", sw: `<i class="sw ln" style="background:${T.line.stock}"></i>`, label: t.stock_line, title: t.stock_line_title });
      if (V.eff) items.push({ key: "stock_loss", sw: `<i class="sw dash" style="border-color:${T.line.stock}"></i>`, label: t.stock_loss_line, title: t.stock_loss_title });
    }
    if (this._cfg.show_history && this._act) {
      items.push(null);
      const ks = ["c", "d", "i"].filter((k) => this._act.states.includes(k));
      if (ks.length) items.push({ key: "act", sw: `<span style="font-weight:600;color:${T.lbl}">${t.did}</span>` + ks.map((k) => `<i class="sw" style="background:${T.act[k]};margin-left:4px"></i>${t.act[k]}`).join(" "), label: "" });
    }
    const src = this._src;
    if (src && this._x) {
      if (src.batteries.length || src.grid || src.pv) items.push(null);
      src.batteries.forEach((b, i) => items.push({ key: "bat" + i, sw: `<i class="sw ln" style="background:${T.bats[i % T.bats.length]}"></i>`, label: b.name }));
      if (src.grid) items.push({ key: "grid", sw: `<i class="sw" style="border:1.6px solid ${T.bar}"></i>`, label: t.grid });
      if (src.pv) items.push({ key: "pv", sw: `<i class="sw" style="background:${T.pv}55;border-top:2px solid ${T.pv}"></i>`, label: t.pv });
    }
    const sig = JSON.stringify(items.map((x) => x && x.key + x.label + (this._hidden.has(x.key) ? 0 : 1)));
    if (sig === this._legendSig) return;
    this._legendSig = sig;
    box.innerHTML = "";
    items.forEach((it, i) => {
      if (!it) return;
      const el = document.createElement("span");
      if (this._hidden.has(it.key)) el.classList.add("off");
      el.innerHTML = it.sw;
      if (it.title) el.title = it.title;
      el.appendChild(document.createTextNode(it.label));
      el.addEventListener("click", () => { if (this._hidden.has(it.key)) this._hidden.delete(it.key); else this._hidden.add(it.key); this._update(); });
      box.appendChild(el);
    });
  }

  // ---------- Wattrio: Akkus, PV, Netzbezug, Verbraucher ----------
  async _resolve() {
    const hass = this._hass, t = this._t();
    const r = { batteries: [], pv: null, grid_import: null, grid_power: null, grid: null, wattrio: null };
    if (this._cfg.wattrio === true) {
      try {
        const msg = { type: "energiefluss/config" };
        if (this._cfg.wattrio_entry_id) msg.entry_id = this._cfg.wattrio_entry_id;
        const inst = (await hass.callWS(msg)).instance || {};
        r.wattrio = inst.title || "Wattrio";
        r.batteries = (inst.batteries || []).filter((b) => b.soc).map((b) => ({ entity: b.soc, name: b.name, power: b.power || null }));
        r.pv = inst.entities && inst.entities.solar_power ? [inst.entities.solar_power] : null;
        r.grid_import = (inst.grid && inst.grid.import_today) || null;
      } catch (e) { /* Wattrio nicht installiert: nur BSFAI */ }
    }
    // Standard: alles aus BSFAI. Der Akku, den BSFAI steuert (Ladestand und AC-Leistung, + = Entladen wie in BSFAI),
    // Netzleistung und PV-Leistung wie in BSFAI eingestellt. Akku 2 kommt als eigener Streifen dazu.
    const ents = this._state()?.attributes?.entities || {}, c = this._cfg;
    const fn = (e) => (e && hass.states[e] && hass.states[e].attributes.friendly_name) || null;
    if (!r.wattrio) {
      if (ents.soc) {
        const nm = c.battery_name || (fn(ents.soc) || "").replace(/[\s_-]*(soc|ladezustand|state of charge|ladestand|laadstatus|état de charge)\s*$/i, "").replace(/_/g, " ").trim() || t.bsfai_soc;
        r.batteries = [{ entity: ents.soc, name: nm, power: c.battery_power || ents.battery_power || null, sign: -1 }];
      }
      // Netz wie in BSFAI: Netzleistungen mit Vorzeichen (+ Bezug, Summe) oder eigene Bezugssensoren.
      // Mehrere Sensoren (Energiebereiche in BSFAI 6) werden addiert.
      const list = (v) => [].concat(v || []).filter((x) => typeof x === "string" && x);
      const gp = list(c.grid_power).length ? list(c.grid_power) : list(ents.grid_power);
      r.grid_power = gp.length ? gp : list(ents.grid_import).length ? list(ents.grid_import) : null;
      r.grid_signed = gp.length > 0;
      const pv = list(c.pv_power).length ? list(c.pv_power) : list(ents.pv);
      r.pv = pv.length ? pv : null;
    }
    // Zusätzliche Ladestand-Linien, die der Nutzer selbst einträgt (Editor: ein Sensor; YAML: soc_lines als Liste)
    const extras = [].concat(c.soc_lines || []).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x && x.entity);
    const ex = c.extra_soc || c.second_soc;
    if (ex && !extras.some((x) => x.entity === ex)) extras.push({ entity: ex, name: c.extra_soc_name || c.second_name });
    for (const x of extras) if (!r.batteries.some((b) => b.entity === x.entity)) r.batteries.push({ entity: x.entity, name: x.name || null, power: null });
    r.grid = r.grid_import || r.grid_power;
    r.batteries.forEach((b) => { b.name = b.name || fn(b.entity) || b.entity; b.sign = b.sign || 1; });
    return r;
  }

  async _loadExtra() {
    if (this._loadingX || !this._hass || !this._built) return;
    const st = this._state(), L = st?.attributes?.ladder, off = this._off || 0;
    if (!st || (!off && (!L || !L.n))) return;
    this._loadingX = true;
    try {
      const hass = this._hass, ents = st.attributes.entities || {};
      // jetzt: Zeitraum der Leiter; zurückgeblättert: der ganze Tag, „jetzt“ ist dann sein Ende
      const D = off ? this._day(off) : null, step = off ? 900 : (L.step_min || 15) * 60;
      const t0 = off ? D.t0 : Date.parse(L.start) / 1000, now = off ? Math.min(Date.now() / 1000, D.t1) : Date.now() / 1000;
      const n = off ? Math.round((D.t1 - D.t0) / step) : L.n;
      const iso = (s) => new Date(s * 1000).toISOString();
      const rng = { start_time: iso(t0), end_time: iso(now) };
      // BSFAI findet ein direkt angebundenes Gerät erst nach dem Start – kommen Sensoren dazu, Quellen neu bestimmen
      const srcKey = JSON.stringify(ents);
      if (!this._src || this._srcKey !== srcKey) { this._src = await this._resolve(); this._srcKey = srcKey; }
      const src = this._src;
      const bsfaiIds = this._cfg.show_history ? [ents.ai_status, ents.decision_reason, ents.soc].filter(Boolean) : [];
      const hid = [...new Set(bsfaiIds.concat(src.batteries.map((b) => b.entity)))];
      const b2 = this._cfg.show_history ? this._second() : null;
      const b2ids = b2 ? [b2.charge, b2.discharge].filter(Boolean) : [];
      const [hi, gs, pvs, s2] = await Promise.all([
        hid.length ? hass.callWS({ type: "history/history_during_period", start_time: iso(t0 - 6 * 3600), end_time: rng.end_time, entity_ids: hid,
          minimal_response: true, no_attributes: true, significant_changes_only: false }).catch(() => ({})) : {},
        src.grid_import ? hass.callWS({ type: "recorder/statistics_during_period", ...rng, statistic_ids: [src.grid_import], period: "hour", types: ["change", "state"] }).catch(() => ({}))
          : src.grid_power ? hass.callWS({ type: "recorder/statistics_during_period", start_time: iso(Math.floor(t0 / 3600) * 3600), end_time: rng.end_time, statistic_ids: src.grid_power, period: "5minute", types: ["mean"] }).catch(() => ({})) : {},
        src.pv ? this._loadPv(src.pv, rng) : [],
        b2ids.length ? hass.callWS({ type: "recorder/statistics_during_period", ...rng, statistic_ids: b2ids, period: "5minute", types: ["mean"] }).catch(() => ({})) : {},
      ]);
      const pts = (id) => ((hi && hi[id]) || []).map((e) => ({ t: e.lu != null ? e.lu : Date.parse(e.last_updated) / 1000, s: e.s != null ? e.s : e.state })).filter((p) => isFinite(p.t));
      const series = {};
      for (const b of src.batteries) series[b.entity] = pts(b.entity).map((p) => [p.t, parseFloat(p.s)]);
      if (src.pv) series.__pv = pvs;
      const toSec = (x) => { const n = typeof x === "number" ? x : Date.parse(x); return n > 1e11 ? n / 1000 : n; };
      let BZ;
      if (src.grid_import) BZ = ((gs && gs[src.grid_import]) || []).map((q) => ({ t: toSec(q.start), v: q.change != null ? Math.max(0, q.change) : null, state: q.state }))
        .filter((b) => b.v != null && b.t >= t0);
      else {
        // Bezug je Stunde aus der Netzleistung: Sensoren je 5 Minuten addieren, dann nur der positive Teil
        // (Einspeisung zählt nicht dagegen)
        const net = new Map(), hours = new Map();
        for (const id of src.grid_power || []) {
          const kw = this._kw(id);
          for (const q of (gs && gs[id]) || []) {
            if (q.mean == null) continue;
            const t5 = toSec(q.start);
            net.set(t5, (net.get(t5) || 0) + q.mean * kw);
          }
        }
        for (const [t5, v] of net) {
          const h = Math.floor(t5 / 3600) * 3600;
          hours.set(h, (hours.get(h) || 0) + Math.max(0, v) / 12);
        }
        BZ = [...hours].sort((a, z) => a[0] - z[0]).map(([h, v]) => ({ t: h, v, partial: h + 3600 > now })).filter((b) => b.t + 3600 > t0);
      }
      this._x = { series, BZ };
      // Verlauf: was BSFAI je Viertelstunde getan hat (Zustand zur Mitte des Abschnitts)
      if (ents.ai_status && this._cfg.show_history) {
        const status = pts(ents.ai_status), reason = ents.decision_reason ? pts(ents.decision_reason) : [], soc = ents.soc ? pts(ents.soc) : [];
        const rs = ents.decision_reason && hass.states[ents.decision_reason];
        const label = (raw) => {
          if (!raw || raw === "unknown" || raw === "unavailable") return "";
          try { return rs && hass.formatEntityState ? hass.formatEntityState(rs, raw) : raw; } catch (e) { return raw; }
        };
        const at = (list, when) => { let f = null; for (const p of list) { if (p.t <= when) f = p; else break; } return f; };
        const states = [], reasons = [], socs = [];
        for (let i = 0; i < n; i++) {
          const mid = t0 + i * step + step / 2;
          if (mid > now) { states.push(null); reasons.push(""); socs.push(null); continue; }
          const s = at(status, mid); states.push(s ? (PA_AI_ACT[s.s] || "-") : "-");
          const r = at(reason, mid); reasons.push(r ? label(r.s) : "");
          const c = at(soc, mid); const v = c ? parseFloat(c.s) : NaN; socs.push(isNaN(v) ? null : v);
        }
        this._act = { states, reasons, soc: socs };
      }
      // Akku 2 je Viertelstunde: mittlere Lade- und Entladeleistung aus der 5-Minuten-Statistik
      this._act2 = null;
      if (b2ids.length) {
        const per = (id) => {
          const out = new Array(n).fill(null), cnt = new Array(n).fill(0);
          if (!id) return out;
          const k = this._kw(id) * 1000;
          for (const q of (s2 && s2[id]) || []) {
            const st0 = toSec(q.start), i = Math.floor((st0 - t0) / step);
            if (i < 0 || i >= n || q.mean == null) continue;
            out[i] = (out[i] || 0) + Math.max(0, q.mean) * k; cnt[i] += 1;
          }
          return out.map((v, i) => (cnt[i] ? v / cnt[i] : null));
        };
        const ch = per(b2.charge), dis = per(b2.discharge);
        const states = ch.map((c, i) => (c == null && dis[i] == null ? null : (c || 0) >= 50 && (c || 0) >= (dis[i] || 0) ? "c" : (dis[i] || 0) >= 50 ? "d" : "i"));
        if (states.some((x) => x)) this._act2 = { name: b2.name, states, ch, dis };
      }
    } catch (e) {
      console.warn("smartflow-preisampel:", e);
    }
    this._loadingX = false;
    // Während des Ladens weitergeblättert: das Ergebnis gehört zum falschen Tag
    if ((this._off || 0) !== off) { this._x = null; this._act = null; this._act2 = null; this._loadExtra(); return; }
    this._update();
  }

  // show_stored_cost (Standard an): Verlauf der letzten Tage laden und den Akku-Inhalt nachrechnen. Höchstens alle 15 Minuten,
  // weil es einige Tage 5-Minuten-Werte sind; beim Entladen ändert sich der Preis je kWh ohnehin nicht.
  async _loadStock() {
    if (!this._cfg.show_stored_cost || this._loadingStock || Date.now() - (this._stockAt || 0) < 14 * 60000) return;
    const hass = this._hass, a = this._state()?.attributes || {}, L = a.ladder, e = a.entities || {}, c = this._cfg;
    if (!L || !L.n) return;
    const list = (v) => [].concat(v || []).filter((x) => typeof x === "string" && x);
    const power = c.battery_power || e.battery_power, b2 = this._second();
    this._stockAt = Date.now();
    if (!e.soc || !power || !e.price_now) { this._stock = null; return; }
    this._loadingStock = true;
    try {
      const gp = list(c.grid_power).length ? list(c.grid_power) : list(e.grid_power), gi = gp.length ? [] : list(e.grid_import);
      const pv = list(c.pv_power).length ? list(c.pv_power) : list(e.pv);
      const now = Date.now() / 1000, from = Math.floor((now - PA_STOCK_DAYS * 86400) / 300) * 300;
      const rng = { start_time: new Date(from * 1000).toISOString(), end_time: new Date(now * 1000).toISOString() };
      const ids = [...new Set([power, ...gp, ...gi, ...pv, b2?.charge, b2?.discharge].filter(Boolean))];
      const [st, hi] = await Promise.all([
        hass.callWS({ type: "recorder/statistics_during_period", ...rng, statistic_ids: ids, period: "5minute", types: ["mean"] }),
        hass.callWS({ type: "history/history_during_period", ...rng, entity_ids: [e.soc, e.price_now], minimal_response: true, no_attributes: true, significant_changes_only: false }),
      ]);
      const toSec = (x) => { const n = typeof x === "number" ? x : Date.parse(x); return n > 1e11 ? n / 1000 : n; };
      // letzter gültiger Wert zum Zeitpunkt t; die Zeitpunkte kommen aufsteigend
      const at = (pts) => { let j = 0, cur = null; return (t) => { while (j < pts.length && pts[j][0] <= t) cur = pts[j++][1]; return cur; }; };
      const pts = (id, f = 1) => ((hi && hi[id]) || []).map((x) => [x.lu != null ? x.lu : Date.parse(x.last_updated) / 1000, parseFloat(x.s != null ? x.s : x.state) * f]).filter((x) => isFinite(x[1]));
      const cent = /^(ct|rp|p\/|¢)/i.test(String(hass.states[e.price_now]?.attributes?.unit_of_measurement || "")) ? 0.01 : 1;
      const priceAt = at(pts(e.price_now, cent)), socAt = at(pts(e.soc));
      const slots = new Map();
      const put = (id, f) => { const k = this._kw(id) / 12; for (const q of (st && st[id]) || []) if (q.mean != null) { const t = toSec(q.start), o = slots.get(t) || { net: 0, imp: 0, pv: 0, bat: 0, ch2: 0, dis2: 0 }; f(o, q.mean * k); slots.set(t, o); } };
      put(power, (o, v) => { o.bat += v; }); // + = Entladen wie in BSFAI
      for (const id of gp) put(id, (o, v) => { o.net += v; });
      for (const id of gi) put(id, (o, v) => { o.imp += Math.max(0, v); });
      for (const id of pv) put(id, (o, v) => { o.pv += Math.max(0, v); });
      if (b2?.charge) put(b2.charge, (o, v) => { o.ch2 += Math.max(0, v); });
      if (b2?.discharge) put(b2.discharge, (o, v) => { o.dis2 += Math.max(0, v); });
      const grid = gp.length + gi.length > 0, feed = typeof L.feed_in === "number" ? L.feed_in : 0;
      const rows = [...slots].sort((x, z) => x[0] - z[0]).map(([t, o]) => {
        const ch = Math.max(0, -o.bat), price = priceAt(t + 150);
        if (!ch) return { t, ch, cost: 0 };
        if (price === null) return { t, ch, cost: null };
        const all = ch + o.ch2, dis = Math.max(0, o.bat) + o.dis2, imp = gp.length ? Math.max(0, o.net) : o.imp;
        // Ohne Netzsensor ist die Herkunft unbekannt: dann zählt alles als Netzstrom
        if (!grid) return { t, ch, cost: ch * price };
        const { pvToBat, gridToBat } = paSplit(imp, Math.max(0, -o.net), o.pv, all, dis);
        // Der Rest kam aus einem anderen Akku (Netzpreis) oder, ohne dessen Entladung, aus nicht gemessenem Überschuss
        const rest = Math.max(0, all - pvToBat - gridToBat), other = Math.min(rest, o.dis2);
        return { t, ch, cost: ch / all * ((gridToBat + other) * price + (pvToBat + rest - other) * feed) };
      });
      this._stock = paStock(rows, socAt, L.battery || {});
    } catch (err) { this._stock = null; console.warn("smartflow-preisampel: Akku-Inhalt", err); }
    this._loadingStock = false;
    this._update();
  }

  // PV in kW, mehrere Sensoren addiert (5-Minuten-Statistik; ohne Statistik der Verlauf eines einzelnen Sensors)
  async _loadPv(ids, rng) {
    const hass = this._hass, toSec = (x) => { const n = typeof x === "number" ? x : Date.parse(x); return n > 1e11 ? n / 1000 : n; };
    const sum = new Map();
    try {
      const st = await hass.callWS({ type: "recorder/statistics_during_period", ...rng, statistic_ids: ids, period: "5minute", types: ["mean"] });
      for (const id of ids) {
        const kw = this._kw(id);
        for (const q of (st && st[id]) || []) if (q.mean != null && isFinite(q.mean)) { const t = toSec(q.start) + 150; sum.set(t, (sum.get(t) || 0) + q.mean * kw); }
      }
    } catch (e) { /* ohne Statistik */ }
    if (!sum.size && ids.length === 1) {
      try {
        const id = ids[0], kw = this._kw(id);
        const hi = await hass.callWS({ type: "history/history_during_period", ...rng, entity_ids: [id], minimal_response: true, no_attributes: true });
        return ((hi && hi[id]) || []).map((e) => [e.lu != null ? e.lu : Date.parse(e.last_updated) / 1000, parseFloat(e.s != null ? e.s : e.state) * kw]).filter((x) => isFinite(x[0]));
      } catch (e) { return []; }
    }
    const out = [...sum].sort((a, z) => a[0] - z[0]);
    const cur = this._pvNow(ids);
    if (cur != null) out.push([Date.now() / 1000, cur]);
    return out;
  }
  _pvNow(ids) {
    let v = 0, any = false;
    for (const id of ids || []) { const x = this._stateNum(id); if (x != null) { v += x * this._kw(id); any = true; } }
    return any ? v : null;
  }
  _stateNum(id) { const s = this._hass && this._hass.states[id]; const v = s ? parseFloat(s.state) : NaN; return isFinite(v) ? v : null; }
  _kw(id) { const u = this._hass.states[id]?.attributes.unit_of_measurement; return u === "kW" ? 1 : u === "MW" ? 1000 : 0.001; }

  // ---------- Zeichnen ----------
  _draw(V) {
    const host = this._chartEl;
    if (!host) return;
    const W = host.clientWidth;
    if (!W) return;
    this._lastDraw = Date.now();
    const T = this._T, c = this._cfg, t = this._t(), tz = this._tz(), loc = this._loc();
    const vis = (k) => !this._hidden.has(k);
    const step = V.step / 1000, t0 = V.t0 / 1000, t1 = t0 + V.n * step, now = Date.now() / 1000, f = V.unit.factor;
    const src = this._src, XD = this._x;
    const act = c.show_history && this._act && vis("act") ? this._act : null;
    const bats = src && XD ? src.batteries : [];
    const act2 = c.show_history && this._act2 && vis("act") ? this._act2 : null;
    const H = c.height, stripH = c.show_history && this._act ? (this._act2 ? 26 : 17) : 0;
    // linker Rand: Platz für den Namen von Akku 2 am Verlaufsstreifen (bis 12 Zeichen)
    // Mit Akku 2 trägt der BSFAI-Streifen den Namen des BSFAI-Akkus, sonst „BSFAI“
    const cut = (s) => (s.length > 12 ? s.slice(0, 11) + "…" : s);
    const lab1 = cut((stripH && this._act2 && src && src.batteries && src.batteries[0] && src.batteries[0].name) || t.did);
    const lab2 = stripH && this._act2 ? Math.min(12, Math.max(this._act2.name.length, lab1.length)) : 0;
    const x0 = 44 + Math.max(0, lab2 - 7) * 5, x1 = W - (bats.length ? 40 : 10), y0 = 18, y1 = H - 26 - stripH;
    const X = (s) => x0 + (s - t0) / (t1 - t0) * (x1 - x0);
    const slotT = (i) => t0 + i * step;

    // Preisachse über Preise und sichtbare Schwellen
    const all = V.p.filter((v) => v != null).map((v) => v * f);
    for (const k of ["valley", "effective", "peak"]) if (vis(k)) V[k].forEach((v) => { if (v != null) all.push(v * f); });
    for (const k of ["very_cheap", "very_expensive"]) if (vis(k) && V[k] > 0) all.push(V[k] * f);
    // Blaue Linie: was der Strom gekostet hat, der jetzt im Akku steckt (Option show_stored_cost)
    const stock = V.stock && !V.stock.empty && vis("stock") ? V.stock.avg : null;
    if (stock !== null) all.push(stock * f);
    // Gestrichelt dazu: derselbe Preis mit Ladeverlusten – ab hier lohnt sich Entladen. Ohne bekannten Wirkungsgrad keine Linie
    const stockLoss = V.stock && !V.stock.empty && V.eff && vis("stock_loss") ? V.costOut : null;
    if (stockLoss !== null) all.push(stockLoss * f);
    const hi = Math.max(...all), lo = Math.min(0, ...all);
    const raw = (hi - lo) / 5, mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const pStep = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const pMax = Math.ceil(hi / pStep) * pStep + (hi % pStep === 0 ? pStep * 0.25 : 0), pMin = Math.floor(lo / pStep) * pStep;
    const Yp = (v) => y1 - (v * f - pMin) / (pMax - pMin) * (y1 - y0);
    const Ys = (v) => y1 - v / 100 * (y1 - y0);

    // Wattrio-Reihen im 5-Minuten-Raster
    const sample = (id) => {
      const arr = (XD && XD.series[id]) || [], out = [];
      let i = 0, cur = null;
      for (let s = t0; s <= Math.min(now, t1); s += 300) {
        while (i < arr.length && arr[i][0] <= s) { if (isFinite(arr[i][1])) cur = arr[i][1]; i++; }
        out.push({ t: s, v: cur });
      }
      if (now > t1) return out; // vergangener Tag: kein Live-Wert
      const lv = id === "__pv" ? this._pvNow(src && src.pv) : this._stateNum(id);
      out.push({ t: now, v: lv != null ? lv : cur });
      return out;
    };
    const SOC = bats.map((b) => sample(b.entity));
    const PV = src && src.pv && XD ? sample("__pv").map((p) => ({ t: p.t, v: p.v == null ? null : Math.max(0, p.v) })) : [];
    const BZx = XD ? XD.BZ.slice() : [];
    if (src && src.grid_import && BZx.length) {
      const last = BZx[BZx.length - 1], cur = this._stateNum(src.grid_import), h0 = last.t + 3600;
      if (cur != null && last.state != null && now >= h0 && now < h0 + 3600) BZx.push({ t: h0, v: cur >= last.state ? cur - last.state : cur, partial: true });
    }
    const eMax = Math.max(1, ...BZx.map((b) => b.v), ...PV.map((p) => p.v || 0));
    const Yb = (v) => y1 - v / eMax * (y1 - y0) * 0.3;

    host.innerHTML = "";
    const svg = this._el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, host);
    const uid = "pa" + Math.random().toString(36).slice(2, 8);
    const defs = this._el("defs", {}, svg);
    for (const k of PA_CLASS_ORDER) {
      const gr = this._el("linearGradient", { id: `${uid}-${k}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      this._el("stop", { offset: "0", "stop-color": T.cls[k], "stop-opacity": 0.55 }, gr);
      this._el("stop", { offset: "1", "stop-color": T.cls[k], "stop-opacity": 0.08 }, gr);
    }
    const pat = this._el("pattern", { id: `${uid}-hatch`, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    this._el("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: T.hatch, "stroke-width": 2 }, pat);
    if (T.glas || T.glassBars) {
      const lg = (id, stops, o = {}) => { const e = this._el("linearGradient", { id: `${uid}-${id}`, x1: 0, y1: 0, x2: o.x2 ?? 0, y2: o.y2 ?? 1 }, defs); stops.forEach(([off, c, op]) => this._el("stop", { offset: off, "stop-color": c, "stop-opacity": op }, e)); };
      lg("slab", [["0", "#ffffff", 0.16], ["0.5", "#ffffff", 0.05], ["1", "#ffffff", 0.03]]);
      lg("sheen", [["0", "#ffffff", 0.26], ["1", "#ffffff", 0]]);
      const rb = this._el("radialGradient", { id: `${uid}-ball`, cx: 0.35, cy: 0.3, r: 0.75 }, defs);
      [["0", "#ffffff", 0.55], ["0.55", "#ffffff", 0], ["1", "#000000", 0.25]].forEach(([off, c, op]) => this._el("stop", { offset: off, "stop-color": c, "stop-opacity": op }, rb));
    }
    // Glasplatte (wie die Kacheln der Wattrio-Glaskarte): Schatten, getönter Körper, matter Verlauf, Glanzkante
    const slab = (parent, x, y, w, h, colour, o = {}) => {
      const r = Math.max(0, Math.min(o.r ?? 7, h / 3, w / 2));
      if (o.shadow !== false) this._el("rect", { x: x + 1, y: y + 2.5, width: w, height: h, rx: r, fill: "#020a14", "fill-opacity": 0.32 }, parent);
      this._el("rect", { x, y, width: w, height: h, rx: r, fill: o.fill || colour, "fill-opacity": o.body ?? 0.1 }, parent);
      this._el("rect", { x, y, width: w, height: h, rx: r, fill: `url(#${uid}-slab)`, stroke: colour, "stroke-opacity": o.rim ?? 0.55, "stroke-width": 0.9 }, parent);
      if (w > 4) this._el("rect", { x: x + 1.5, y: y + 1.2, width: w - 3, height: Math.min(h * 0.42, 12), rx: Math.max(1, r - 1), fill: `url(#${uid}-sheen)` }, parent);
    };
    const g = this._el("g", {}, svg);

    // Raster und Achsen
    const dig = pStep < 1 ? (pStep < 0.1 ? 2 : 1) : 0;
    for (let v = pMin; v <= pMax + 1e-9; v += pStep) {
      const y = y1 - (v - pMin) / (pMax - pMin) * (y1 - y0);
      this._el("line", { x1: x0, x2: x1, y1: y, y2: y, stroke: T.grid }, g);
      this._txt(g, x0 - 6, y + 4, this._num(v, dig), { class: "ax", "text-anchor": "end" });
    }
    this._txt(g, x0 - 6, y0 - 6, V.unit.label, { class: "ax", "text-anchor": "end" });
    if (SOC.length) for (let v = 0; v <= 100; v += 25) this._txt(g, x1 + 6, Ys(v) + 4, v + " %", { class: "ax" });

    // Preisfläche je Stufe (Viertelstunden gleicher Stufe zusammen)
    const base = Yp(Math.max(pMin / f, 0));
    const runs = [];
    let gap = false; // Viertelstunden ohne Preis (zurückgeblättert, vor dem ersten Wert im Verlauf)
    for (let i = 0; i < V.n; i++) {
      if (V.p[i] == null) { gap = true; continue; }
      const k = V.cls[i], r = runs[runs.length - 1];
      if (r && !gap && T.cls[r.k] === T.cls[k]) r.b = i; else runs.push({ k, a: i, b: i });
      gap = false;
    }
    if (T.glas) {
      // Glasboxen: alle gleich hoch. Bereiche unter einer Stunde gehen in einen Nachbarblock auf,
      // dabei gewinnen Talpreis- und Teuer-Blöcke (sie bewirken etwas) gegen neutral: kurzes Grau wird
      // Teil des farbigen Nachbarn, kurzes Rot oder Grün verschwindet nie im Grau, sondern bleibt eigene Box.
      const boxes = runs.map((r) => ({ k: r.k, a: r.a, b: r.b }));
      const dur = (r) => slotT(r.b + 1) - slotT(r.a);
      const grey = (r) => T.cls[r.k] === T.cls.m;
      for (;;) {
        let s = -1, sPrio = 9;
        boxes.forEach((r, i) => {
          if (dur(r) >= 3600) return;
          const nb = [boxes[i - 1], boxes[i + 1]].filter((x) => x && !grey(x));
          if (!nb.length) return; // nur graue Nachbarn: Grau bleibt (gibt es nach dem Zusammenlegen nicht), Farbe bleibt eigene Box
          const prio = grey(r) ? 0 : 1;
          if (prio < sPrio || (prio === sPrio && dur(r) < dur(boxes[s]))) { s = i; sPrio = prio; }
        });
        if (s < 0) break;
        const cand = [boxes[s - 1], boxes[s + 1]].filter((x) => x && !grey(x));
        const into = cand.length === 1 ? cand[0] : dur(cand[0]) >= dur(cand[1]) ? cand[0] : cand[1];
        into.a = Math.min(into.a, boxes[s].a); into.b = Math.max(into.b, boxes[s].b);
        boxes.splice(s, 1);
        for (let i = boxes.length - 1; i > 0; i--) if (T.cls[boxes[i].k] === T.cls[boxes[i - 1].k]) { boxes[i - 1].b = boxes[i].b; boxes.splice(i, 1); }
      }
      const by = Math.max(y0, Yp(Math.max(...V.p.filter((v) => v != null))) - 6), bh = Math.max(2, base - by);
      for (const r of boxes) {
        if (!vis("col_" + T.cls[r.k])) continue;
        const bx = X(slotT(r.a)) + 1.5, bw = Math.max(1, X(slotT(r.b + 1)) - X(slotT(r.a)) - 3);
        slab(g, bx, by, bw, bh, T.cls[r.k], { r: 9, body: 0.16, rim: 0.7 });
      }
    }
    for (const r of runs) {
      if (!vis("col_" + T.cls[r.k])) continue;
      let d = `M${X(slotT(r.a))},${base}`, top = "";
      for (let i = r.a; i <= r.b; i++) { const xa = X(slotT(i)), xb = X(slotT(i + 1)), y = Yp(V.p[i]); d += `L${xa},${y}L${xb},${y}`; top += (i === r.a ? "M" : "L") + `${xa},${y}L${xb},${y}`; }
      d += `L${X(slotT(r.b + 1))},${base}Z`;
      if (T.glas) {
        this._el("path", { d, fill: `url(#${uid}-${r.k})`, "fill-opacity": 0.55 }, g);
        this._el("path", { d: top, fill: "none", stroke: T.cls[r.k], "stroke-width": 1.4, "stroke-linejoin": "round" }, g);
      } else {
        this._el("path", { d, fill: `url(#${uid}-${r.k})` }, g);
        this._el("path", { d: top, fill: "none", stroke: T.cls[r.k], "stroke-width": 1.5, "stroke-linejoin": "round" }, g);
      }
    }

    // Netzbezug als hohle Balken mit Wert
    const labs = this._el("g", {}, null);
    if (vis("grid")) BZx.forEach((b) => {
      if (b.v < 0.1 || b.t + 3600 <= t0) return;
      const x = X(b.t) + 2, w = Math.max(2, X(b.t + 3600) - X(b.t) - 4), y = Yb(b.v), h = Math.max(1, y1 - y), rr = Math.min(3, h, w / 2);
      const d = `M${x},${y1}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y1}`;
      if (T.glas || T.glassBars) slab(g, x, y, w, h + 2, T.bar, { r: Math.min(3, w / 2), body: b.partial ? 0.06 : 0.16, rim: b.partial ? 0.4 : 0.8, shadow: w > 6 });
      else {
        this._el("path", { d, fill: T.bar, "fill-opacity": 0.1, stroke: T.surf, "stroke-width": 4, "stroke-linejoin": "round" }, g);
        this._el("path", { d, fill: "none", stroke: T.bar, "stroke-width": 1.6, "stroke-linejoin": "round", "stroke-dasharray": b.partial ? "3 2" : null }, g);
      }
      const lab = { class: "ax", fill: "#ffffff", "font-weight": 600, stroke: T.surf, "stroke-width": 3, "paint-order": "stroke", "stroke-linejoin": "round" };
      if (w > 16) this._txt(labs, x + w / 2, y - 5, this._num(b.v, 1), { ...lab, "text-anchor": "middle", "font-size": 10.5 });
      else if (w >= 6) { const lx = x + w / 2 + 3.5, ly = y - 4; this._txt(labs, lx, ly, this._num(b.v, 1), { ...lab, "font-size": 9.5, transform: `rotate(-90 ${lx} ${ly})` }); }
    });

    // PV-Fläche
    if (PV.length && vis("pv")) {
      let d = `M${X(PV[0].t)},${y1}`, l = "";
      PV.forEach((p, i) => { const y = Yb(p.v || 0); d += `L${X(p.t).toFixed(1)},${y.toFixed(1)}`; l += (i ? "L" : "M") + `${X(p.t).toFixed(1)},${y.toFixed(1)}`; });
      d += `L${X(PV[PV.length - 1].t)},${y1}Z`;
      this._el("path", { d, fill: T.pv, "fill-opacity": 0.16 }, g);
      this._el("path", { d: l, fill: "none", stroke: T.pv, "stroke-width": 1.6, "stroke-linejoin": "round" }, g);
    }

    // Zukunft schraffiert, Tagesgrenzen, Stunden, Jetzt
    if (now < t1 && now > t0) this._el("rect", { x: X(now), y: y0, width: X(t1) - X(now), height: y1 - y0, fill: `url(#${uid}-hatch)` }, g);
    const hourOf = (s) => +new Intl.DateTimeFormat("de-DE", { hour: "numeric", hourCycle: "h23", timeZone: tz }).formatToParts(new Date(s * 1000)).find((p) => p.type === "hour").value;
    const dayName = (s) => new Date(s * 1000).toLocaleDateString(loc, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: tz });
    const hhmm = (s) => new Date(s * 1000).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", timeZone: tz });
    const every = (x1 - x0) / ((t1 - t0) / 3600) < 9 ? 6 : 3;
    for (let s = Math.ceil(t0 / 3600) * 3600; s <= t1; s += 3600) {
      const h = hourOf(s);
      if (h === 0) {
        this._el("line", { x1: X(s), x2: X(s), y1: y0, y2: y1 + stripH, stroke: T.grid, "stroke-width": 1.5, "stroke-dasharray": "2 3" }, g);
        if (X(s) + 70 <= x1) this._txt(g, X(s) + 4, y0 + 11, dayName(s), { class: "ax", fill: T.ax2 });
      }
      if (h % every === 0) this._txt(g, X(s), y1 + stripH + 15, String(h).padStart(2, "0"), { class: "ax", "text-anchor": "middle" });
    }
    if (dayName(t0)) this._txt(g, x0 + 4, y0 + 11, dayName(t0), { class: "ax", fill: T.ax2 });

    // Schwellen als Stufenlinien
    for (const k of ["peak", "effective", "valley"]) {
      if (!vis(k)) continue;
      let d = "", pen = false;
      for (let i = 0; i < V.n; i++) {
        if (V[k][i] == null) { pen = false; continue; }
        d += (pen ? "L" : "M") + `${X(slotT(i)).toFixed(1)},${Yp(V[k][i]).toFixed(1)}L${X(slotT(i + 1)).toFixed(1)},${Yp(V[k][i]).toFixed(1)}`;
        pen = true;
      }
      if (!d) continue;
      this._el("path", { d, fill: "none", stroke: T.surf, "stroke-width": 3, "stroke-opacity": 0.55, "stroke-linejoin": "round" }, g);
      this._el("path", { d, fill: "none", stroke: T.line[k], "stroke-width": 1.4, "stroke-dasharray": "5 4", "stroke-linejoin": "round" }, g);
    }
    for (const k of ["very_cheap", "very_expensive"]) {
      if (!vis(k) || !(V[k] > 0)) continue;
      this._el("line", { x1: x0, x2: x1, y1: Yp(V[k]), y2: Yp(V[k]), stroke: T.line[k], "stroke-width": 1, "stroke-opacity": 0.7, "stroke-dasharray": "2 4" }, g);
    }
    if (stock !== null) {
      const at = { x1: x0, x2: x1, y1: Yp(stock), y2: Yp(stock) };
      this._el("line", { ...at, stroke: T.surf, "stroke-width": 5, "stroke-opacity": 0.7 }, g);
      this._el("line", { ...at, stroke: T.line.stock, "stroke-width": 2.6 }, g);
    }
    if (stockLoss !== null) {
      const at = { x1: x0, x2: x1, y1: Yp(stockLoss), y2: Yp(stockLoss) };
      this._el("line", { ...at, stroke: T.surf, "stroke-width": 4.4, "stroke-opacity": 0.6 }, g);
      this._el("line", { ...at, stroke: T.line.stock, "stroke-width": 2.2, "stroke-dasharray": "9 6" }, g);
    }
    if (now > t0 && now < t1) {
      this._el("line", { x1: X(now), x2: X(now), y1: y0, y2: y1 + stripH, stroke: T.now, "stroke-width": 1.5, "stroke-dasharray": "4 3" }, g);
      this._txt(g, X(now), y0 - 4, `${t.now} ${hhmm(now)}`, { class: "ax", fill: T.now, "text-anchor": "middle" });
    }

    // Akkulinien mit Trennring
    SOC.forEach((s, i) => {
      if (!vis("bat" + i)) return;
      let d = "", pen = false;
      s.forEach((p) => { if (p.v == null) { pen = false; return; } d += (pen ? "L" : "M") + `${X(p.t).toFixed(1)},${Ys(p.v).toFixed(1)}`; pen = true; });
      if (!d) return;
      const col = T.bats[i % T.bats.length], tube = { fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round" };
      if (T.glas) {
        this._el("path", { d, ...tube, stroke: "#bfe6ff", "stroke-opacity": 0.3, "stroke-width": 6.2 }, g);
        this._el("path", { d, ...tube, stroke: "#0b2a46", "stroke-opacity": 0.92, "stroke-width": 4.4 }, g);
        this._el("path", { d, ...tube, stroke: col, "stroke-opacity": 0.9, "stroke-width": 2.4 }, g);
        this._el("path", { d, ...tube, stroke: "#ffffff", "stroke-opacity": 0.35, "stroke-width": 0.7, transform: "translate(0 -0.8)" }, g);
      } else {
        this._el("path", { d, fill: "none", stroke: T.surf, "stroke-width": 5, "stroke-linejoin": "round", opacity: 0.8 }, g);
        this._el("path", { d, ...tube, stroke: col, "stroke-width": 2.2 }, g);
      }
    });
    g.appendChild(labs);

    // Verlauf unter dem Grafen: was BSFAI getan hat
    if (stripH) {
      const ys = y1 + 9, bh = 5;
      this._txt(g, x0 - 6, ys + 5, lab1, { class: "ax", "text-anchor": "end", "font-size": 9 });
      this._el("rect", { x: x0, y: ys, width: Math.max(0, Math.min(X(now), x1) - x0), height: bh, rx: 2.5, fill: T.grid }, g);
      const band = (states, yy) => {
        let a = null;
        const flush = (end) => {
          if (!a || a.k === "-") return;
          const xa = X(slotT(a.i)) + 0.5, w = Math.max(1, X(slotT(end)) - X(slotT(a.i)) - 1);
          this._el("rect", { x: xa, y: yy, width: w, height: bh, rx: 2.5, fill: T.act[a.k], "fill-opacity": a.k === "i" ? 1 : 0.9 }, g);
          if (T.glas && w > 3) this._el("line", { x1: xa + 1.5, x2: xa + w - 1.5, y1: yy + 1.3, y2: yy + 1.3, stroke: "#ffffff", "stroke-opacity": 0.45, "stroke-width": 0.8, "stroke-linecap": "round" }, g);
        };
        for (let i = 0; i <= V.n; i++) {
          const k = i < V.n ? states[i] : null;
          if (a && k === a.k) continue;
          flush(i);
          a = k ? { k, i } : null;
        }
      };
      if (act) band(act.states, ys);
      if (this._act2) {
        const y2 = ys + 9, nm = cut(this._act2.name);
        this._txt(g, x0 - 6, y2 + 5, nm, { class: "ax", "text-anchor": "end", "font-size": 9 });
        this._el("rect", { x: x0, y: y2, width: Math.max(0, Math.min(X(now), x1) - x0), height: bh, rx: 2.5, fill: T.grid }, g);
        if (act2) band(act2.states, y2);
      }
    }

    // Endwerte an der Jetzt-Linie
    const items = [];
    if (now > t0 && now < t1) {
      SOC.forEach((s, i) => { const v = s[s.length - 1].v; if (v != null && vis("bat" + i)) items.push({ y: Ys(v), s: `${this._num(v, 0)} %`, c: T.bats[i % T.bats.length] }); });
      if (V.nowIndex >= 0) { const k = V.cls[V.nowIndex]; items.push({ y: Yp(V.p[V.nowIndex]), s: `${this._num(V.p[V.nowIndex] * f, V.unit.digits)} ${V.unit.short}`, c: T.cls[k] }); }
      if (stock !== null) items.push({ y: Yp(stock), s: t.stock_pill(`${this._num(stock * f, V.unit.digits)} ${V.unit.short}`), c: T.line.stock });
      if (stockLoss !== null) items.push({ y: Yp(stockLoss), s: t.stock_loss_pill(`${this._num(stockLoss * f, V.unit.digits)} ${V.unit.short}`), c: T.line.stock });
      if (PV.length && vis("pv")) { const v = PV[PV.length - 1].v || 0; items.push({ y: Math.min(Yb(v), y1 - 10), s: `PV ${v < 1 ? this._num(v * 1000, 0) + " W" : this._num(v, 1) + " kW"}`, c: T.pv }); }
    }
    items.forEach((it) => { it.cy = it.y; });
    items.sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 16) items[i].y = items[i - 1].y + 16;
    const over = items.length ? items[items.length - 1].y - (y1 - 4) : 0;
    if (over > 0) items.forEach((it) => { it.y -= over; });
    const xn = X(now), pwOf = (it) => it.s.length * 7 + 14, pwMax = Math.max(0, ...items.map(pwOf)), toLeft = xn + 8 + pwMax > W - 2;
    items.forEach((it) => {
      const lx = toLeft ? xn - 8 - pwOf(it) : xn + 8;
      if (T.glas) {
        this._el("rect", { x: lx, y: it.y - 9, width: pwOf(it), height: 18, rx: 6, fill: T.surf, "fill-opacity": 0.75 }, g);
        slab(g, lx, it.y - 9, pwOf(it), 18, it.c, { r: 6, body: 0.16, rim: 0.85 });
        this._txt(g, lx + 7, it.y + 4, it.s, { class: "lbl", fill: T.lbl, stroke: "rgba(3,20,35,.55)", "stroke-width": 2, "paint-order": "stroke" });
        // leuchtende Glaskugel
        this._el("circle", { cx: xn, cy: it.cy, r: 9, fill: it.c, "fill-opacity": 0.16 }, g);
        this._el("circle", { cx: xn, cy: it.cy, r: 4.2, fill: it.c }, g);
        this._el("circle", { cx: xn, cy: it.cy, r: 4.2, fill: `url(#${uid}-ball)` }, g);
        this._el("circle", { cx: xn - 1.3, cy: it.cy - 1.5, r: 1.6, fill: "#ffffff", "fill-opacity": 0.6 }, g);
      } else {
        this._el("circle", { cx: xn, cy: it.cy, r: 3.5, fill: it.c, stroke: T.surf, "stroke-width": 2 }, g);
        this._el("rect", { x: lx, y: it.y - 9, width: pwOf(it), height: 18, rx: 4, fill: T.surf, stroke: it.c, "stroke-width": 1.2 }, g);
        this._txt(g, lx + 7, it.y + 4, it.s, { class: "lbl", fill: T.lbl });
      }
    });

    // Klick oder Tippen: unten im Balkenbereich Details der Stunde, darüber nur die Werte
    const barTop = y1 - (y1 - y0) * 0.3 - 24;
    const hasBars = src && src.grid && vis("grid");
    const barAt = (px) => { const s = t0 + (px - x0) / (x1 - x0) * (t1 - t0); return BZx.find((q) => q.v >= 0.1 && q.t + 3600 > t0 && s >= q.t && s < q.t + 3600); };
    this._P = V.p.map((v, i) => ({ t: slotT(i), v, d: step })).filter((x) => x.v != null);
    svg.addEventListener("click", (e) => {
      const rc = svg.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
      if (px < x0 || px > x1 || py < y0 - 12 || py > y1 + stripH + 20) return;
      e.stopPropagation();
      const b = hasBars && py >= barTop && py <= y1 ? barAt(px) : null;
      if (b) { hide(); this._openHour(b, X(b.t + 1800)); return; }
      this._closeHour();
      move(e.clientX, e.clientY);
    });
    this._svg = svg;
    if (this._pop && this._popHour != null) { const b = BZx.find((q) => q.t === this._popHour); if (b) this._openHour(b, X(b.t + 1800), true); }

    // Tooltip
    const tip = document.createElement("div"); tip.className = "tip"; host.appendChild(tip);
    const cross = this._el("line", { y1: y0, y2: y1 + stripH, stroke: "rgba(255,255,255,.35)", "stroke-width": 1, visibility: "hidden" }, svg);
    const atS = (arr, s) => { if (!arr.length || s > now) return null; return arr[Math.max(0, Math.min(arr.length - 1, Math.round((s - t0) / 300)))].v; };
    const move = (clientX, clientY) => {
      const rc = svg.getBoundingClientRect(), px = clientX - rc.left;
      if (px < x0 || px > x1) { hide(); return; }
      const s = t0 + (px - x0) / (x1 - x0) * (t1 - t0), i = Math.max(0, Math.min(V.n - 1, Math.floor((s - t0) / step)));
      const b = BZx.find((q) => s >= q.t && s < q.t + 3600);
      cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.setAttribute("visibility", "visible");
      svg.style.cursor = hasBars && b && b.v >= 0.1 && clientY - rc.top >= barTop && clientY - rc.top <= y1 ? "pointer" : "";
      tip.innerHTML = this._tipHtml(V, i, s, { SOC, atS, b, PV, dayName, hhmm });
      tip.style.display = "block";
      const tw = tip.offsetWidth;
      tip.style.left = (px + 16 + tw > rc.width ? Math.max(0, px - 16 - tw) : px + 16) + "px";
      tip.style.top = Math.max(0, Math.min(clientY - rc.top - 20, rc.height - tip.offsetHeight)) + "px";
    };
    const hide = () => { tip.style.display = "none"; cross.setAttribute("visibility", "hidden"); };
    this._hideTip = hide;
    svg.addEventListener("mousemove", (e) => move(e.clientX, e.clientY));
    svg.addEventListener("touchmove", (e) => { const q = e.touches[0]; if (q) move(q.clientX, q.clientY); }, { passive: true });
    svg.addEventListener("mouseleave", hide);
    svg.addEventListener("touchend", hide);
  }

  _tipHtml(V, i, s, o) {
    const T = this._T, t = this._t(), src = this._src;
    const k = V.cls[i], st = V.t0 / 1000 + i * V.step / 1000;
    const charge = k === "b" || k === "l", discharge = k === "h" || k === "p" || k === "x";
    const row = (label, value, sw, cls) => `<div class="r${cls ? " " + cls : ""}"><i>${sw || ""}${label}</i><b>${value}</b></div>`;
    const dash = (c) => `<span class="sw dash" style="border-color:${c}"></span>`;
    let h = `<div class="t">${o.dayName(st)} · ${o.hhmm(st)}${V.sim ? ` · ${t.simulation}` : ""}</div>`;
    if (V.p[i] == null) h += row(t.price, "—");
    else {
      h += row(`${t.price} <span style="color:${T.cls[k]};margin-left:4px">${t.classes[k]}</span>`, this._fmtP(V.p[i], V.unit), `<span class="sw" style="background:${T.cls[k]}"></span>`, "hl");
      h += row(t.valley, this._fmtP(V.valley[i], V.unit), dash(T.line.valley), charge ? "hl" : "");
      h += row(t.effective, this._fmtP(V.effective[i], V.unit), dash(T.line.effective), discharge ? "hl" : "");
    }
    // Akku-Inhalt: in der Vergangenheit der Wert von damals, ab jetzt der von jetzt
    let paid = V.stock ? V.stock.avg : null;
    if (V.stock && i < V.nowIndex) { const end = st + V.step / 1000, l = V.stock.line.filter((x) => x[0] <= end); paid = l.length ? l[l.length - 1][1] : null; }
    const avg = paid !== null ? paid : V.avgs ? V.avgs[i] : V.avg, costOut = avg == null ? null : avg / (V.eff || 1);
    if (costOut !== null && V.p[i] != null) {
      const m = V.p[i] - costOut, pct = (x) => `${Math.round(x * 100)} %`;
      h += `<div class="s"></div>` + row(t.cost, this._fmtP(costOut, V.unit));
      h += `<div class="n">${paid !== null ? t.cost_stock(this._fmtP(paid, V.unit), V.eff ? pct(V.eff) : null) : V.eff ? t.cost_eff(this._fmtP(avg, V.unit), pct(V.eff)) : t.cost_no_eff(this._fmtP(avg, V.unit))}</div>`;
      h += `<div class="r hl"><i title="${t.margin_now_title}">${t.margin_now}</i><b style="color:${m >= 0 ? T.cls.l : T.cls.p}">${this._fmtSigned(m, V.unit)}</b></div>`;
    }
    const act = this._cfg.show_history ? this._act : null;
    if (act && i <= V.nowIndex) {
      const a = act.states[i];
      h += `<div class="s"></div>`;
      if (a && a !== "-") h += row(t.did, t.act[a], `<span class="sw" style="background:${T.act[a]}"></span>`, "hl");
      if (act.soc[i] != null) h += row(`${t.soc} (BSFAI)`, `${Math.round(act.soc[i])} %`);
      const a2 = this._act2;
      if (a2 && a2.states[i]) {
        const k2 = a2.states[i], w = k2 === "c" ? a2.ch[i] : k2 === "d" ? a2.dis[i] : null;
        h += row(this._esc(a2.name), t.act[k2] + (w ? ` · ${w >= 1000 ? this._num(w / 1000, 1) + " kW" : this._num(w, 0) + " W"}` : ""), `<span class="sw" style="background:${T.act[k2]}"></span>`);
      }
      if (act.reasons[i]) h += `<div class="n">${this._esc(act.reasons[i])}</div>`;
    }
    if (src && this._x && (src.batteries.length || src.grid || src.pv)) {
      h += `<div class="s"></div>`;
      src.batteries.forEach((bt, j) => { h += row(this._esc(bt.name), s > Date.now() / 1000 ? "–" : this._num(o.atS(o.SOC[j], s), 0) + " %", `<span class="sw ln" style="background:${T.bats[j % T.bats.length]}"></span>`); });
      const b = o.b;
      if (src.grid) h += row(`${t.bezug} ${b ? o.hhmm(b.t) + "–" + o.hhmm(b.t + 3600) : ""}`, b ? this._num(b.v, 2) + " kWh" : "–", `<span class="sw" style="border:1.6px solid ${T.bar}"></span>`);
      if (src.pv) { const v = o.atS(o.PV, s); h += row(t.pv, v == null ? "–" : this._num(v * 1000, 0) + " W", `<span class="sw" style="background:${T.pv}"></span>`); }
      if (b && b.v >= 0.1) h += `<div class="n" style="margin-top:4px">${t.hint_bar}</div>`;
    }
    return h;
  }

  // ---------- Eine Stunde im Detail: Kauf, Kosten, Verbraucher (wie im Wattrio Energy Graph) ----------
  async _openHour(b, xc, keep) {
    const src = this._src, hass = this._hass, host = this._chartEl, t = this._t();
    if (!src || !host) return;
    if (this._pop && this._pop.isConnected === false) this._pop = null;
    const tz = this._tz(), loc = this._loc();
    const hh = (s) => new Date(s * 1000).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", timeZone: tz });
    const day = new Date(b.t * 1000).toLocaleDateString(loc, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: tz });
    let pop = this._pop;
    if (!pop) {
      pop = document.createElement("div"); pop.className = "pop";
      pop.addEventListener("click", (e) => e.stopPropagation());
      this._pop = pop;
      if (!this._docClose) { this._docClose = () => this._closeHour(); this.shadowRoot.addEventListener("click", this._docClose); }
    }
    host.appendChild(pop);
    const W = host.clientWidth, pw = Math.min(300, W - 12);
    pop.style.left = Math.max(6, Math.min(W - pw - 6, xc - pw / 2)) + "px";
    this._popHour = b.t;
    const head = `<div class="ph"><b>${day} · ${hh(b.t)}–${hh(b.t + 3600)}${b.partial ? ` (${t.running})` : ""}</b><button title="${t.close}">×</button></div>`;
    const wire = () => { pop.querySelector("button").onclick = () => this._closeHour(); };
    const key = b.t + (b.partial ? ":" + Math.floor(Date.now() / 300000) : "");
    this._hourCache = this._hourCache || {};
    let res = this._hourCache[key];
    if (!res) {
      if (!keep) { pop.innerHTML = head + `<div class="ps">${t.loading}</div>`; wire(); }
      res = await this._hourData(b);
      this._hourCache[key] = res;
    }
    if (this._popHour !== b.t || !this._pop) return;
    const T = this._T, V = this._V, unit = V ? V.unit : this._unit("EUR");
    const buy = res.grid5 != null ? res.grid5 : b.v;
    const P = this._P || [];
    const priceAt = (s) => { for (const p of P) if (s >= p.t && s < p.t + p.d) return p.v; return null; };
    let cost = null;
    if (res.gridRows && res.gridRows.length) {
      cost = 0;
      for (const q of res.gridRows) { const pr = priceAt(q.t + 150); if (pr == null) { cost = null; break; } cost += q.v * pr; }
    }
    if (cost == null) { const ps = P.filter((p) => p.t >= b.t && p.t < b.t + 3600); if (ps.length) cost = buy * ps.reduce((a, p) => a + p.v, 0) / ps.length; }
    const bats = (res.bats || []).map((x, i) => ({ ...x, c: x.b2 ? T.act.c : T.bats[i % T.bats.length] }));
    const charge = bats.reduce((a, x) => a + (x.ch || 0), 0), discharge = bats.reduce((a, x) => a + (x.dis || 0), 0);
    const pv = res.pv != null ? res.pv : 0;
    const hasBat = bats.some((x) => x.ch != null);
    const max = Math.max(0.001, buy, ...bats.map((x) => Math.max(x.ch || 0, x.dis || 0)));
    const cur = (hass.config && hass.config.currency) || (V && V.currency) || "EUR";
    let h = head + `<div class="ps buy">${t.bought} <b>${this._num(buy, 2)} kWh</b>${cost != null ? ` · <b>≈ ${this._money(cost, cur)}</b> (Ø ${this._fmtP(buy > 0 ? cost / buy : 0, unit)})` : ""}</div>`;
    if (cost != null) h += `<div class="note warn">${t.rough}</div>`;
    if (res.__err) h += `<div class="note">${t.error}: ${this._esc(res.__err)}</div>`;
    else {
      if (buy >= 0.005 && res.toHouse != null) {
        // Wohin ging der Kauf: in jeden Akku, Rest ins Haus
        h += `<div class="sec">${t.where}</div>`;
        const line = (name, v, color) => `<div class="row"><span title="${this._esc(name)}">${color ? `<i class="dot" style="background:${color}"></i>` : ""}${this._esc(name)}</span>` +
          `<i style="width:${Math.max(2, v / max * 100)}%${color ? ";background:" + color : ""}"></i><b>${this._num(v, 2)}</b></div>`;
        bats.filter((x) => x.grid >= 0.005).sort((a, z) => z.grid - a.grid).forEach((x) => { h += line(t.into(x.name), x.grid, x.c); });
        if (res.toHouse >= 0.005) h += line(t.to_house, res.toHouse);
        h += `<div class="note">${t.where_note}</div>`;
      }
      if (hasBat) {
        // je Akku: geladen (Balken) und entladen in der Stunde
        h += `<div class="sec">${t.bats_hour} · ${t.charged} / ${t.discharged}</div>`;
        bats.filter((x) => x.ch != null).forEach((x) => {
          h += `<div class="row bat"><span title="${this._esc(x.name)}"><i class="dot" style="background:${x.c}"></i>${this._esc(x.name)}</span>` +
            `<i style="width:${Math.max(2, (x.ch || 0) / max * 100)}%;background:${x.c}"></i><b>${this._num(x.ch || 0, 2)} / ${this._num(x.dis || 0, 2)}</b></div>`;
        });
      }
      h += `<div class="note">${t.values}${pv >= 0.005 ? ` · ${t.pv_hour} ${this._num(pv, 2)}` : ""}</div>`;
    }
    pop.innerHTML = h; wire();
  }

  async _hourData(b) {
    const src = this._src, hass = this._hass, res = {};
    const range = { start_time: new Date(b.t * 1000).toISOString(), end_time: new Date((b.t + 3600) * 1000).toISOString() };
    const toSec = (x) => { const n = typeof x === "number" ? x : Date.parse(x); return n > 1e11 ? n / 1000 : n; };
    const bats = src.batteries.filter((x) => x.power);
    // Mit Wattrio stehen alle Akkus schon in der Liste; die Sperr-Sensoren von BSFAI würden doppelt zählen
    const b2 = src.wattrio ? null : this._second();
    const gids = src.grid_import ? [src.grid_import] : src.grid_power || [];
    const pvs = src.pv || [];
    const fids = [...new Set(bats.map((x) => x.power).concat(pvs, gids, b2 ? [b2.charge, b2.discharge].filter(Boolean) : []))];
    if (!fids.length) return res;
    try {
      const st = await hass.callWS({ type: "recorder/statistics_during_period", ...range, statistic_ids: fids, period: "5minute", types: ["mean", "change"] });
      // je 5 Minuten in kWh: Leistung (W/kW) × 5 min
      const slots = new Map();
      const put = (id, key, f) => {
        for (const q of (st && st[id]) || []) {
          const t = toSec(q.start), o = slots.get(t) || {};
          o[key] = (o[key] || 0) + f(q);
          slots.set(t, o);
        }
      };
      const e5 = (id, sign) => (q) => Math.max(0, (q.mean || 0) * sign) * this._kw(id) / 12;
      const has = (id) => !!(id && st && st[id] && st[id].length);
      const hasGrid = gids.some(has);
      if (src.grid_import) put(src.grid_import, "imp", (q) => Math.max(0, q.change || 0)); // Zähler (Wattrio)
      else for (const id of gids) put(id, "net", (q) => (q.mean || 0) * this._kw(id) / 12); // Summe, danach geteilt
      for (const id of pvs) put(id, "pv", e5(id, 1));
      const keys = [];
      for (const x of bats) {
        if (!has(x.power)) continue;
        put(x.power, "c:" + x.power, e5(x.power, x.sign)); put(x.power, "d:" + x.power, e5(x.power, -x.sign));
        keys.push({ key: x.power, name: x.name, entity: x.entity });
      }
      if (b2 && (has(b2.charge) || has(b2.discharge))) {
        if (has(b2.charge)) put(b2.charge, "c:b2", e5(b2.charge, 1));
        if (has(b2.discharge)) put(b2.discharge, "d:b2", e5(b2.discharge, 1));
        keys.push({ key: "b2", name: b2.name, b2: true });
      }
      // Aufteilung je 5 Minuten, siehe paSplit()
      const tot = { imp: 0, pv: 0, house: 0 }, per = {};
      keys.forEach((k) => { per[k.key] = { ch: 0, dis: 0, grid: 0 }; });
      res.gridRows = [];
      for (const [t, o] of [...slots].sort((x, z) => x[0] - z[0])) {
        const net = o.net || 0;
        const imp = src.grid_import ? o.imp || 0 : Math.max(0, net), exp = src.grid_import || !src.grid_signed ? 0 : Math.max(0, -net), pv = o.pv || 0;
        let ch = 0, dis = 0;
        for (const k of keys) { const c = o["c:" + k.key] || 0, d = o["d:" + k.key] || 0; per[k.key].ch += c; per[k.key].dis += d; ch += c; dis += d; }
        const { gridToBat } = paSplit(imp, exp, pv, ch, dis);
        if (ch > 0) for (const k of keys) per[k.key].grid += gridToBat * (o["c:" + k.key] || 0) / ch;
        tot.imp += imp; tot.pv += pv; tot.house += imp - gridToBat;
        if (hasGrid) res.gridRows.push({ t, v: imp });
      }
      if (hasGrid) res.grid5 = tot.imp;
      if (pvs.some(has)) res.pv = tot.pv;
      res.bats = keys.map((k) => ({ name: k.name, b2: !!k.b2, ...per[k.key] }));
      res.toHouse = hasGrid ? tot.house : null;
    } catch (e) { res.__err = (e && e.message) || String(e); }
    return res;
  }

  _closeHour() { if (this._pop) { this._pop.remove(); this._pop = null; } this._popHour = null; }

  // ---------- Ersparnis und Simulator (wie Preisampel 1.1) ----------
  _perKwh(p, effective, V) {
    let sum = 0, n = 0;
    for (let j = Math.max(0, V.nowIndex); j < p.length; j++) if (p[j] >= effective[j]) { sum += p[j] - V.costOut; n += 1; }
    return { avg: n ? sum / n : null, hours: n * V.step / 3600000 };
  }

  _renderEstimate(V) {
    const box = this.shadowRoot.querySelector(".estimate");
    if (!box) return;
    const L = this._state()?.attributes?.ladder;
    // Hinweis vom Optimieren-Knopf; leuchtet direkt nach dem Klick kurz auf,
    // damit man sieht, dass der Klick angekommen ist
    const note = this._optNote ? `<div class="note${Date.now() - (this._optAt || 0) < 400 ? " flash" : ""}">${this._optNote}</div>` : "";
    // Ohne Ø Ladepreis bzw. aktuellen Preis gibt es keine Ersparnis - der Hinweis,
    // was zum Optimieren fehlt, muss trotzdem sichtbar bleiben
    if (!L || V.costOut === null || V.nowIndex < 0) { box.innerHTML = note; return; }
    const t = this._t();
    const end = this._endLabel(V);
    const h = (x) => `${this._num(x, 1)} h`;
    const B = this._battery(), laterMax = B ? this._laterMax(L.p) : null;
    const part = (r, total) => {
      let out = r.avg === null ? `— (0 h)` : `Ø <span class="big">${this._fmtP(r.avg, V.unit)}</span> (${h(r.hours)})`;
      if (total !== null) out += ` · ≈ <span class="big">${this._money(total, L.currency)}</span>`;
      return out;
    };
    const total = (p, valley, effective, margin) => (B ? this._estimate(p, valley, effective, margin, V, B, laterMax) : null);
    let html = `${t.estimate(end)}: ${part(this._perKwh(L.p, L.effective, V), total(L.p, L.valley, L.effective, L.margin_pct))}`;
    if (V.sim) html += ` → ${t.estimate_sim}: ${part(this._perKwh(V.p, V.effective, V), total(V.p, V.valley, V.effective, this._sim.margin))}`;
    box.innerHTML = html + note;
  }

  _endLabel(V) {
    const t = this._t(), z = (n) => String(n).padStart(2, "0");
    const d = new Date(V.t0 + V.n * V.step);
    if (d.getHours() === 0 && d.getMinutes() === 0) return `${t.days[new Date(d.getTime() - 1).getDay()]} 24:00`;
    return `${t.days[d.getDay()]} ${z(d.getHours())}:${z(d.getMinutes())}`;
  }

  _estimate(p, valley, effective, marginPct, V, B, laterMax) {
    const eff = V.eff || 1;
    const usable = (B.soc_max - B.soc_min) / 100 * B.capacity_kwh;
    let energy = Math.max(0, Math.min(usable, (B.soc - B.soc_min) / 100 * B.capacity_kwh));
    let cost = V.costOut;
    const outKwh = Math.min(B.base_load_w, B.max_discharge_w) / 1000 * 0.25, inKwh = B.max_charge_w / 1000 * 0.25;
    let save = 0;
    for (let j = Math.max(0, V.nowIndex); j < p.length; j++) {
      if (p[j] >= effective[j] && energy > 1e-9) { const d = Math.min(energy, outKwh); energy -= d; save += d * (p[j] - cost); }
      else if (p[j] <= valley[j] && energy < usable - 1e-9 && laterMax[j] >= p[j] * (1 + marginPct / 100)) {
        const grid = Math.min((usable - energy) / eff, inKwh), stored = grid * eff;
        cost = (cost * energy + p[j] * grid) / (energy + stored);
        energy += stored;
      }
    }
    return save;
  }

  _laterMax(p) { const out = new Array(p.length).fill(-Infinity); for (let j = p.length - 2; j >= 0; j--) out[j] = Math.max(p[j + 1], out[j + 1]); return out; }

  _battery() {
    const B = this._state()?.attributes?.ladder?.battery;
    return B && PA_BATTERY_KEYS.every((k) => typeof B[k] === "number") ? B : null;
  }

  // Was zum Optimieren fehlt, als Text. Ohne Akkugröße liefert die Integration gar keine Akkudaten.
  _missing(L, V) {
    const B = L?.battery, names = this._t().missing;
    const keys = B ? PA_BATTERY_KEYS.filter((k) => typeof B[k] !== "number") : ["capacity_kwh"];
    if (!V || V.nowIndex < 0) keys.unshift("price");
    if (V && V.costOut === null) keys.push("avg");
    return keys.map((k) => names[k]).join(", ");
  }

  _optimize() {
    const t = this._t(), L = this._state()?.attributes?.ladder, V = this._view(), B = this._battery();
    if (!L || !V || !B || V.costOut === null || V.nowIndex < 0) { this._optNote = t.optimize_missing(this._missing(L, V)); this._optAt = Date.now(); this._update(); return; }
    const laterMax = this._laterMax(L.p);
    const range = (key) => {
      const el = this.shadowRoot.querySelector(`input[data-key="${key}"]`);
      const min = parseFloat(el.min), max = parseFloat(el.max);
      let step = parseFloat(el.step) || 1;
      while ((max - min) / step > 200) step *= 2;
      const out = [];
      for (let x = min; x <= max + 1e-9; x += step) out.push(Math.round(x * 1000) / 1000);
      return out;
    };
    const base = { margin_pct: this._sim.margin, very_cheap: this._sim.very_cheap, very_expensive: this._sim.very_expensive ?? 0,
      expensive_threshold: L.expensive_threshold, avg_charge_price: L.avg_charge_price, feed_in: L.feed_in };
    const score = (discount, markup) => {
      const r = paLadder(L.p, { ...base, valley_factor: 1 - discount / 100, peak_factor: 1 + markup / 100 });
      return this._estimate(L.p, r.valley, r.effective, this._sim.margin, V, B, laterMax);
    };
    const cur = { discount: this._sim.discount, markup: this._sim.markup };
    const before = score(cur.discount, cur.markup);
    // Erst alle Kombinationen rechnen, dann aus allen, die (bis auf einen halben
    // Cent) die hoechste Ersparnis bringen, die gemaessigtste nehmen: die naechste
    // am BSFAI-Standard. So bleiben bei Gleichstand keine Extremwerte stehen.
    const all = [];
    let top = before;
    for (const discount of range("discount")) for (const markup of range("markup")) {
      const save = score(discount, markup);
      all.push({ discount, markup, save });
      if (save > top) top = save;
    }
    const tie = 0.005;
    const dist = (c) => Math.abs(c.discount - PA_DEFAULT_DISCOUNT) + Math.abs(c.markup - PA_DEFAULT_MARKUP);
    let best = null;
    for (const c of all) if (c.save >= top - tie && (!best || dist(c) < dist(best))) best = c;
    if (!best || before >= top - tie && dist(cur) <= dist(best)) best = { ...cur, save: before };
    const end = this._endLabel(V);
    const improved = best.save > before + tie;
    const changed = best.discount !== cur.discount || best.markup !== cur.markup;
    // Warum sich nichts (oder kaum etwas) holen laesst - sonst wirkt der Knopf tot
    const why = [];
    if (!improved) {
      const rest = L.p.slice(Math.max(0, V.nowIndex));
      const max = Math.max(...rest);
      if (top <= tie && max - V.costOut < 0.01) why.push(t.optimize_no_gain(end, this._fmtP(V.costOut, V.unit), this._fmtP(max, V.unit)));
      const midnight = new Date(Date.now()); midnight.setHours(24, 0, 0, 0);
      if (V.t0 + V.n * V.step <= midnight.getTime() + 60000) why.push(t.optimize_tomorrow);
    }
    this._optAt = Date.now();
    if (!changed) this._optNote = [t.optimize_same(end), ...why].join(" ");
    else {
      this._optNote = improved
        ? t.optimize_result(end, this._money(before, L.currency), this._money(best.save, L.currency))
        : [t.optimize_flat(end, this._money(top, L.currency), best.discount, best.markup), ...why, t.optimize_apply].join(" ");
      for (const key of ["discount", "markup"]) {
        this._sim[key] = best[key];
        const el = this.shadowRoot.querySelector(`input[data-key="${key}"]`);
        if (el) el.value = best[key];
        this._showValue(key);
      }
    }
    this._sim.on = true;
    const sw = this.shadowRoot.querySelector(".sim-switch");
    if (sw) sw.checked = true;
    this.shadowRoot.querySelector(".rows").classList.remove("disabled");
    this._markDirty();
    this._update();
  }

  _regulators() {
    const ents = this._state()?.attributes?.entities || {}, t = this._t();
    return [
      { key: "discount", entity: ents.valley_factor, label: t.discount },
      { key: "markup", entity: ents.peak_factor, label: t.markup },
      { key: "margin", entity: ents.profit_margin_pct, label: t.margin },
      { key: "very_cheap", entity: ents.very_cheap_price, label: t.very_cheap },
      { key: "very_expensive", entity: ents.very_expensive_threshold, label: t.very_expensive, optional: true },
    ].filter((r) => !r.optional || (r.entity && this._hass?.states[r.entity]));
  }

  _setupSimulator() {
    const box = this.shadowRoot.querySelector(".sim");
    if (!this._cfg.show_simulator || !this._state()) return;
    const regs = this._regulators();
    if (regs.some((r) => !r.entity || !this._hass.states[r.entity])) return;
    const btn = this.shadowRoot.querySelector(".simbtn");
    btn.hidden = false;
    const showSim = () => { box.hidden = !this._simOpen; btn.classList.toggle("on", this._simOpen); btn.textContent = `${this._t().simulation} ${this._simOpen ? "▴" : "▾"}`; };
    btn.onclick = () => { this._simOpen = !this._simOpen; showSim(); };
    showSim();
    this._sim = { on: false };
    const rows = box.querySelector(".rows");
    rows.innerHTML = "";
    for (const r of regs) {
      const a = this._hass.states[r.entity].attributes;
      const row = document.createElement("div");
      row.className = "row2";
      row.innerHTML = `<span></span><input type="range"><span class="val"></span>`;
      row.firstChild.textContent = r.label;
      const input = row.querySelector("input");
      input.min = a.min; input.step = a.step || 1;
      input.max = r.key === "margin" ? Math.min(a.max, 200) : a.max;
      input.dataset.key = r.key;
      input.addEventListener("input", () => {
        this._optNote = null;
        this._sim[r.key] = parseFloat(input.value);
        this._showValue(r.key);
        this._markDirty();
        this._update();
      });
      rows.appendChild(row);
    }
    const sw = box.querySelector(".sim-switch");
    sw.addEventListener("change", () => {
      this._sim.on = sw.checked;
      rows.classList.toggle("disabled", !this._sim.on);
      if (this._sim.on) this._syncSimulatorFromReal(true);
      this._markDirty();
      this._update();
    });
    box.querySelector(".reset").addEventListener("click", () => { this._optNote = null; this._applyError = null; this._syncSimulatorFromReal(true); this._markDirty(); this._update(); });
    box.querySelector(".apply").addEventListener("click", () => this._apply());
    box.querySelector(".optimize").addEventListener("click", () => this._optimize());
    this._syncSimulatorFromReal(true);
    this._sim.on = this._cfg.simulation_on !== false;
    sw.checked = this._sim.on;
    rows.classList.toggle("disabled", !this._sim.on);
  }

  _real(key) {
    const r = this._regulators().find((x) => x.key === key);
    const v = r && this._hass.states[r.entity] ? parseFloat(this._hass.states[r.entity].state) : NaN;
    return isNaN(v) ? null : v;
  }

  _syncSimulatorFromReal(force) {
    if (!this._sim) return;
    if (!force && this._sim.on && this._sim.touched) return;
    for (const r of this._regulators()) {
      const v = this._real(r.key);
      if (v === null) continue;
      this._sim[r.key] = v;
      const input = this.shadowRoot.querySelector(`input[data-key="${r.key}"]`);
      if (input) input.value = v;
      this._showValue(r.key);
    }
    if (force) this._sim.touched = false;
  }

  _showValue(key) {
    const input = this.shadowRoot.querySelector(`input[data-key="${key}"]`);
    if (!input) return;
    const r = this._regulators().find((x) => x.key === key);
    const unit = this._hass.states[r.entity]?.attributes?.unit_of_measurement || "";
    const v = this._sim[key], digits = (String(input.step).split(".")[1] || "").length;
    let text = `${this._num(Number(v), digits)} ${unit}`;
    if (key === "margin") {
      const L = this._state()?.attributes?.ladder;
      if (L && typeof L.avg_charge_price === "number") text += ` · ${this._fmtP(L.avg_charge_price * v / 100, this._unit(L.currency))}`;
    }
    input.parentElement.querySelector(".val").textContent = text;
  }

  _markDirty() {
    const dirty = this._sim.on && this._regulators().some((r) => this._real(r.key) !== this._sim[r.key]);
    this._sim.touched = dirty;
    this.shadowRoot.querySelector(".apply").disabled = !dirty || !!this._applying;
    this.shadowRoot.querySelector(".reset").disabled = !dirty || !!this._applying;
  }

  async _apply() {
    const t = this._t();
    if (this._applying || !confirm(t.apply_confirm)) return;
    // Ziele und BSFAI-Eintrag vorher festhalten: waehrend BSFAI neu laedt,
    // koennen Zustaende und Attribute kurz fehlen.
    const entryId = this._state()?.attributes?.bsfai_entry_id;
    const todo = this._regulators().filter((r) => this._real(r.key) !== this._sim[r.key])
      .map((r) => ({ entity: r.entity, label: r.label, value: this._sim[r.key] }));
    this._applying = true;
    this._applyError = null;
    this._markDirty();
    const failed = [];
    try {
      for (const [i, r] of todo.entries()) {
        this._message(t.applying(i + 1, todo.length), "info");
        if (!(await this._setRegulator(entryId, r))) failed.push(r.label);
      }
    } finally {
      this._applying = false;
    }
    if (failed.length) {
      this._applyError = t.apply_failed(failed.join(", "));
      this._message(this._applyError, "warn");
      this._markDirty();
      return;
    }
    this._sim.touched = false;
    this._markDirty();
    this._applied = true;
    this._message(t.applied, "info");
    setTimeout(() => { this._applied = false; this._message("", "info"); }, 4000);
  }

  /* BSFAI laedt sich nach jedem gesetzten Regler komplett neu (Issue 7). Ein
     Wert, der in dieses Neuladen faellt, geht verloren. Deshalb vor jedem
     Regler warten, bis BSFAI wieder bereit ist, und danach pruefen, ob der
     Wert nach dem Neuladen noch stimmt. */
  async _setRegulator(entryId, r) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!(await this._bsfaiReady(entryId, r.entity, 0))) return false;
      try {
        await this._hass.callService("number", "set_value", { entity_id: r.entity, value: r.value });
      } catch (err) {
        console.warn("SmartFlow Preisampel: set_value fehlgeschlagen", r.entity, err);
        continue;
      }
      if ((await this._bsfaiReady(entryId, r.entity, 1000)) && this._isValue(r.entity, r.value)) return true;
    }
    return false;
  }

  /* Bereit: BSFAIs Eintrag ist geladen und der Regler hat einen Wert. settle:
     erst so lange warten, damit ein gerade ausgeloestes Neuladen anlaeuft. */
  async _bsfaiReady(entryId, entity, settle) {
    if (settle) await paSleep(settle);
    const end = Date.now() + 90000;
    while (Date.now() < end) {
      const st = this._hass.states[entity];
      if (st && st.state !== "unavailable" && st.state !== "unknown" && (await this._bsfaiLoaded(entryId))) return true;
      await paSleep(500);
    }
    return false;
  }

  async _bsfaiLoaded(entryId) {
    if (!entryId) return true;
    try {
      const entries = await this._hass.callWS({ type: "config_entries/get", domain: "battery_smartflow_ai" });
      return entries.some((e) => e.entry_id === entryId && e.state === "loaded");
    } catch (err) {
      return true; // ohne diese Abfrage reicht, dass der Regler einen Wert hat
    }
  }

  _isValue(entity, value) {
    const v = parseFloat(this._hass.states[entity]?.state);
    return !isNaN(v) && Math.abs(v - value) < 1e-4;
  }

  // ---------- Hilfen ----------
  _num(v, d = 1) { return v == null || !isFinite(v) ? "–" : Number(v).toLocaleString(this._loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); }
  _fmtP(value, unit) { return value == null || isNaN(value) ? "—" : `${this._num(value * unit.factor, unit.digits)} ${unit.label}`; }
  _fmtSigned(value, unit) { const s = this._fmtP(Math.abs(value), unit); return value >= 0 ? `+${s}` : `−${s}`; }
  _money(value, code) {
    const currency = this._currency(code), sign = value < 0 ? "−" : "", num = this._num(Math.abs(value), 2);
    return currency === "EUR" ? `${sign}${num} €` : `${sign}${num} ${currency}`;
  }
  _esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  _el(tag, attrs, parent) {
    const e = document.createElementNS(PA_SVG, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  _txt(parent, x, y, s, attrs = {}) { const e = this._el("text", { x, y, ...attrs }, parent); e.textContent = s; return e; }
}

/* Registrierung erst, wenn das HA-Frontend steht (Gründe siehe Preisampel 1.1: Scoped-Registry-Polyfill). */
function paRegister() {
  if (!customElements.get(PA_TAG)) customElements.define(PA_TAG, SmartflowPreisampelCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === PA_TAG)) {
    window.customCards.push({ type: PA_TAG, name: "SmartFlow Preisampel", description: "Preisstufen, Schwellen und Verlauf von Battery SmartFlow AI – mit Ladestand, Netzbezug und PV.", preview: false });
  }
  console.info(`%c SMARTFLOW-PREISAMPEL %c ${PA_VERSION} `, "background:#3ee08f;color:#0b2a47;font-weight:600", "background:#0b2a47;color:#eaf6ff");
}
(function waitForFrontend(started) {
  if (window.customElements.get("home-assistant") || Date.now() - started > 15000) { paRegister(); return; }
  setTimeout(() => waitForFrontend(started), 25);
})(Date.now());
