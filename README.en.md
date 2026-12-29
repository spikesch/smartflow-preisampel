![SmartFlow Preisampel](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/logo/icon-128.png)

# SmartFlow Preisampel (price traffic light)

[Deutsch](README.md) · **English**

> **Unofficial add-on** for [Battery SmartFlow AI](https://github.com/PalmManiac/battery-smartflow-ai).
> It is not made by the developers of Battery SmartFlow AI, and they do not provide support for it.
> Please report bugs and ideas [here](https://github.com/spikesch/smartflow-preisampel/issues), not to Battery SmartFlow AI.

The price traffic light shows as a chart how Battery SmartFlow AI (BSFAI) rates the upcoming electricity
prices – from “very cheap” to “very expensive” – and which thresholds it uses to charge and discharge.
It also shows the state of charge of your batteries, the grid import per hour and the PV power.
The built-in simulator lets you try BSFAI's price settings without changing how your battery is controlled.

## What it looks like

**Wattrio** (default) – matching the design of [Wattrio](https://github.com/spikesch/energiefluss): deep blue card in a glass look, with the grid import bars as glass columns

![Price traffic light, Wattrio colour scheme](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-wattrio-en.png)

Tapping a grid import bar shows where that hour's electricity went:

![Tapping a grid import bar](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-wattrio-en-klick.png)

**Neon** – dark, with strong traffic light colours

![Price traffic light, Neon colour scheme](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-neon-en.png)

**BSFAI** – in the colours of the Battery SmartFlow AI dashboard

![Price traffic light, BSFAI colour scheme](https://raw.githubusercontent.com/spikesch/smartflow-preisampel/main/docs/preisampel-bsfai-en.png)

The pictures show sample data with two batteries. You choose the colour scheme in the card editor.

## New in 2.4

- **Second blue line, dashed:** the cost of the energy in the battery **including charging losses**. When the electricity
  price is above it, discharging pays off (see [Cost of the energy in the battery](#cost-of-the-energy-in-the-battery))

## New in 2.3

- **What did the energy in the battery cost?** A **blue line** in the chart shows what one kWh that is in the battery right
  now has cost. When the electricity price is above it, energy from the battery is cheaper than from the grid
- **Does discharging pay off?** The header tells you, including charging losses, e.g. “Energy in the battery: paid
  17.2 ct/kWh, 21.2 ct/kWh incl. charging losses · Discharging pays off: +5.3 ct/kWh”
- Both are switched on and can be switched off in the card editor with “Show the cost of the energy in the battery”
  (see [Cost of the energy in the battery](#cost-of-the-energy-in-the-battery))
- The minimum version is now Home Assistant 2024.11

## New in 2.1

- **Public entities only:** settings, thresholds and charge prices are read from Battery SmartFlow AI's entities,
  no longer from its internal functions
- **Your own sensor selection:** price forecast, state of charge, battery, grid and PV power and battery size are
  chosen in the price traffic light itself and can be changed any time via **Reconfigure**
- **Nothing to do when updating:** your previous selection is taken over on first start
  (see [Updating from 2.0 or earlier](#updating-from-20-or-earlier))
- The card only displays valid three-letter currency codes

## New in 2.0

- **State of charge curve** of the battery BSFAI controls, with its own axis on the right (0–100 %)
- **More state of charge lines**: add any state of charge sensor, e.g. for a second battery
- **Grid import bars** per hour in kWh. Tapping one shows what was bought, roughly what it cost and **where it went** –
  an estimated split between the batteries and the house, e.g. “1.62 kWh: 0.90 into battery 2, 0.38 into Zendure, 0.35 into the house”
- **PV curve** with the current power
- **Battery 2 strip**: if you chose the power sensors of a second battery during setup, a second strip below the BSFAI
  strip shows when it charged and discharged. Both strips then carry the battery names
- **Three colour schemes**: Wattrio, Neon and BSFAI
- **Own chart** – the card no longer needs apexcharts-card

You choose the sensors for state of charge, battery power, grid and PV during [setup](#setup). If your Zendure device is
connected directly in BSFAI 6 (cloud, local MQTT or ZenSDK), you can leave state of charge, battery power and PV empty:
the price traffic light then uses the sensors BSFAI creates for the device.

## What it shows

- **Price levels** as coloured areas per 15-minute slot: very cheap · valley · neutral · expensive · peak · very expensive
- **Thresholds** as lines: charge threshold (valley), discharge threshold, peak threshold and the fixed
  very-cheap and very-expensive thresholds. Tapping a legend entry shows or hides it
- **Energy in the battery** as a blue line: what one kWh that is in the battery right now has cost; dashed including charging losses
- **History**: a strip below the chart shows what BSFAI actually did (charging · discharging · idle)
- **Previous days**: use ‹ › at the top to page back – prices and the thresholds BSFAI used back then, plus battery, grid import and PV. As far back as Home Assistant keeps its history (usually 10 days). The simulator only applies to today.
- **State of charge, grid import and PV** (see [New in 2.0](#new-in-20))
- **Simulator** with five sliders: valley discount, peak markup, profit margin, very-cheap and very-expensive threshold.
  If the BSFAI version has no very-expensive threshold, the "very expensive" level, its line and its slider are left out; everything else works as before.
  Above them the **saving** above the discharge threshold per kWh and in total in € – with the real and the slider values –
  and an **“Optimise”** button that sets peak markup and valley discount for the prices shown.
  The colours follow the sliders instantly while BSFAI keeps running on its real settings.
  Only **“Apply to BSFAI”** writes the changed values – after asking you – to BSFAI's settings.
- **Saving** in the header and the tooltip, the “profit margin” slider also shows its amount in ct (see [What does the saving mean?](#what-does-the-saving-mean))
- **“Price level” sensor** with the current level, e.g. for your own automations
- **Self-test**: the price traffic light continuously compares its thresholds with BSFAI's live values and
  shows a warning on the card if a BSFAI version calculates differently

The price traffic light only visualises. It makes no decisions of its own and does not predict when BSFAI
will charge: BSFAI considers much more than the price thresholds (PV surplus, state of charge, learned planning …).
A price below the charge threshold therefore does not necessarily mean BSFAI will charge.

### Where did the purchase go?

The split shown for a grid import bar is an **estimate** from the measurements in Home Assistant, calculated in
5-minute steps: PV covers the house first, PV surplus charges the batteries, the grid supplies the rest of the
charging – split by how much each battery charged in those 5 minutes. Whatever is left of the grid import went into
the house. The values are not a bill and not suitable as evidence towards your energy supplier.

The price traffic light does not know individual appliances.

## Requirements

- Home Assistant 2024.11 or newer
- [Battery SmartFlow AI](https://github.com/PalmManiac/battery-smartflow-ai), set up and running
  (tested with 5.1.x and 5.2.x, most recently 5.2.6; checked against 6.0, including energy scopes made of several sensors)
- For the state of charge, grid and PV curves the sensors should be recorded by the recorder (Home Assistant default)

Settings, thresholds and charge prices are read from BSFAI's entities, the prices from the price forecast sensor you
choose – usually the same one as in BSFAI (Tibber, Nord Pool, EPEX, aWATTar, Zonneplan …).

## Installation

### Via HACS

1. Search HACS for **SmartFlow Preisampel**. If it is not listed yet: menu ⋮ → **Custom repositories** →
   add `https://github.com/spikesch/smartflow-preisampel`, type **Integration**
2. Download **SmartFlow Preisampel** and restart Home Assistant

### Manually

Download `smartflow_preisampel.zip` from the [latest release](https://github.com/spikesch/smartflow-preisampel/releases/latest), create the folder
`config/custom_components/smartflow_preisampel`, unpack the ZIP into it and restart Home Assistant.

## Setup

1. **Settings → Devices & services → Add integration → “SmartFlow Preisampel”**
2. Select the BSFAI instance (preselected if there is only one)
3. Choose the price forecast sensor. Everything else is optional: state of charge, battery, grid and PV power and a second
   battery for the curves, the battery size for the saving in € and “Optimise”. If you changed the expensive threshold
   in BSFAI, enter the same value here
4. Edit a dashboard → **Add card** → **“SmartFlow Preisampel”**

There is no need to add a dashboard resource – the integration loads the card itself.

You can change the selection later via **Reconfigure** in the entry's ⋮ menu.

### Updating from 2.0 or earlier

There is nothing to do: on first start the price traffic light takes over, once, the sensors you set up in BSFAI.
If you change a sensor in BSFAI afterwards, change it here as well (**Reconfigure**).

### Card in YAML

```yaml
type: custom:smartflow-preisampel-card
entity: sensor.preisampel_battery_smartflow_ai_preisstufe
theme: wattrio
extra_soc: sensor.battery_2_soc
extra_soc_name: Battery 2
```

| Option | Default | Meaning |
|---|---|---|
| `entity` | – | Price level sensor of the price traffic light (required) |
| `title` | “Price traffic light” | Card title |
| `theme` | `wattrio` | Colour scheme: `wattrio`, `neon` or `bsfai` |
| `height` | `340` | Chart height in pixels (250–900) |
| `battery_name` | name of the state of charge sensor | Name of the battery BSFAI controls – on its line and, if there is a second battery, on the history strip |
| `show_history` | `true` | Show the history strip (what BSFAI did) |
| `show_stored_cost` | `true` | Blue lines and header: what the energy in the battery has cost and whether discharging pays off (see [Cost of the energy in the battery](#cost-of-the-energy-in-the-battery)) |
| `show_simulator` | `true` | Show the simulator |
| `simulation_on` | `true` | Simulator switched on when the card opens |
| `extra_soc` | – | Additional state of charge sensor, drawn as its own line |
| `extra_soc_name` | sensor name | Name of that line |
| `soc_lines` | – | Several additional lines: a list of sensors or of entries with `entity` and `name` |
| `second_name` | “Battery 2” | Name of the second battery |
| `battery_power` | as in the integration | Battery power in W (+ = discharging), only if you want a different sensor |
| `grid_power` | as in the integration | Grid power in W (+ = import), one sensor or a list |
| `pv_power` | as in the integration | PV power in W, one sensor or a list |
| `wattrio` | `false` | Batteries, grid import and PV from [Wattrio](https://github.com/spikesch/energiefluss) |

The card follows the Home Assistant language (German or English).

### Upgrading from 1.x

- The card now draws its own chart – **apexcharts-card is no longer needed**.
- `bsfai_style: true` automatically selects the BSFAI colour scheme. The light “Standard” style is gone, all colour
  schemes are dark.
- **Custom colours** (`colors`) are not available for now; the setting is ignored. If you miss them, please
  [let us know](https://github.com/spikesch/smartflow-preisampel/issues).
- All other options keep working.

## How the thresholds are calculated

The formulas are re-implemented from BSFAI. For every slot the price traffic light uses the prices
**from that slot onwards** – just as BSFAI would have calculated at that moment:

- **Base** = average of all prices from that slot onwards
- **Charge threshold (valley)** = base × (1 − valley discount)
- **Peak threshold** = base + the larger of base × peak markup and 10 % of the price range
- **Discharge threshold** from the peak threshold, the average battery charge price plus profit margin and
  BSFAI's further rules

## What does the saving mean?

The card header and the tooltip show the **saving**, for example “Discharging pays off: +17.6 ct/kWh”:

> **Saving = grid price − what one kWh from the battery has cost**

It shows how much cheaper one kWh from the battery is than the same kWh from the grid.

- **Positive** (green): energy from the battery is cheaper than energy from the grid – every kWh saves this amount.
- **Negative** (red): grid energy is currently cheaper than the energy in the battery – discharging would cost more.

A positive saving does not mean BSFAI discharges now: the battery is limited and BSFAI keeps its energy for the most
expensive hours, where it saves the most. It only discharges above the discharge threshold.

**What one kWh from the battery has cost** (“Battery energy costs” in the tooltip):

- If the price traffic light knows the [cost of the energy that is in the battery right now](#cost-of-the-energy-in-the-battery), it uses that.
- Otherwise it is based on the **average battery charge price** from BSFAI's cost ledger: all grid charging at its price plus
  PV charging at the feed-in tariff you gave up, averaged over every kWh charged since the start.
- **Charging losses come on top.** Less comes out of the battery than went in. The price traffic light therefore
  divides the charge price by the **measured efficiency**: kWh out of the battery ÷ kWh into the battery, also from
  BSFAI's cost ledger. Example: 18.9 ct charge price ÷ 78 % efficiency = **24.2 ct per kWh out of the battery**.
- While BSFAI has charged less than 20 kWh in total, this ratio is too unreliable. The card then calculates without
  losses and says so in the tooltip.

Please note: with the average charge price the saving is an **average view**. It is averaged over the whole runtime, not the price of
the energy currently in the battery. The efficiency is an approximation – energy the battery exports to the grid
instead of the house is not counted as discharge by BSFAI.

### Cost of the energy in the battery

The price traffic light uses the energy that is in the battery **right now**, not the average since the beginning. This value
applies to the header, the tooltip, the saving in the simulator and “Optimise”; the thresholds are still calculated like
BSFAI does. If you do not want this, switch off **“Show the cost of the energy in the battery”** in the card editor. BSFAI's
average charge price is then used everywhere.

In the chart a **blue line** shows what one kWh that is in the battery now has cost (without charging losses). When the
electricity price is above it, energy from the battery is cheaper than from the grid.

The **dashed blue line** shows the same cost **including charging losses**: when the electricity price is above it,
discharging pays off. It appears once BSFAI has measured enough to know the efficiency (from 20 kWh of charged energy).

Tap “Energy in battery” or “incl. charging losses” in the legend to hide a line; when the battery is empty there is none.

To do so, the card replays the last 5 days in 5-minute steps:

- Every charge mixes its price into the battery content. Discharging reduces the content but does not change the price per
  kWh. When the battery reaches its minimum state of charge, the calculation starts afresh.
- **Grid energy** counts at the price when it was charged, **PV surplus** at the feed-in tariff you gave up, energy from a
  **second battery** at the grid price at that moment.
- **Discharging pays off** when the current price is higher than this cost including charging losses. BSFAI may still wait
  if more expensive hours are coming.

This needs the state of charge, the battery power and the BSFAI sensor for the current grid price in the Home Assistant
history. If the price is unknown for more than 30 % of the content, there are no blue lines and the card uses the average
charge price. Like the split of the grid import, this is an estimate based on measurements.

### Saving in the simulator – per kWh and in total

The simulator shows what the battery brings from now until the end of the price forecast (as far as the chart goes)
above the discharge threshold, for example:

> Until Fri 24:00 above the discharge threshold: avg. **18.4 ct/kWh** (9.3 h) · ≈ **€0.91** → with the slider values: avg. **26.2 ct/kWh** (0.8 h) · ≈ **€0.11**

- **Average per kWh:** the saving averaged over every quarter hour in which the price reaches the discharge threshold.
  The brackets show how many hours that is.
- **≈ € in total:** the estimated saving for the whole period – the same calculation the “Optimise” button uses (see
  there). It takes into account how much energy the battery has and when it runs empty.
- Together they show the trade-off: a higher threshold saves more per kWh but covers fewer hours – in the example
  26.2 ct instead of 18.4 ct per kWh, but only €0.11 instead of €0.91 in total. The total is what counts.
- As soon as a slider is moved, the values with the slider settings appear next to it. The euro amount is only shown
  when BSFAI provides battery capacity, state of charge and base load.

### “Optimise” button

The **“Optimise”** button in the simulator searches for the **peak markup** and **valley discount** that give the
highest estimated saving until the end of the price forecast and sets the sliders accordingly. Below it shows how the
estimated saving changes, e.g. “estimated saving €0.11 → €0.91”. Profit margin and the fixed thresholds stay as
they are.

- **Simulation only.** The button only moves the sliders. BSFAI keeps running on its real settings – the optimisation
  only takes effect once you transfer it with **“Apply to BSFAI”**.
- **Valid only for the prices shown.** It optimises for the prices from now until the end of the price forecast (as
  far as the chart goes). BSFAI keeps the setting until you change it again – with tomorrow's prices a different value
  may be better. It is worth looking at the optimisation again when new prices arrive.
- **Simplified calculation.** For the estimate the battery discharges from now on in every quarter hour above the
  discharge threshold (consumption = BSFAI base load, at most the discharge power) and recharges at valley prices when
  a later price peak exceeds the price by the profit margin. PV surplus, your actual consumption and further BSFAI
  rules (e.g. learned planning) are not included. The result is therefore a guide value.
- **Why not the average saving per kWh?** The higher the discharge threshold, the higher the saving per kWh – but in
  fewer and fewer hours, until part of the battery remains unused. The button therefore optimises the **total saving**
  in euros. Energy still in the battery at the end of the price forecast counts as neither gain nor loss.
- If several settings are equally good, the button picks the one closest to the current values.
- The calculation needs battery capacity, state of charge, limits, power values and base load from BSFAI. If any of
  them is missing, the button says which. If only the battery size is missing, you can enter it yourself: ⋮ menu →
  **Reconfigure** → “Usable battery size”.

### The “profit margin” setting

Next to the “profit margin” slider the price traffic light shows the amount in ct as well, following the slider as
you move it (e.g. “20 % · 3.8 ct/kWh”). BSFAI uses the profit margin in two places:

- **Discharging:** BSFAI only considers price-based discharging worthwhile from **average charge price + profit
  margin**. The percentage refers to the average charge price, **not** the current electricity price: 20 % of
  18.9 ct = **3.8 ct** – the amount shown at the slider. It does not follow the price curve; it only changes when you
  move the slider or – slowly – when new charging shifts the average charge price.
- **Grid charging at valley prices:** BSFAI only recharges if a later price peak reaches at least **current price +
  profit margin**. Here the percentage refers to the price of that quarter hour.
- BSFAI does not add charging losses separately here. If you want the profit margin to cover them as well, you need at
  least **1 ÷ efficiency − 1**, i.e. about **28 %** at 78 % efficiency.
- The profit margin makes up 30 % of the discharge threshold, the other 70 % come from the market (82 % of the peak
  threshold). With a cheaply charged battery the setting therefore moves the discharge threshold only a little; it
  matters on days when electricity prices are close to the battery cost.

## Please note

- **Dependence on BSFAI:** the price traffic light reads BSFAI's entities and re-implements its formulas. A BSFAI update
  can change either. The integration then reports the missing entity or the self-test warns – please report it
  [here](https://github.com/spikesch/smartflow-preisampel/issues).
- **“Apply to BSFAI” changes real settings of your battery.** Use at your own risk. Only the sliders you moved
  are written, and only within the limits BSFAI itself defines.
- The price traffic light contains no code from Battery SmartFlow AI; it only calls the installed integration at runtime.

## Reporting problems

If something is wrong, these two ways help with a bug report:

1. **Download diagnostics** – *Settings → Devices & services → SmartFlow Preisampel → ⋮ → Download diagnostics*.
   The file contains the versions (price traffic light, BSFAI, Home Assistant), the BSFAI settings found and their
   values, battery data, efficiency, self-test, a summary of the price data (count, gaps) and the **latest errors and
   notes with timestamps** – even if the setup fails. Price series and credentials are not included.
2. **Debug logging** – on the same page *⋮ → Enable debug logging*, reproduce the problem, then *Disable debug
   logging*. Home Assistant then offers the log for download.

Please attach both to an [issue](https://github.com/spikesch/smartflow-preisampel/issues).

## For developers

`tests/harness/` is a test bench that renders the card in a browser without Home Assistant:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765/tests/harness/index.html?snap=demo` – with sample data from `demo.json`
(regenerate with `python tests/harness/make_demo.py`). More parameters: `theme=wattrio|neon|bsfai`, `lang=en`.

With your own data:

```bash
HA_URL=http://homeassistant.local:8123 HA_TOKEN=<long-lived token> python tests/harness/make_snapshot.py
```

Then open `index.html` without `snap`. `snapshot.json` contains your real data and is not committed.

## Thanks & licence

Thanks to [PalmManiac](https://github.com/PalmManiac) for Battery SmartFlow AI – without it there would be
nothing to show. Developed with the help of AI (Claude by Anthropic).

Licence: [MIT](LICENSE). Product and company names mentioned belong to their respective owners.
