# T2125 — The looks, large text and salmon map picks

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2125 | The looks, large text and salmon map picks | IN PROGRESS — built, in its pull request | — | the merge; the other `look-` cards |

Release: this release
Affects: mobile app

Source: the looks check of 1.1.0 (2026-12-29), the cards `look-…` on the All findings page.

## Owner
- [x] 2026-12-29 — look-dark-map: Should the dark map look like the New pictures? → "Yes, do it"
- [x] 2026-12-29 — look-large: Do all eight? → "Yes, do it"
- [x] 2026-12-29 — look-edges: Do all three? → "Yes, do it"
- [x] 2026-12-29 — look-spot-day: Should we fix this? → "Fix it"
- [x] 2026-12-29 — look-runs-key: Should the key say this? → "Yes, do it"
- [x] 2026-12-29 — look-runs-chart: Should we change the chart? → "Yes, do it"
- [x] 2026-12-29 — look-key: What should make room for the key? → "Days fold away", with "Maybe only when it needs to?"
- [x] 2026-12-29 — look-zoom: How should the bar at the bottom fit? → "Chosen name only"
- [x] 2026-12-29 — look-runs-year: Which year should the slider mean? → "Keep as now", with "Make this automatic current year". The slider's year is
  the B.C. clock's own (`useRunTiming` `year`), so it moves by itself on January 1. Nothing to build.

## What it does now
- Dark map: a river that rises is a brighter blue, the dotted shore line has a dark line under it, water names are a lighter blue.
- Largest text: the Glossary's letters, More's address and dates, the depth key, the first guide's buttons, the watershed's days and the map's two step
  buttons have the room they need. The step buttons take three lines, also at normal text.
- Edges: the browser is told whether the page is dark (scroll bar, keyboard mark); the boxes for notes, names and coordinates have the ink edge.
- A saved spot with no forecast for any open day opens on today.
- Salmon map, key: far out the rows are squares and it says "One river can colour the whole area. Zoom in to see the rivers."; always "Falls and dams can
  stop the fish." (close: "Tap a water to see."). The same words are in what a screen reader says.
- Salmon map, chart: the bars stand on the slider's line in full colour, and a run in at least a tenth of its areas is 2 to 3 px high at least.
- After a finger's tap the date label goes; the arrow keys show it. Until the runs are loaded the waters are grey. One counted year is "1969".
- Small phones and low windows: an open Key that would show less than 160 px takes the place of the days (or the Runs slider); they come back when it closes.
  With more room nothing changes.
- A phone's browser at 200 % zoom (a window under 280 px): only the chosen tab shows its name, all are said; the open search box takes the whole row; the
  rows of choices wrap, the gauge's field and Facts' boxes fit, and the depth charts' icon stands beside the Key.

## Known limits
- Very small bars of the chart are drawn taller than their true share, as the card said.
- Dark map: the brown of a big fall and the high-flow blue on wide rivers are still under 3 to 1, and the test does not hold them.
- There a tab with no name is about 38 px wide (24 at least), under our 44; the card said so.
- Seen on the web version only, not on a phone.

## Acceptance
- A test per item that fails on the old code. `tools/map-contrast.test.ts` holds the dark colours.

Size: M.
