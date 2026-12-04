# T1372 — UI cleanup: Conditions legend and pins, one map key, persistent controls, badges, chevrons, tab names

Status: DONE — 4fa1296c2, af9fc5efb, 59c14bcef, 37e653c82, 45b3455d8, e624345bc, 42ff40a64, 4ab0508d5, 9bdf91214, 5a7c6a560, 35dc88b92, 05de07cee, abcf3d919, f15a23f29 (#577). Every item is built in T1401 (its table maps items 1-19 and D), except item 11 (T1396, open) and item 15 (T1397, done in T1401).

Release: NEXT update, not the 0.11.0 patch (owner 2026-12-02, asked in the 0.11.0 patch chat; the patch carries only T1361's fix).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1372 | One UI-cleanup pass: Conditions legend and pins, map key, controls, badges, chevrons, names | DONE | 4fa1296c2, af9fc5efb, 59c14bcef, 37e653c82, 45b3455d8, e624345bc, 42ff40a64, 4ab0508d5, 9bdf91214, 5a7c6a560, 35dc88b92, 05de07cee, abcf3d919, f15a23f29 (#577) | — (item 11: T1396) |

Source: owner's list and tester feedback, 2026-12-02. Every item is a PROPOSAL until picked (plain ESL words; colour, contrast, 44 px and test-anchor guards stay). Owner's pick so far: the map key is the Rules tab's collapsible "Key".
A. Conditions: (1) legend cut off: "Very low" shows "Very"; every key whole, also at large text. (2) The "Tap a [circle] …" line is broken with a gap: "○ Hollow ring = water level only"; "Pinch to zoom, tap or drag the bar to" cuts off: "Drag or pinch chart to inspect". (3) The map's gradient does not match the 5-colour key: map uses only the 5 colours, or the key shows how to read the gradient. (4) Rounded pins clash with the sharp look: square marks. (5) Chevron flow arrows need the legend: a trend line or +/- marks (with T1371). (6) The floating attribution looks like a button: plain text. (7) An info button per Conditions item (frees height, holds the key); the change control joins Flow | Level | Temp | Flow change. (8) Model boxes (CLEVER · 10d …) read as toggles (filled when on, muted off); chart zoom controls get larger presses (44 px rule).
B. All map tabs: (9) one key pattern, the Rules "Key" button (Conditions and Depth use the bottom drawer, Runs floats over Stave Lake and Golden Ears Park). (10) The layer switcher (stacked diamonds) is under the crosshair on Rules and Conditions but missing on Info (Runs, Depth): same controls, same place. (11) Duplicate base-map labels ("Say Nuth Khaw Yum Park" twice, "Stave Lake" three times): find the cause, dedupe. (12) Web over 768 px: the bottom drawer as a ~360 px left sidebar (T1366 did the Info split).
C. Info tab: (13) Runs chip "Chinook" cut inside its box: chips fit their text, scroll cuts between chips. (14) Runs scrubber: a vertical line or date tooltip over the ring. (15) Depth legend (m over ft) is dense: metric or imperial by setting or a tap on the unit. (16) The name "Info" sounds like About but holds Runs and Depth: "Fish", "Data" or "Runs & Depth". (17) "MODELLED" wraps ("MODELLE / D"). (18) SPAWNING badges clipped top and bottom in "Fish seen here". (19) The mid-page "Open on the info map" row repeats the Map tab: remove or merge.
D. System: Tier 1 badges (DFO, B.C., MODELLED, SPAWNING): one line, no shrink, shorten copy (MODEL) not wrap; one geometry (2/6 px padding, square, 1 px border, 10 px tracked caps); list rows min 36 px, centred. Tier 2: bright borders and purple fill only on tappable things; muted borders on legends, stat cards and "Lowest part" (no dashed border: reads as empty or disabled). Tier 3: one icon stroke (1.5 or 2 px); `>` only to another screen (Kokanee, Whitefish), `v` only to open in place (Trout and char, About this forecast, Today), `↗` only external or map jump. The two stacked tab bars on the water detail share one underline: keep it on the top bar, the lower bar as pills or muted chips. Grid: one 12 or 16 px margin, full-width 1 px dividers between sections, `tabular-nums` on every figure, every colour bar has a whole key under it.
## Plan and review (2026-12-03, T1395)
The GSD UI planning run is in `tickets/T1395-files/` (UI-SPEC.md: the draft contract, item map in its section 11;
UI-REVIEW.md: the audit, 15/24). Batch 0 (shared parts and a `pnpm ui` gate) is T1395 and goes first. Item 11 moved to
T1396 (a bug, not a design item). Item 15 moved to T1397 (needs a units setting in `core`). UI work loads the
`ui-change` skill (AGENTS rule 34c).
Corrections to D, from reading the code (UI-SPEC section 10):
- Badges stay 12 px, not 10: `TYPE.pill` says "never smaller than this", and the poor-eyesight rule.
- Rows 36 px only when they cannot be pressed; a pressable row is 44.
- "One icon stroke" needs `Icon` fixed first: the line is drawn thinner at small sizes today (0.9 px at 12, 1.75 at 24).
- Item 5 must be decided together with D tier 3: the flow-move arrows reuse the chevron shape.
- Item 4 is sprite work: MapLibre circle layers cannot be square (`info-marks.ts`, `gaugeDots.ts`); do it with T1364 part 2.
- Item 12 uses T1366's `WaterSplit` and its one width (`SPLIT_TEXT_WIDTH` 420), not a new ~360 px sidebar.
- Item 9 removes the key from the bottom drawer, not the drawer: the forecast day tiles are a control.
- "No dashed border": only for chrome and disabled; dashes that carry data stay (no-forecast tiles, routes, gear edges).
- Added to acceptance: web focus ring, screen-reader names for the key and folds, reduce-motion, and the large-text
  matrix as a test, not only pictures.
## Work
Group A to D into batches (legends and keys; controls and chevrons; badges and tiers; names and layout), measure on phone and web at large text, show before / after, one PR per batch, one whole-options question per decision (3, 5, 7, 16 are the real choices).
## Owner
- [x] 2026-12-02 — Items 3, 5, 7 and 16 need your pick when this is taken up (how the Conditions map matches its key, the flow-change cue, the info button and change control, the name for "Info").
  Answered 2026-12-04 (T1401, pictures): item 3 "A: 5 flat colours (Recommended)"; item 7 "A: 4th segment + Key chip
  (Recommended)"; item 5 "A: arrows (Recommended)"; item 16 "facts or data? which is better" (Claude: Facts; asked again).
  2026-12-04 again: item 16 "A: Facts (Recommended)". Items 17/18 badge: "2 tiles a rwo but make the tiles look better
  and have less white space and have better words think esl" (a tile redesign: options with pictures, T1401).
  Defaults until he picks (GSD UI-SPEC section 9, a proposal): 3 the key shows the colour ramp with the 5 bands marked;
  5 signed marks "++ + = - --"; 7 no second button, the Key chip is the info button and Change is the 4th segment;
  16 "Facts". Asked as whole options with pictures, one question each, when the batch that needs it starts.
## Acceptance
Each item is done, dropped, or moved to its own ticket with a line saying which; legends are whole, map keys sit in one place, controls look the same on every map view.
