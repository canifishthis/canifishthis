# T1540 — Layers: save satellite for any creek in view, not only the open water

Status: IN PROGRESS — 0.12.1. Built (PR feat/T1540-pick-on-map): B, pick on the map; the Layers sheet's "Pick a water on the map" closes the sheet, a card asks for a tap, and the tap opens that water's save window.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1540 | Layers: the save row lets you pick any creek or river in the map's view, on the browse map too | IN PROGRESS | — | review, merge |

Owner 2026-12-11, on the T1501 Layers picture (browse map has no save row; a water's Map tab has "Save Mashiter
Creek for offline"), verbatim: "Should be able to select different creeks in the fov here... Idk how tho".
His marked-up picture: `T1540-files/owner-note.jpg`.

## Ask
From Layers, save satellite for a creek or river in the map's field of view, on the browse map and on a water's Map
tab, not only the water that is open. He does not know how it should work: build 2-4 whole options in the app (phone,
Mapbox; corridors never on the web), shot from the real screen, recommended first, Today for comparison. Ideas to try:
- a list of the waters in view (nearest the centre first) under the choices, tap one to open its save window;
- a "pick on the map" step: the sheet closes, a hint asks to tap a river, the tap opens its save window;
- the open water's row first, then "Other waters in view" opening the list.
Words in core `*_WORDS` with whole-string tests; never-cut labels. Builds on T1501/T1531 (#837) and its LayersSheet.

## Owner
- [x] 2026-12-12 — T1540: how to pick a water in view to save its satellite (Today, A list in the sheet, B pick on the map, C list in its own sheet)? → "B: pick on the map". The Layers sheet gets "Pick a water on the map"; the sheet closes, a card asks for a tap, the tap opens that water's save window; Cancel or Back stops.
- [x] 2026-12-12 — the no-name card words? → none: an unnamed stream should open its card and save a corridor, "the same way as taping on map opens card" → T1545. rc.2 now ("A: cut rc.2 now"), before a phone check.

## Built
- Options A-C were built behind test-bed switches on `proposal/0121-t1540` (kept as reference, never merged) and shot on
  `n1_pixel_mapbox` at 360.
- B as built: `app/packages/ui-native/src/corridors/usePickSave.native.tsx` (the flow), `PickSave.native.tsx` (row and card),
  `pickWait.native.ts` (the maps hand their tap over while waiting); words `PICK_SAVE_WORDS` in `core/corridorSave.ts`. A water
  that is not open opens on its Map tab with the window asked for (`SATELLITE_ASK`). A tap on a stream with no name says so
  and the wait goes on; a tap on empty ground does nothing (the card stays). The web has none (corridors are phone only).
- Found while shooting: a window opened as a new water's Map tab came up read the last water's line (the map kept during
  the read). `WaterMapView` now gives no corridor water while that map is kept.
