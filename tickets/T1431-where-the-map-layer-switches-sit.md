# T1431 — Where the map's layer switches sit: one place on every map, easy to find, small on screen

Status: IN PROGRESS — answered 2026-12-05 (option A, painted fish); built as T1428 and T1420, branch feat/T1428-map-bottom-fish; closes when the PR merges; left (Claude): the independent review, then the Mapbox phone pictures

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1431 | Where the map's layer switches sit: one place on every map, easy to find, small on screen | IN PROGRESS | see T1428 and T1420 | nothing: option A is built under T1428 (fish) and T1420 (credits row); the pictures of the build are `T1431-files/after-web-*.png` |

Source: owner 2026-12-05: "we should also do an analysis for moving the layer switching (salmon/trout or
level/flow/change) to different locations. we need it to be consistent for each map but we want the optimal location
for it a user wont miss but it leaves nice screen relastate. add as ticket for 0.12 to explore that".

## Today
- Rules map: Game fish | Salmon (`SALMON_WORDS.toggle`, `shell/RegsLayerStrip.tsx`). It sits at the foot with the
  key and list button, and the T425 rule (2026-11-05) put it on the right rail.
- Conditions map: Flow | Level | Temp | Change (`CONDITIONS_PICKER`, `app/packages/core/src/footPickers.ts`, T1189),
  floating at the map's foot.
- Info map: Runs | Stocked | Depth (`infoSegments`), at the foot, showing only the segments that have data.
- Standing owner rules: the top holds only search and the day; the "Map key" floats near the bottom; no +/-; square
  corners. Two-option choices stay a visible segmented control: he rejected hiding them in a menu (T367 / T1202,
  docs/OWNER-RULINGS.md "Tester pictures").

## The analysis
1. Picture every map today (main map, water page Rules / Conditions / Info / Map tabs, the small maps), phone 360 and
   iPhone sizes, light and dark, the water list down and half up. Measure how much of the map each switch and its
   neighbours cover.
2. Find what they collide with:
   - the Mapbox logo and credits (T1420), the scale bar, the key and the list;
   - largest text (T1418);
   - one-hand reach (the bottom third);
   - the tab bar.
3. Compare 4-6 map apps anglers use (e.g. onX, Fishbrain, Navionics, Gaia, Google / Apple Maps layers): where their
   layer and mode switches sit and how they show which is on. docs/COMPETITORS.md holds the list; add rows if new.
4. 2-4 whole options, each laid out the same on every map, recommended first. Each option gets real screenshots or
   mockups of every map, a "Today" sheet, the screen space each frees (px / %), and the cost and risk. Options to
   weigh:
   - one segmented bar at the foot on every map;
   - a top bar under search (against the "top = search + day" rule: say so);
   - the right rail;
   - a chip that is always visible and opens the choices (against the "no menu" ruling: say so).
5. Check against the owner's rules. Where an option breaks one, mark it; he decides.

## What done looks like
- The analysis in `tickets/T1431-files/` (pictures and numbers), one question to the owner with the options. Then a
  follow-up build ticket for the pick, through the `ui` agent on both engines. It goes with T1428's fish pictures and
  T1420's credits so the foot of the map is laid out once.

## Proposal (2026-12-05)
- One proposal for the whole bottom of the map, with T1431 (where the switch sits), T1428 (fish pictures) and T1420
  (credits beside the Mapbox logo): `tickets/T1431-files/bottom-proposal.md`. It asks two questions: the placement
  (`tickets/T1431-files/bottom-proposal.png`: Today, then A (Recommended), B, C) and the fish pictures
  (`tickets/T1431-files/bottom-fish.png`). Web pictures first; the phone (Mapbox) version follows the owner's pick.
- Space: today's bottom stack on the phone is 122 px; A 93, B and C 54 (B grows the rail, C the top). The
  map-app comparison (background only) is in the proposal.

## Owner

- [x] 2026-12-05 — Pick where the switch sits on every map: A (Recommended), B or C, from
  `tickets/T1431-files/bottom-proposal.png`; and the fish pictures (T1428): painted (Recommended), photos or outlines,
  from `tickets/T1431-files/bottom-fish.png`. Both questions are worded at the end of `bottom-proposal.md`.
  → 2026-12-05: "A: Switch stays at the bottom (Recommended)"; fish pictures "Painted (Recommended)".
