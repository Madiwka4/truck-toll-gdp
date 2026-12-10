# Truck toll and GDP by district

Live page: https://madiwka4.github.io/truck-toll-gdp/

A plain web page comparing truck toll traffic with GDP for the districts of Saarland (6) and
Rheinland-Pfalz (36), 2019 to 2026. Pick a state and the truck data (toll-km or passages) and
move the year slider: a truck map and a GDP map are shown side by side, with a table of all
districts. Below, one district over time: monthly since 2019 and daily for the last 12 months,
as zoomable line charts, plus a year-by-year table.

Seminar project "Estimating Regional Development from Truck Toll Data in Germany"
(Madi Turgunov, Tim Kruse, Timo Treitz).

## Files

- `index.html`, `app.js`: the page, no build step. The charts use the basic build of
  [Plotly](https://plotly.com/javascript/) 2.35.2 from jsDelivr.
- `data/saarland.json`, `data/rheinland-pfalz.json`: district outlines (as SVG paths), yearly
  and monthly values and colour classes.
- `data/saarland-daily.json`, `data/rheinland-pfalz-daily.json`: toll-km and passages per
  district and day for the last 12 months.

## Data

- Truck toll-km and passages per toll segment and month: BALM, Mautdaten Bund. 2019 to 2021 are
  derived from the fees paid at 2022 rates per segment and truck class; tested on February 2022
  to within 0.01 %. Segments are split between districts by length.
- Daily values: Lkw-Verkehrsportal daily layer (about the last 12 months), split between
  districts the same way; their monthly sums match the BALM months to within 0.1 %.
- District GDP (current prices, up to 2024): Statistische Ämter des Bundes und der Länder,
  VGR der Länder, Kreisergebnisse.
- 2026* is the latest 12 months (Nov 2025 to Oct 2026).

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
