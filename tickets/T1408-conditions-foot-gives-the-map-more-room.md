# T1408 — The Conditions foot gives the map more room: less white space, the floating line not stacked
Status: DONE — 92c4548e5, 2c0ebd556, d1548d6c4, 8668fa496, dff9e872a. One key line under the day tiles where the hint and the pale-days line fit (20 px more map at 360 and 390; at 320 the longer T1343 words need two lines, so the slot keeps 40 px there); the one Key chip (three bars in fixed colours: ink, accent, live) is the first cell of the foot line on Rules, Conditions and Facts; the line is one row at 320-390 px at text 1 and wraps cleanly at 1.15 and 1.3.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1408 | The Conditions foot gives the map more room: less white space, the floating line not stacked | DONE | 92c4548e5, 2c0ebd556, d1548d6c4, 8668fa496, dff9e872a | — |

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

## Done 2026-12-04
White space: `ForecastRow` `KEY_SLOT_H` reserved two caption lines (40 px) under the day tiles; only the one-line "Tap a day" stood in it (20 px empty, plus
the 8 px gap). Now one line (20 px), two above 1.1x text (`keySlotHeight`). Foot 148 -> 128 px at 320/360/390; the map's inset follows (`footH`, one path for
both engines). Floating line at 320: picker 197 + gap 6 + Key chip 67 = 271 > 244 (320 - 16 edge - 60 (c) room): needs a visible change, so it is the owner's pick:
A icon-only chip + cells 44, B "Key" word with no chevron + cells 40, C narrow cells (36 / 3 px), chip as today.

## Owner
- [x] 2026-12-04 — the floating line at 320 px (options A icon-only, B "Key" no arrow, C narrower picker, keep
  stacked; pictures `.playwright-mcp/t1408/`): "We still want colors and we want it the same everywhere so key with
  hamburger icon with different colors maybe? Remember brutalist is simple consistent on a grid wtc etc use those
  design principles and the ui skill". Claude reads it as: the one Key chip, on every tab, shows a three-bar
  ("hamburger") icon whose bars are the key's colours; it fits the line at 320 px; built to the ui-change skill.
- [x] 2026-12-04 — after the three-bar chip was built (`2c0ebd556`): "key icon should be the same on all cards/maps
  for consistency and in a consistent location too". Asked: colours "A: same 3 colours on every map"; place "maybe
  instead fixed on left side" (the chip is the first cell at the left end of the foot line on every map, the
  picker after it).
