# T1499 — The Conditions card's "Too few gauges" row lines up with its Now box

Status: IN REVIEW — 0.12.1; owner: see Built 2026-12-11: ForecastRow's note cell is the Now tile's twin (same frame, an unseen name line of the tile's own style, same gap, boxes grow to the row, row stretches): one top and one height at any text size. Layout test in ForecastRow.test.tsx. Seen but not in scope: at text 2 the Now tile's name reads "N..." in the note state (its 44 px cell).

## Owner (the built fix, pictures in the ticket's files)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1499 | the Now box and the "Too few gauges forecast flow here" box share one top, one height | IN REVIEW | f72f0a0b4, 2f77f69d9 | review; pictures T1499-files/before-/after-*.jpg (360 and 1280, text 1 and 2); layout test in ForecastRow.test.tsx |

Source: owner 2026-12-09, on his phone screenshot of the Conditions map (Harrison River, 0.12.0 Play internal,
versionCode 52), verbatim: "Also in last picture when too few gauges are there you see it doesn't line up".

What the screenshot shows (Android): under "Harrison River: no reading now", the day row holds a small dashed box
"–" under the "Now" label and, beside it, a wide dashed box "Too few gauges forecast flow here". The two boxes do not
share a top or a height: the wide box sits higher than the small one, so the dashed borders do not line up.

What to do:
1. One row: both boxes share their top and height, at every text size (T1418) and on the web.
2. The text comes from `app/packages/core/src/basinDays.ts`; find the row's component (the forecast row,
   `forecastRow.test.ts`) and fix the layout there, not with a per-state offset.
3. A layout test (both boxes' top and height equal) and before/after pictures. Rides with T1497/T1498 (map screens).

## Owner
- [ ] 2026-12-11 — The built fix looks right (pictures in T1499-files)?
