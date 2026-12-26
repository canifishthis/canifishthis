# T2022 — Days with no signal: what T1950 and T1956 left over

Status: IN PROGRESS — built and tested, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2022 | Days with no signal: what T1950 and T1956 left over | IN PROGRESS | — | merge |

Release: this release
Affects: both apps

Source: bug hunt r96-cabin-1, -3, -4 and -5 (2026-12-25): five days with no signal played through on main. All but -4 are faults of T1950 and T1956 themselves,
not live, so they are mended under the owner's yes to those.

## Owner
- [x] 2026-12-25 — isbug-r57-eve-2 (T1950, no signal) and isbug-r61-night-1 (T1956, old forecast), on the findings page: "Yes, fix it"
- [x] 2026-12-25 — q-words-138, what Change says when the saved forecast is too old: "The app cannot show an expected change now. The forecast is too old."
- [x] 2026-12-25 — isbug-r96-cabin-4: "The page keeps the last level with its time, and does not say “Not reporting”." → "Yes, fix it"

## What was wrong, and what it does now
- **The gauge box went to another gauge.** With no signal no gauge counts, so the box took the one matched to the reach: Fraser at Mission showed Hope with
  727 m³/s on Friday and a gauge that never reports on Saturday. Now the box stays at the gauge it showed, in Flow or Level as before, with the last reading.
  The saved list keeps the ranks each gauge had (`lastRanks`), and the last answer is worked out from them only to order the gauges (`answered`).
  They are never shown or coloured as a reading of now. Where any gauge here still has a young reading, in Flow or Level, that one leads.
- **"Now: No gauge reading"** in the watershed line, under "No signal since 25 Dec". Now it says "Now: No signal", T1950's own words.
- **"A big fall" became "Little change"** on an old forecast, when the day of the main gauges' fall was past and small gauges were left. Now, when the
  change goes another way (up, down, steady) only because of gauges left out like this, there is no estimate of it. The map does the same, for
  rivers and for watersheds.
- **A lake's own gauge was "Not reporting"** when a weak line brought the new list and not the gauge's own file. Now the newer list is believed: the last
  level stays with its time and no colour, with the line for a number the list did not compare. With no saved level, the list's own standing is said.

## Checked
- On the staging release and the live feed of 25 Dec, every river part with an estimate (3,709): the box moved on 205 of them after 12 hours, now on none.
  Change over the 11 days after: a big change never becomes "Little change" (before: 3 parts after three days, 72 after nine).
- Tests: `noSignal.render.test.tsx`, `http.test.ts`, `basinDays.test.ts`, `basinDays.render.test.tsx`. Not looked at on a phone.
- One independent review. Its four findings are corrected: forecasts that end on different days, a live reading of the other quantity, the watershed colours,
  and the sentence.

## Not changed
- When some gauges' readings are still young enough and others are not, the estimate and the box go by those that are.
- The big map's "Now –" has no reason beside it with no signal (T1950 left it so).
