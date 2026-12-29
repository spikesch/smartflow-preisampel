![SmartFlow Preisampel](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/logo/icon-128.png)

# SmartFlow Preisampel

**Deutsch** · [English](README.en.md)

> **Inoffizielle Erweiterung** für [Battery SmartFlow AI](https://github.com/PalmManiac/battery-smartflow-ai).
> Sie stammt nicht von den Entwicklern von Battery SmartFlow AI, und die leisten dafür auch keinen Support.
> Fehler und Wünsche bitte [hier melden](https://github.com/spikesch/smartflow-preisampel/issues), nicht bei Battery SmartFlow AI.

Die Preisampel zeigt als Diagramm, wie Battery SmartFlow AI (kurz BSFAI) die kommenden Strompreise
einstuft – von „sehr billig“ bis „sehr teuer“ – und mit welchen Schwellen es lädt und entlädt.
Dazu zeigt sie den Ladestand deiner Akkus, den Netzbezug je Stunde und die PV-Leistung.
Mit dem eingebauten Simulator probierst du die Preis-Regler von BSFAI aus, ohne dass sich an der
Steuerung etwas ändert.

## So sieht sie aus

**Wattrio** (Standard) – passend zum Design von [Wattrio](https://github.com/spikesch/energiefluss): tiefblaue Karte mit Glas-Optik, die Netzbezug-Balken als Glasstäbe

![Preisampel in der Farbwelt Wattrio](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-wattrio-de.png)

Ein Tipp auf einen Netzbezug-Balken zeigt, wohin der Strom dieser Stunde ging:

![Antippen eines Netzbezug-Balkens](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-wattrio-de-klick.png)

**Neon** – dunkel, mit kräftigen Ampelfarben

![Preisampel in der Farbwelt Neon](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-neon-de.png)

**BSFAI** – in den Farben des Dashboards von Battery SmartFlow AI

![Preisampel in der Farbwelt BSFAI](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-bsfai-de.png)

Die Bilder zeigen Beispieldaten mit zwei Akkus. Die Farbwelt wählst du im Karten-Editor.

## Neu in 2.4

- **Zweite blaue Linie, gestrichelt:** der Preis des Stroms im Akku **inklusive Ladeverlusten**. Liegt der Strompreis
  darüber, lohnt sich Entladen (siehe [Kosten des Stroms im Akku](#kosten-des-stroms-im-akku))

## Neu in 2.3

- **Was hat der Strom im Akku gekostet?** Eine **blaue Linie** im Diagramm zeigt, was eine kWh gekostet hat, die gerade im
  Akku steckt. Liegt der Strompreis darüber, ist der Strom aus dem Akku billiger als der aus dem Netz
- **Lohnt sich Entladen?** Die Kopfzeile sagt es dazu, auch mit Ladeverlusten, z. B. „Strom im Akku: bezahlt 17,2 ct/kWh,
  mit Ladeverlusten 21,2 ct/kWh · Entladen lohnt sich: +5,3 ct/kWh“
- Beides ist eingeschaltet und lässt sich im Karten-Editor mit „Kosten des Stroms im Akku anzeigen“ abschalten
  (siehe [Kosten des Stroms im Akku](#kosten-des-stroms-im-akku))
- Mindestversion ist jetzt Home Assistant 2024.11

## Neu in 2.1

- **Nur noch öffentliche Entities:** Regler, Schwellen und Ladepreise liest die Preisampel aus den Entities von
  Battery SmartFlow AI, nicht mehr aus deren internen Funktionen
- **Eigene Sensorwahl:** Preisprognose, Ladestand, Akku-, Netz- und PV-Leistung und Akkugröße wählst du in der
  Preisampel selbst und kannst sie jederzeit über **Neu konfigurieren** ändern
- **Update ohne Handarbeit:** Deine bisherige Auswahl wird beim ersten Start übernommen
  (siehe [Update von 2.0 oder älter](#update-von-20-oder-älter))
- Die Karte zeigt als Währung nur noch gültige Drei-Buchstaben-Codes an

## Neu in 2.0

- **Ladestand-Kurve** des Akkus, den BSFAI steuert, mit eigener Achse rechts (0–100 %)
- **Weitere Ladestand-Linien**: einen beliebigen Ladestand-Sensor eintragen, z. B. für einen zweiten Akku
- **Netzbezug-Balken** je Stunde in kWh. Ein Tipp darauf zeigt, was gekauft wurde, was es ungefähr gekostet hat und
  **wohin es ging** – geschätzt aufgeteilt auf die Akkus und das Haus, z. B. „1,62 kWh: 0,90 in Akku 2, 0,38 in Zendure, 0,35 ins Haus“
- **PV-Kurve** mit der aktuellen Leistung
- **Akku-2-Leiste**: Hast du bei der Einrichtung die Leistungssensoren eines zweiten Akkus gewählt, zeigt eine zweite Leiste unter
  der BSFAI-Leiste, wann er geladen und entladen hat. Beide Leisten tragen dann die Namen der Akkus
- **Drei Farbwelten**: Wattrio, Neon und BSFAI
- **Eigenes Diagramm** – die Karte braucht kein apexcharts-card mehr

Die Sensoren für Ladestand, Akkuleistung, Netz und PV wählst du bei der [Einrichtung](#einrichtung). Ist dein Zendure-Gerät
in BSFAI 6 direkt angebunden (Cloud, lokales MQTT oder ZenSDK), kannst du Ladestand, Akkuleistung und PV leer lassen:
Dann nimmt die Preisampel die Sensoren, die BSFAI für das Gerät anlegt.

## Was sie zeigt

- **Preisstufen** als Farbflächen je 15-Minuten-Abschnitt: sehr billig · Talpreis · neutral · teuer · Peak · sehr teuer
- **Schwellen** als Linien: Ladeschwelle (Tal), Entladeschwelle, Peak-Schwelle sowie die festen Sehr-billig- und Sehr-teuer-Schwellen.
  Ein Tipp auf einen Eintrag der Legende blendet ihn ein oder aus
- **Strom im Akku** als blaue Linie: was eine kWh gekostet hat, die gerade im Akku steckt; gestrichelt inklusive Ladeverlusten
- **Verlauf**: eine Leiste unter dem Diagramm zeigt, was BSFAI tatsächlich getan hat (lädt · entlädt · bereit)
- **Zurückblättern**: mit ‹ › oben siehst du frühere Tage – Preise und die Schwellen, die BSFAI damals hatte, dazu Akku, Netzbezug und PV. So weit, wie Home Assistant den Verlauf aufhebt (normalerweise 10 Tage). Der Simulator gilt nur für heute.
- **Ladestand, Netzbezug und PV** (siehe [Neu in 2.0](#neu-in-20))
- **Simulator** mit fünf Schiebern: Talpreis-Abschlag, Peakpreis-Aufschlag, Gewinnmarge, Sehr-billig- und Sehr-teuer-Schwelle.
  Hat die BSFAI-Version keine Sehr-teuer-Schwelle, entfallen Stufe „sehr teuer“, ihre Linie und ihr Schieber; der Rest arbeitet unverändert.
  Darüber die **Ersparnis** über der Entladeschwelle je kWh und insgesamt in € – mit den echten und den Schieberwerten –
  und ein Knopf **„Optimieren“**, der Peakpreis-Aufschlag und Talpreis-Abschlag für die angezeigten Preise einstellt.
  Die Farben folgen sofort den Schiebern, BSFAI regelt währenddessen mit seinen echten Werten weiter.
  Erst **„In BSFAI übernehmen“** schreibt die geänderten Werte – nach einer Rückfrage – in die Regler von BSFAI.
- **Ersparnis** in der Kopfzeile und im Tooltip, am Schieber „Gewinnmarge“ zusätzlich der Betrag in ct (siehe [Was bedeutet die Ersparnis?](#was-bedeutet-die-ersparnis))
- **Sensor „Preisstufe“** mit der aktuellen Stufe, z. B. für eigene Automationen
- **Selbsttest**: Die Preisampel vergleicht ihre Schwellen laufend mit den Live-Werten von BSFAI und warnt auf der Karte,
  falls eine BSFAI-Version anders rechnet

Die Preisampel ist eine reine Anzeige. Sie trifft keine eigenen Entscheidungen und sagt nicht voraus, wann BSFAI
lädt: BSFAI berücksichtigt weit mehr als die Preisschwellen (PV-Überschuss, Ladestand, Lernplanung …).
Liegt ein Preis unter der Ladeschwelle, heißt das also nicht zwingend, dass BSFAI dann auch lädt.

### Wohin ging der Kauf?

Die Aufteilung im Fenster eines Netzbezug-Balkens ist eine **Schätzung** aus den Messwerten in Home Assistant,
gerechnet in 5-Minuten-Schritten: PV deckt zuerst das Haus, PV-Überschuss lädt die Akkus, den Rest der Ladung liefert
das Netz – aufgeteilt nach dem Anteil, den jeder Akku in diesen 5 Minuten geladen hat. Was vom Netzbezug übrig bleibt,
ging ins Haus. Die Werte sind keine Abrechnung und nicht als Nachweis gegenüber dem Energieversorger geeignet.

Einzelne Verbraucher kennt die Preisampel nicht.

## Voraussetzungen

- Home Assistant 2024.11 oder neuer
- [Battery SmartFlow AI](https://github.com/PalmManiac/battery-smartflow-ai), eingerichtet und laufend
  (getestet mit 5.1.x und 5.2.x, zuletzt 5.2.6; mit 6.0 geprüft, auch mit Energie-Bereichen aus mehreren Sensoren)
- Für Ladestand-, Netz- und PV-Kurven: die Sensoren sollten vom Recorder aufgezeichnet werden (Standard in Home Assistant)

Regler, Schwellen und Ladepreise liest die Preisampel aus den Entities von BSFAI, die Preise aus dem Sensor mit der
Preisprognose, den du auswählst – in der Regel derselbe wie in BSFAI (Tibber, Nord Pool, EPEX, aWATTar, Zonneplan …).

## Installation

### Über HACS

1. In HACS nach **SmartFlow Preisampel** suchen. Ist sie dort noch nicht zu finden: Menü ⋮ →
   **Benutzerdefinierte Repositories** → `https://github.com/spikesch/smartflow-preisampel` eintragen, Typ **Integration**
2. **SmartFlow Preisampel** herunterladen und Home Assistant neu starten

### Von Hand

`smartflow_preisampel.zip` aus dem [neuesten Release](https://github.com/spikesch/smartflow-preisampel/releases/latest) herunterladen, den Ordner
`config/custom_components/smartflow_preisampel` anlegen, die ZIP dort hinein entpacken und Home Assistant neu starten.

## Einrichtung

1. **Einstellungen → Geräte & Dienste → Integration hinzufügen → „SmartFlow Preisampel“**
2. Die BSFAI-Instanz auswählen (bei nur einer ist sie schon vorausgewählt)
3. Den Sensor mit der Preisprognose wählen. Alles Weitere ist freiwillig: Ladestand, Akku-, Netz- und PV-Leistung und ein
   zweiter Akku für die Kurven, die Akkugröße für die Ersparnis in € und „Optimieren“. Hast du in BSFAI die Teuer-Schwelle
   geändert, trage hier denselben Wert ein
4. Dashboard bearbeiten → **Karte hinzufügen** → **„SmartFlow Preisampel“**

Eine Dashboard-Ressource musst du nicht anlegen, die Integration lädt die Karte selbst.

Ändern lässt sich die Auswahl später im Menü ⋮ des Eintrags unter **Neu konfigurieren**.

### Update von 2.0 oder älter

Du musst nichts tun: Beim ersten Start übernimmt die Preisampel einmalig die Sensoren, die du in BSFAI eingestellt hast.
Wechselst du danach in BSFAI einen Sensor, stelle ihn auch in der Preisampel um (**Neu konfigurieren**).

### Karte per YAML

```yaml
type: custom:smartflow-preisampel-card
entity: sensor.preisampel_battery_smartflow_ai_preisstufe
theme: wattrio
extra_soc: sensor.akku_2_ladestand
extra_soc_name: Akku 2
```

| Option | Standard | Bedeutung |
|---|---|---|
| `entity` | – | Preisstufen-Sensor der Preisampel (Pflicht) |
| `title` | „Preisampel“ | Überschrift der Karte |
| `theme` | `wattrio` | Farbwelt: `wattrio`, `neon` oder `bsfai` |
| `height` | `340` | Höhe des Diagramms in Pixel (250–900) |
| `battery_name` | Name des Ladestand-Sensors | Name des Akkus, den BSFAI steuert – an der Linie und, wenn es einen zweiten Akku gibt, an der Verlaufsleiste |
| `show_history` | `true` | Verlaufsleiste anzeigen (was BSFAI getan hat) |
| `show_stored_cost` | `true` | Blaue Linien und Kopfzeile: was der Strom im Akku gekostet hat und ob sich Entladen lohnt (siehe [Kosten des Stroms im Akku](#kosten-des-stroms-im-akku)) |
| `show_simulator` | `true` | Simulator anzeigen |
| `simulation_on` | `true` | Simulator beim Öffnen eingeschaltet |
| `extra_soc` | – | Zusätzlicher Ladestand-Sensor, wird als eigene Linie gezeichnet |
| `extra_soc_name` | Name des Sensors | Name dieser Linie |
| `soc_lines` | – | Mehrere zusätzliche Linien: Liste aus Sensoren oder aus Einträgen mit `entity` und `name` |
| `second_name` | „Akku 2“ | Name des zweiten Akkus |
| `battery_power` | wie in der Integration | Akkuleistung in W (+ = Entladen), nur wenn du einen anderen Sensor willst |
| `grid_power` | wie in der Integration | Netzleistung in W (+ = Bezug), ein Sensor oder eine Liste |
| `pv_power` | wie in der Integration | PV-Leistung in W, ein Sensor oder eine Liste |
| `wattrio` | `false` | Akkus, Netzbezug und PV aus [Wattrio](https://github.com/spikesch/energiefluss) |

Die Karte folgt der Sprache von Home Assistant (Deutsch oder Englisch).

### Umstieg von 1.x

- Die Karte zeichnet jetzt selbst – **apexcharts-card wird nicht mehr gebraucht**.
- `bsfai_style: true` wählt automatisch die Farbwelt BSFAI. Den hellen Stil „Standard“ gibt es nicht mehr, alle
  Farbwelten sind dunkel.
- **Eigene Farben** (`colors`) gibt es vorerst nicht mehr; der Eintrag wird ignoriert. Wer sie vermisst, bitte
  [melden](https://github.com/spikesch/smartflow-preisampel/issues).
- Die übrigen Optionen bleiben gültig.

## Wie die Schwellen entstehen

Die Formeln sind denen von BSFAI nachgebaut. Für jeden Abschnitt rechnet die Preisampel mit den Preisen
**ab diesem Abschnitt** – so, wie BSFAI zu diesem Zeitpunkt gerechnet hätte:

- **Basis** = Mittel aller Preise ab diesem Abschnitt
- **Ladeschwelle (Tal)** = Basis × (1 − Talpreis-Abschlag)
- **Peak-Schwelle** = Basis + das Größere aus Basis × Peakpreis-Aufschlag und 10 % der Preisspanne
- **Entladeschwelle** aus Peak-Schwelle, durchschnittlichem Akku-Ladepreis plus Gewinnmarge und den
  weiteren Regeln von BSFAI

## Was bedeutet die Ersparnis?

Oben in der Kopfzeile und im Tooltip steht die **Ersparnis**, zum Beispiel „Entladen lohnt sich: +17,6 ct/kWh“:

> **Ersparnis = Netzpreis − was die kWh aus dem Akku gekostet hat**

Sie zeigt, um wie viel eine kWh aus dem Akku günstiger ist als dieselbe kWh aus dem Netz.

- **Positiv** (grün): Strom aus dem Akku ist billiger als Strom aus dem Netz – jede kWh spart diesen Betrag.
- **Negativ** (rot): Der Netzstrom ist gerade billiger als der Strom im Akku – Entladen würde mehr kosten.

Eine positive Ersparnis heißt nicht, dass BSFAI jetzt entlädt: Der Akku ist begrenzt, BSFAI hebt seine Energie für
die teuersten Stunden auf, wo sie am meisten spart. Entladen wird erst über der Entladeschwelle.

**Was die kWh aus dem Akku gekostet hat** („Akku-Strom kostet“ im Tooltip):

- Kennt die Preisampel die [Kosten des Stroms, der gerade im Akku steckt](#kosten-des-stroms-im-akku), rechnet sie damit.
- Sonst ist die Grundlage der **Ø Akku-Ladepreis** aus dem Kostenbuch von BSFAI: alle Netzladungen zum jeweiligen Preis
  plus PV-Ladungen zum entgangenen Einspeisepreis, gemittelt über alle geladenen kWh seit Beginn.
- **Ladeverluste kommen dazu.** Von jeder kWh, die in den Akku geht, kommt weniger wieder heraus. Die Preisampel
  teilt den Ladepreis deshalb durch den **gemessenen Wirkungsgrad**: kWh aus dem Akku ÷ kWh in den Akku, ebenfalls
  aus dem Kostenbuch von BSFAI. Beispiel: 18,9 ct Ladepreis ÷ 78 % Wirkungsgrad = **24,2 ct je kWh aus dem Akku**.
- Solange BSFAI noch weniger als 20 kWh geladen hat, ist dieses Verhältnis zu ungenau. Dann rechnet die Preisampel
  ohne Ladeverluste und sagt das im Tooltip dazu.

Bitte beachten: Mit dem Ø Akku-Ladepreis ist die Ersparnis eine **Durchschnittsbetrachtung**. Er ist ein Mittel über die ganze
Laufzeit, nicht der Preis der Energie, die gerade im Akku steckt. Der Wirkungsgrad ist eine Näherung – was der Akku
ins Netz statt ins Haus abgibt, zählt BSFAI nicht als Entladung.

### Kosten des Stroms im Akku

Die Preisampel rechnet mit dem Strom, der **jetzt** im Akku steckt, nicht mit dem Durchschnitt seit Beginn. Dieser Wert
gilt für die Kopfzeile, den Tooltip, die Ersparnis im Simulator und „Optimieren“; die Schwellen rechnen weiter wie BSFAI.
Wer das nicht möchte, schaltet im Karten-Editor **„Kosten des Stroms im Akku anzeigen“** aus. Dann gilt überall der
Ø Akku-Ladepreis von BSFAI.

Im Diagramm zeigt eine **blaue Linie**, was eine kWh gekostet hat, die jetzt im Akku steckt (ohne Ladeverluste). Liegt der
Strompreis darüber, ist der Strom aus dem Akku billiger als der aus dem Netz.

Die **gestrichelte blaue Linie** zeigt denselben Preis **inklusive Ladeverlusten**: Liegt der Strompreis über ihr, lohnt sich
Entladen. Sie erscheint, sobald BSFAI genug gemessen hat, um den Wirkungsgrad zu kennen (ab 20 kWh geladener Energie).

Ein Tipp auf „Strom im Akku“ oder „inkl. Ladeverlusten“ in der Legende blendet die Linie aus; ist der Akku leer, gibt es
keine.

Dafür spielt die Karte die letzten 5 Tage in 5-Minuten-Schritten nach:

- Jede Ladung mischt ihren Preis in den Akku-Inhalt. Entladen macht den Inhalt kleiner, ändert aber den Preis je kWh nicht.
  Ist der Akku auf dem minimalen Ladestand, beginnt die Rechnung neu.
- **Netzstrom** zählt zum Preis beim Laden, **PV-Überschuss** zur entgangenen Einspeisevergütung, Strom aus einem
  **zweiten Akku** zum Netzpreis in dem Moment.
- **Entladen lohnt sich**, wenn der Preis jetzt höher ist als diese Kosten samt Ladeverlusten. BSFAI kann trotzdem warten,
  wenn noch teurere Stunden kommen.

Nötig sind Ladestand, Akkuleistung und der BSFAI-Sensor „Aktuell Bezugspreis“ im Verlauf von Home Assistant. Ist der Preis
für mehr als 30 % des Inhalts unbekannt, fehlen die blauen Linien, und die Karte rechnet mit dem Ø Akku-Ladepreis.
Wie die Aufteilung des Netzbezugs ist das eine Schätzung aus Messwerten.

### Ersparnis im Simulator – je kWh und insgesamt

Im Simulator steht, was der Akku von jetzt bis zum Ende der Preisvorschau (so weit der Graph reicht) über der
Entladeschwelle einbringt, zum Beispiel:

> Bis Fr 24:00 über der Entladeschwelle: Ø **18,4 ct/kWh** (9,3 h) · ≈ **0,91 €** → mit den Schieberwerten: Ø **26,2 ct/kWh** (0,8 h) · ≈ **0,11 €**

- **Ø je kWh:** die Ersparnis gemittelt über alle Viertelstunden, in denen der Preis die Entladeschwelle erreicht.
  In Klammern steht, wie viele Stunden das sind.
- **≈ € insgesamt:** die geschätzte Ersparnis für den ganzen Zeitraum – dieselbe Rechnung, die auch der Knopf
  „Optimieren“ verwendet (siehe dort). Sie berücksichtigt, wie viel Energie der Akku hat und wann er leer ist.
- Beides zusammen zeigt den Zielkonflikt: Eine höhere Schwelle spart je kWh mehr, betrifft aber weniger Stunden –
  im Beispiel 26,2 ct statt 18,4 ct je kWh, insgesamt aber nur 0,11 € statt 0,91 €. Maßgeblich ist der Betrag
  insgesamt.
- Sobald ein Schieber verstellt ist, stehen die Werte mit den Schieberwerten daneben. Den Betrag in € zeigt die
  Preisampel nur, wenn BSFAI Akkugröße, Ladestand und Grundlast liefert.

### Knopf „Optimieren“

Der Knopf **„Optimieren“** im Simulator sucht die Einstellung von **Peakpreis-Aufschlag** und
**Talpreis-Abschlag**, mit der die geschätzte Ersparnis bis zum Ende der Preisvorschau am größten ist, und stellt
die Schieber darauf. Darunter steht, wie sich die geschätzte Ersparnis dadurch ändert, z. B.
„geschätzte Ersparnis 0,11 € → 0,91 €“. Gewinnmarge und die festen Schwellen bleiben unverändert.

- **Nur in der Simulation.** Der Knopf verstellt ausschließlich die Schieber. BSFAI regelt weiter mit seinen echten
  Werten – die Optimierung wirkt erst, wenn du sie mit **„In BSFAI übernehmen“** überträgst.
- **Gilt nur für die angezeigten Preise.** Optimiert wird auf die Preise von jetzt bis zum Ende der Preisvorschau
  (so weit der Graph reicht). BSFAI behält die Einstellung aber, bis du sie wieder änderst – mit den Preisen von
  morgen kann ein anderer Wert besser sein. Es lohnt sich, die Optimierung bei neuen Preisen erneut anzusehen.
- **Vereinfachte Rechnung.** Für die Schätzung entlädt der Akku ab jetzt der Reihe nach in jeder Viertelstunde über
  der Entladeschwelle (Verbrauch = Grundlast aus BSFAI, höchstens die Entladeleistung) und lädt im Tal nach, wenn
  eine spätere Preisspitze den Preis um die Gewinnmarge übersteigt. PV-Überschuss, der tatsächliche Verbrauch und
  weitere Regeln von BSFAI (z. B. Lernplanung) fließen nicht ein. Das Ergebnis ist deshalb ein Richtwert.
- **Warum nicht auf die Ø Ersparnis je kWh?** Je höher die Entladeschwelle, desto höher die Ersparnis je kWh – aber in
  immer weniger Stunden, bis ein Teil des Akkus ungenutzt bleibt. Optimiert wird deshalb auf die **Ersparnis
  insgesamt** in Euro. Energie, die am Ende der Preisvorschau noch im Akku ist, zählt dabei weder als Gewinn noch als
  Verlust.
- Bei gleich guten Ergebnissen wählt der Knopf die Einstellung, die am nächsten an den bisherigen Werten liegt.
- Für die Rechnung braucht die Preisampel Akkugröße, Ladestand, Grenzen, Leistungen und Grundlast aus BSFAI. Fehlt
  etwas davon, sagt der Knopf, was. Fehlt nur die Akkugröße, kannst du sie selbst eintragen: Menü ⋮ →
  **Neu konfigurieren** → „Nutzbare Akkugröße“.

### Der Regler „Gewinnmarge“

Am Schieber „Gewinnmarge“ zeigt die Preisampel neben den Prozent auch den Betrag in ct, der beim Verschieben
mitläuft (z. B. „20 % · 3,8 ct/kWh“). BSFAI nutzt die Gewinnmarge an zwei Stellen:

- **Entladen:** BSFAI hält preisbasiertes Entladen erst ab **Ø Ladepreis + Gewinnmarge** für sinnvoll. Die Prozent
  beziehen sich auf den Ø Ladepreis, **nicht** auf den aktuellen Strompreis: 20 % von 18,9 ct = **3,8 ct** – das ist
  der Betrag am Schieber. Er wandert nicht mit der Preiskurve, sondern ändert sich nur, wenn du den Schieber
  bewegst oder – langsam – wenn sich der Ø Ladepreis durch neue Ladungen verschiebt.
- **Laden aus dem Netz im Tal:** BSFAI lädt nur nach, wenn danach noch eine Preisspitze kommt, die mindestens
  **Preis jetzt + Gewinnmarge** erreicht. Hier beziehen sich die Prozent auf den Preis der Viertelstunde.
- Ladeverluste rechnet BSFAI an dieser Stelle nicht gesondert ein. Wer sie über die Gewinnmarge mit abdecken möchte,
  braucht mindestens **1 ÷ Wirkungsgrad − 1**, bei 78 % also rund **28 %**.
- Die Gewinnmarge geht zu 30 % in die Entladeschwelle ein, die übrigen 70 % kommen vom Markt (82 % der
  Peak-Schwelle). Bei günstig geladenem Akku verschiebt der Regler die Entladeschwelle deshalb nur wenig; wichtig
  wird er an Tagen, an denen die Strompreise nah an den Akku-Kosten liegen.

## Bitte beachten

- **Abhängigkeit von BSFAI:** Die Preisampel liest die Entities von BSFAI und baut deren Formeln nach. Ein BSFAI-Update
  kann beides ändern. Dann meldet die Integration die fehlende Entity oder der Selbsttest warnt – bitte
  [hier melden](https://github.com/spikesch/smartflow-preisampel/issues).
- **„In BSFAI übernehmen“ ändert echte Einstellungen deines Speichers.** Die Nutzung erfolgt auf eigenes Risiko.
  Gesetzt werden nur die Regler, die du verschoben hast, und nur innerhalb der Grenzen, die BSFAI selbst vorgibt.
- Die Preisampel enthält keinen Code von Battery SmartFlow AI, sie ruft die installierte Integration nur zur Laufzeit auf.

## Fehler melden

Wenn etwas nicht stimmt, helfen diese beiden Wege beim Fehlerbericht:

1. **Diagnose herunterladen** – *Einstellungen → Geräte & Dienste → SmartFlow Preisampel → ⋮ → Diagnose
   herunterladen*. Die Datei enthält die Versionen (Preisampel, BSFAI, Home Assistant), die gefundenen BSFAI-Regler
   mit ihren Werten, Akkudaten, Wirkungsgrad, Selbsttest, eine Zusammenfassung der Preisdaten (Anzahl, Lücken) und
   die **letzten Fehler und Hinweise mit Zeitpunkt** – auch dann, wenn die Einrichtung fehlschlägt. Preisreihen und
   Zugangsdaten sind nicht enthalten.
2. **Debug-Protokollierung** – auf derselben Seite *⋮ → Debug-Protokollierung aktivieren*, das Problem nachstellen,
   dann *Debug-Protokollierung deaktivieren*. Home Assistant bietet danach das Protokoll zum Herunterladen an.

Beides bitte an ein [Issue](https://github.com/spikesch/smartflow-preisampel/issues) anhängen.

## Für Entwickler

`tests/harness/` ist ein Prüfstand, der die Karte ohne Home Assistant im Browser zeigt:

```bash
python -m http.server 8765
```

Dann `http://localhost:8765/tests/harness/index.html?snap=demo` öffnen – mit Beispieldaten aus `demo.json`
(neu erzeugen mit `python tests/harness/make_demo.py`). Weitere Parameter: `theme=wattrio|neon|bsfai`, `lang=en`.

Mit den eigenen Daten:

```bash
HA_URL=http://homeassistant.local:8123 HA_TOKEN=<langlebiger Token> python tests/harness/make_snapshot.py
```

Dann `index.html` ohne `snap` öffnen. `snapshot.json` enthält deine echten Daten und wird nicht eingecheckt.

## Danke & Lizenz

Danke an [PalmManiac](https://github.com/PalmManiac) für Battery SmartFlow AI – ohne die Integration gäbe es hier
nichts anzuzeigen. Entwickelt mit Unterstützung von KI (Claude von Anthropic).

Lizenz: [MIT](LICENSE). Genannte Produkt- und Firmennamen gehören ihren jeweiligen Inhabern.
