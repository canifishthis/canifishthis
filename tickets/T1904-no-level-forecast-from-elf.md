# T1904 — A river in flood is not "Normal" for Saturday under Level

Status: IN PROGRESS — built on the San Juan branch (`fix/T1864-on-v1.0.0`) and here; waits for the deploy of the feed worker

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1904 | A river in flood is not "Normal" for Saturday under Level | IN PROGRESS | — | Dawson's deploy of the feed worker |

Release: this release
Affects: both apps

Source: the bug hunt (r46-cond-3, with r46-cond-4), live on 2026-12-24.

## What was wrong
The Englishman River ran far higher than normal. For Saturday the app said "Far higher than normal" under Flow and "Normal" under Level. The map did the
same: "Parksville: very high now, normal from Fri". 86 gauges had such a Saturday. The level of a coming day comes from ELF alone, and ELF does not know
about rain or snow melt.

## What changes
`forecastPercentiles` (feed worker, `gauges/publish.ts`) does not rank a level that ELF alone gives. So:
- under Level the page says that the gauge forecasts flow, not water level, and offers Flow; the map says that there is no forecast for level;
- 6 gauges have a level forecast and no flow forecast. They have no forecast days now, and the app says so (`ahead` is empty).
  The app has no words yet for "not sure" on a level day;
- the chart of a gauge still draws ELF's level line under ELF's name.

This turns back a part of T143's review (2026-10-23), which ranked these levels. If a forecast that knows the rain ever gives a level, it is ranked.

It goes live when the feed worker is deployed. No new app is needed.

## Owner
- [x] 2026-12-24 — Fix a flooding river called 'Normal' under Level now? "Yes, fix it now"
