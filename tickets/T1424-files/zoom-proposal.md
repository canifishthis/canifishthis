# T1424 part 2 — The zoom where spot pins appear (the proposal)

Owner 2026-12-05: "also make spots only appear when zoomed in a bit so not visible at fullly zoomed out etc". Owner
2026-12-05: "make sure the proposals first wave uses webapp. then only latter the mobile app after we nail it down with
webapp first." **Nothing is built.** The phone (Mapbox) version follows his pick.

Pictures (this folder):
- `zoom-proposal.png` (1 of 2): Today, **A (Recommended)**, B.
- `zoom-proposal-2.png` (2 of 2): Today again, C, D.

Each row is one whole option at three zooms: far out (zoom 6, the province), the valley (zoom 9) and close (zoom 12).
"Real app" cells are the web app as it draws today; **MOCKUP** cells are the same camera with the app's own spot layer
given other marks (the same pin images and count text the app draws, `spot-marks.ts`). No app code was changed.

How they were made (`zoom-shots.mjs`, then `zoom-sheet.mjs`; the counts below are in `zoom-marks.json`):
`scripts/app-dev.sh` on free ports 39517 / 39518 with the store-shots flag (`EXPO_PUBLIC_STORE_SHOTS=1`, so the web
draws the phone's Spots tab), headless Chrome at 390 × 844, light theme. 15 spots seeded the way the repo's shot tools
seed them (localStorage, as `app/tools/play-shots.mjs`): a Lower Mainland group (Vedder, Chilliwack, Cultus, Harrison,
Stave, Alouette), a Hope pair, lone spots round Kamloops and one on the Cowichan. "Bridge pool" (Vedder River) has a
parking point and is selected by the app's own path: Spots, the row, then "Show on map". The dev server's
`/assets/fonts` 404s (known, not fixed here): the search field's words fall back to a serif face.

## Today
- `spotMarkers` (`app/packages/core/src/spotPins.ts`) draws the pins at **every** zoom. Spots closer than 32 px on
  screen (`SPOT_PIN.groupPx`) join into one box with a number; names show from zoom 12 (`labelZoom`).
- Both engines draw what that one function returns (web `packages/map/src/web/useSpots.tsx`, phone `Map.native.tsx`),
  on every map: the Map tab, the Conditions map and a water's map.
- Measured on the 15 spots (`zoom-marks.json`; a 390 px phone; width on the ground at the camera's latitude):

  | zoom | about this wide | spots in view | marks drawn in view |
  |---|---|---|---|
  | 6 | 306 km | 15 | 9 (groups of 6, 2, 2; one P) |
  | 8 | 78 km | 10 | 8 (groups of 3, 2; one P) |
  | 9 | 39 km | 6 | 7 (no groups; one P) |
  | 10 | 19.5 km | 6 | 7 (no groups; one P) |
  | 12 | 4.9 km | 2 | 3 (one P; one name) |

- The app opens at zoom 10 (`HOME`, `shell/useMapColouring.ts`). "Show on map" framed Bridge pool at zoom 14
  (measured, `afterShow`). Search fits a water at most at zoom 14 (`FIT_MAX_ZOOM`).

## Shared by every option
- **One rule in one place:** a new number `SPOT_PIN.showZoom` in core, read by `spotMarkers`. Both engines and every
  map draw from that one function, so every way in (Search, the Spots list, "Show on map", a pin tap, back) draws the
  same pins at the same zoom (owner rule: one load path per screen).
- **A hidden spot is never lost:** Search, the Spots list and "Show on map" still zoom in to the spot (zoom 14 today),
  where every option shows its pin.
- **"Your selected spot"** means the spot you last opened, showed on the map, or saved. Today a saved spot opens on the
  Spots tab and is not selected; A, B and C make the just-saved spot the selected one (a small rail change).
- A spot's parking P shows and hides with the pins (far out it would sit on top of its own pin).
- Nothing new at the top of the map, no new button, no new words on the map (owner rules: the top holds only search and
  the day; the Map key stays near the bottom). The Layers sheet's Spots switch still hides every pin.
- A screen reader gets a button only for the pins drawn (`spotsInView`, T674), so a hidden pin is not read out.
- Tests in the build: the pins at `showZoom - 0.5` and at `showZoom` (none, then all); the selected spot kept further
  out (A, B, C); the count boxes (B). Then the phone pictures (Android and iPhone, Mapbox and MapLibre).

## A — Pins from zoom 9; nothing further out; your selected spot stays (recommended)
- From zoom 9 in, the pins as today. Further out, no pins, except your selected spot: one pin with its ring.
- Cost **S** (one number and one filter in `spotMarkers`, the rail's "just saved", tests). Risk **low**.

## B — Pins from zoom 9; one count per area further out
- From zoom 9 in, as A. Further out, spots closer than 64 px on screen join into one box with the number of spots (a
  lone spot is a "1"). The box with your selected spot has a ring, as a selected group has today. A tap zooms in.
- At zoom 6 the 15 spots draw 4 boxes (11, 2, 1, 1), against 9 marks today.
- Cost **M** (a second grouping, a new spoken line for the box, e.g. "11 spots in this area. Zoom in to see them",
  which is new words to OK). Risk **low**. It still puts marks on the map fully zoomed out.

## C — Pins from zoom 10; nothing further out; your selected spot stays
- As A, one zoom closer. At zoom 9 (39 km across) only the selected spot shows.
- Cost **S**. Risk **low**, but the app opens at zoom 10: one step out from the start and every pin but one is gone.

## D — Pins from zoom 9; nothing further out; no exception
- As A, but the selected spot hides too. The simplest rule: far out, nothing.
- Cost **S** (no rail change). Risk **low**, but after "Show on map" a reader who zooms out to see where the spot is
  loses it.

## Recommendation: A
His words ask for no pins fully zoomed out; A and D do that, B keeps boxes there. Zoom 9 (39 km across a phone) is one
valley: the pins show where an angler plans a day, and one step out from the start (zoom 10) does not empty the map,
which C does. Keeping the selected spot answers the one case a reader zooms out on purpose: "where is this spot?",
after "Show on map" or a save. Not offered: **zoom 8** (78 km across; 10 of the 15 spots in view, still in groups of 3
and 2, close to today's clutter).

## Not verified
- Only the web app (MapLibre) at 390 px, light, text size 1. Not pictured: 320 / 360 px, desktop, dark, colour-blind,
  larger text (no new text is on the map in A, C or D), the phone (Mapbox), which follows the pick.
- B's count box at large text: its count uses the map's own 10 px face like today's group box, not the app's text size.
- The water page's map: a big water (a long river, a large lake) can open further out than zoom 9, so its pins would
  hide there too, except the selected one in A, B and C. Not measured how many waters open below zoom 9.
- The just-saved spot as the selected one: described from the code (`Shell.tsx` `onSaved` goes to the spot on the Spots
  tab), not built or tried.

## The question (dialog-ready; header "Spot zoom")
Show `zoom-proposal.png` then `zoom-proposal-2.png` in the chat just before the dialog.

From which zoom should your spot pins show on the map? The pictures show Today, then A, B, C and D at three zooms. In
every option, Search, the Spots list and "Show on map" still zoom in to a hidden spot. (The phone version follows your
pick.)
- **A: From zoom 9, your selected spot stays (Recommended).** Pins show from zoom 9 (about 40 km across a phone).
  Further out: no pins. The spot you last opened, showed or saved stays, at every zoom.
- **B: From zoom 9, a number further out.** Pins show from zoom 9. Further out: one box for each area, with the number
  of spots in it. A tap zooms in.
- **C: From zoom 10, your selected spot stays.** As A, but pins show only from zoom 10 (about 20 km across). The app
  opens at zoom 10, so one step out hides them.
- **D: From zoom 9, no exception.** As A, but your selected spot hides too when you zoom out.
