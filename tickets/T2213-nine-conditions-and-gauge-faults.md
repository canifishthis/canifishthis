# T2213 — Conditions and gauge pages: dams, floods, tides and the river's own gauge told right

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2213 | Conditions and gauge pages: dams, floods, tides and the river's own gauge told right | IN PROGRESS | | The pick for large text, the Mac's look on both phones, the merge, the feeds worker's deploy |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, nine cards of the findings page (`hunt3-screens-` dams, own-forecast, no-gauge-here, deadman, tide, silent, rising-line, gauge-list, gauge-page).

## Owner
- [x] 2027-01-02 — "yes" on each of the nine cards, whose new words are in it: "No gauge here fits this part of the river. The app uses nearby rivers.", "Today", "Rising fast Wed",
  "Rising fast: high today".
- [x] 2027-01-02 — on own-forecast: "we dont wanna move to line of own tho reest good. maybe we can do something else for it" (the day letters with large text: two other ways are on a card)

## What changed
- **Below a dam.** The list of the 53 gauges and what stands above them is in the feed's `index.json`, so "Below a dam. Flow can jump without warning." shows while our own forecast
  is off and with no signal. Where a dam's releases can't be told (25 gauges, the Seton among them) no forecast is shown, no arrow stands, and the map colours no day ahead of a river whose
  own gauge is one of them (`damLeads`).
- **The forecast list** on the map names the one area it is about.
- **A gauge on this water that the estimate does not use** (Kingcome, Thompson at Kamloops, Deadman): the approved line, and the gauge's row right under the word.
- **Deadman (08LF027)** is on the list of gauges whose zero moved. A gauge that sends its level and no flow is now judged by the last day it sent both (`levelAloneOnRating`).
- **Tide.** A tidal gauge has the plain chart, and the average of 25 hours as its number, with "Level now: 4.02 m" under it.
- **A silent gauge** has the red line too, and Past year opens on the newest day there is.
- **The red line and the table** tell a change later today, where the forecast itself makes one (a flat forecast that starts beside the reading gives no "Today" row); the table's day names fit with large text; where only the low-water forecast (ELF) runs there is no red line and no arrow.
- **The river page's list of gauges** says how high each one is, not its share.
- **The gauge page** has the water's temperature. The website's own gauge page shows the same cards as the app, and the website has no "Open on the website" button.
- **The gauge pictures** (Google and shared links) follow the page below dams, never draw the low-water forecast or our own, and have no five steps where the tide moves the level or nobody can tell it high or low.
- `@app/core` is marked free of side effects, which takes 25 kB off the website's gauge script.

## Left
- The list with large text: A (the text stops growing) or B (swipe the days).
- The dam lines and the Deadman's fix show only after the feeds worker is deployed, on staging and then on production.
- The Deadman's row in `datum_change_stations.json` is `proposed`; the climatology reads it at the next build on the Mac.

## Acceptance
- [x] One independent review of the code, and one of the curated row and the dam list; its six findings are in, but the last: the website's page has no "rising" or "steady" word any more, as the app's has none.
- [x] Tests beside each part: `gauges.age`, `models`, `forecastFits`, `conditionsMap`, `standingChart`, `outlook`, `creekDays`, `GaugeBody`, `GaugeOutlookCards`, `RiverPage`, `ConditionsFoot`, `OpenOnSite`, `gaugePage.parity`.
- [x] Web export on staging's readings with the dam list laid over: Duncan, Capilano, Nanaimo, North Alouette, Steveston, Deadman, Kingcome, Thompson at Kamloops and Vedder.
- [ ] The Mac's look on both phones (T1600's cloud page, line 91).
