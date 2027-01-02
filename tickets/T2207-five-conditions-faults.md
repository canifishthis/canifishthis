# T2207 — Conditions: an unsure forecast is said again, no flood day is missing, and the arrows stay

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2207 | Conditions: an unsure forecast is said again, no flood day is missing, and the arrows stay | IN PROGRESS | | The Mac's look on both phones, the merge |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02 (clogic-1, clogic-2, angler-1, cmap-1) and the Conditions thread's find of the old page on a slow line.

## Owner
- [x] 2027-01-02 — "Should I fix these six bugs for 1.1.0 while you sleep?" → "Yes, fix all six" (five are here; the sixth, the Settings words, is T2171's)
- [x] 2027-01-02 — "Pick how the Conditions map shows that a day's forecast is unsure." → "C: a ? under the days" (with the line "? Forecast unsure" under them)

## What changed
- **The app is not sure.** The river, creek and gauge pages say the approved line of T1841 and T1866 over the days: "The app is not sure of this forecast. It starts far from
  today's reading." At a gauge by the feed's marks on the days the chart shows; at a creek where such gauges make half of a day's answer or more. Lost with T2196.
- **No day is missing.** A water with no gauge lists every day that the map colours, up to seven, and never fewer than three. The lower Squamish ended at "High" on Tuesday,
  one day before the map's "very high". Where only gauges of other rivers speak, the feed still ends at the third day.
- **The arrows stay on their day.** A river keeps its arrow, and is counted, on the day it changes most, not only before it. After that day it goes.
- **Our own forecast stands on its own days.** Its bare dates were read as midnight in Greenwich, the day before in B.C.; now each stands at midday, as in the detailed chart
  (T1854). ELF's too. Our own is still switched off.
- **No old page on a slow line.** A river's Conditions shows the loading sign until it is known which page the water has, not the page of before T2196, nor "No gauge here" while its own
  gauge is still being read.

## Left
- On the map a day whose forecast is unsure wears a "?" under its name, with the line "? Forecast unsure" under the days (the pick above).
- Not part of the yes, and not changed: six coast gauges whose page says "very high" where the map says "normal" with no mark in the feed (clogic-6); the map and the page disagree
  about a rise below 11 dams (clogic-7).

## Acceptance
- [x] One independent review; its findings (the slow reading, and the line over the plain chart of a gauge in ice) are in.
- [x] `creekDays`, `outlook`, `conditionsMap`, `GaugeOutlookCards` and `RiverPage` tests.
- [x] Web export on staging's data: Blue River says the line; Squamish lists Sun to Sat with "Very high" on Wed and Thu; "2 rivers rise a lot on Wed" on Wed; with the file of
  the gauges' places held back 4 s, no old page on the Chilliwack or on Liumchen Creek.
- [ ] The Mac's look on both phones (T1600's cloud page, line 86).
