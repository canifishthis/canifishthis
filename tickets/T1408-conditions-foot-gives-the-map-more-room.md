# T1408 — The Conditions foot gives the map more room: less white space, the floating line not stacked
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1408 | The Conditions foot gives the map more room: less white space, the floating line not stacked | OPEN | — | all (Claude) |

Source: owner 2026-12-04, with `T1408-files/owner-2026-12-04.png` (a narrow phone-size window, Conditions, Flow on Now,
Harrison River): "so much white space here... could get more map space? especially with stuff stacking weird".

What the picture shows: the map keeps a strip about 120 px high. Under it the foot (`ui-native/src/shell/ConditionsFoot.tsx`:
`ConditionsBar` → `LegendStrip` → `ForecastRow`) holds a two-line sentence, the day tiles, "Tap a day", then empty
space down to the tab bar. Above, the floating line (`FootLine`: Flow | Level | Temp | Change, then the Key chip) does not
fit on one line, so the Key chip stacks under the picker and covers more map.

## Work
1. Measure the foot at 320, 360 and 390 px wide (web and the phone's native map, AGENTS 34c / both engines): each
   block's height and the padding between them. Find where the empty space under "Tap a day" comes from.
2. Cut the empty space and padding that carry nothing; keep touch targets and text sizes (text 1, 1.15 and 1.3).
3. Keep the floating line on one line at 320 px (a smaller Key chip, the chip beside the picker, or the picker's cells
   narrower), or say why it cannot be.
4. Before/after pictures at the same sizes, light and dark.

## Acceptance
At 320-390 px the map gets taller by the empty space removed, nothing overlaps, and the floating line is one line.
Size: S-M. Owner: the look (before/after pictures).
