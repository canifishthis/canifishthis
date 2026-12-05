# T1424 part 2 — The zoom where spot pins appear (the proposal)

Owner 2026-12-05: "also make spots only appear when zoomed in a bit so not visible at fullly zoomed out etc". Owner
2026-12-05: "make sure the proposals first wave uses webapp. then only latter the mobile app after we nail it down with
webapp first." **Nothing is built.** The phone (Mapbox) version follows his pick.

Picture (this folder): **`zoom-proposal.png`**, one portrait sheet, 850 css px wide (drawn at 2x). Rows: Today,
**A (Recommended)**, B, C, D. Each row is a whole option at zoom 4 (fully zoomed out, `MIN_ZOOM`), 6 (south-west B.C.),
8 (the Fraser Valley) and 9 (the Vedder River). The last row is what every option shares: close at zoom 12, and a
water's own map. Each cell is a cut of the phone's map at its real size. "Real app" cells are the web app as it draws
today ("Real app (same as today)" in an option's row); **MOCKUP** cells are the same camera with the app's own spot
layer given other marks: the same pin images and count text the app draws (`spot-marks.ts`). B's count boxes are
computed by `zoom-shots.mjs` (spots closer than 64 px on screen join), not placed by hand. No app code was changed.

How it was made, in order (every number below comes from these files):
1. `scripts/app-dev.sh` on free ports 39517 / 39518 with the store-shots flag (`EXPO_PUBLIC_STORE_SHOTS=1`, so the web
   draws the phone's Spots tab); headless Chrome at 390 × 844, light. Its `/assets/fonts` 404s (known, not fixed).
2. `zoom-shots.mjs <dir>`: seeds 21 spots (localStorage, as `app/tools/play-shots.mjs` does), with real release items.
   - Four pools within 2 km on the Vedder ("Bridge pool", with a parking point, and three more), more round Chilliwack,
     a Hope pair, and lone spots round Kamloops and on the Cowichan.
   - Two spots on Kootenay Lake's Main Body and one on its West Arm.
   - It selects Bridge pool by the app's own path (Spots, the row, "Show on map"), takes the pictures, and writes
     `zoom-marks.json` itself.
3. `zoom-water-fit.py <release dir> zoom-marks.json` writes `zoom-water-fit.json`.
4. `zoom-sheet.mjs <dir>` draws the sheet.

## Today
- `spotMarkers` (`app/packages/core/src/spotPins.ts`) draws the pins at **every** zoom. Spots closer than 32 px on
  screen (`SPOT_PIN.groupPx`) join into one box with a number; names show from zoom 12 (`labelZoom`). Both engines
  draw what that one function returns (web `packages/map/src/web/useSpots.tsx`, phone `Map.native.tsx`), on every
  map: the Map tab, the Conditions map and a water's map.
- Measured on the 21 spots (`zoom-marks.json`). "In view" counts the **whole** phone map, 390 × 787 css px (the sheet
  shows a cut of it). The width is what a 390 px phone shows at the camera's latitude.

  | zoom | about this wide | spots in view | marks drawn in view |
  |---|---|---|---|
  | 4 | 1,219 km | 21 | 5: boxes of 14, 3, 3; 1 lone; 1 P |
  | 6 | 309 km | 18 | 9: boxes of 9, 2, 2; 5 lone; 1 P |
  | 8 | 78 km | 12 | 8: boxes of 6, 2; 5 lone; 1 P |
  | 9 | 39 km | 9 | 7: a box of 4 (the four Vedder pools); 5 lone; 1 P |
  | 10 | 19.5 km | 9 | 8: a box of 3; 6 lone; 1 P |
  | 12 | 4.9 km | 5 | 6: 5 lone, 4 with names; 1 P |

- **The selected pin today** (`mapRail.ts` 161-170, 251) has a ring. It is only:
  - the spot "Show on map" framed, on the Map tab, until you leave that tab or tap the map away from it; or
  - a spot opened from its own pin, once you are back on the map you tapped it on.

  Opening a spot from the Spots list does not select it. Other maps do not share it. A saved spot opens on the Spots
  tab (`Shell.tsx` `onSaved`) and is not selected.
- **How you reach a spot.** "Show on map" (the Spots list, or a spot's page) frames the spot at zoom 14 (measured,
  `afterShow`). **Search does not look up saved spots** (`focusFor` in `packages/ui/src/search.ts`: its `spot` is a
  T927 boundary place). After a Search for a big water or a town, the map can stop further out than the zoom where
  pins show.
- The app opens at zoom 10 (`HOME`, `shell/useMapColouring.ts`).

## The rule for "the spot you chose last" (A, B and C): a new rule, chosen on purpose
Today's selection ends when you leave the Map tab or tap the map, and the Spots list never makes one. Kept as it is,
"the selected spot stays" would almost never apply, and A would act like D. So A, B and C define a **new rule**:

- **The spot you chose last** is the spot you last opened (from its pin or the Spots list), showed on the map, or saved.
- It is the same on every map, and it keeps its ring.
- It stays until you choose another spot, tap the map away from it (as today, T145), or delete it.

Cost: the rail keeps one id for the whole app, not one per map, and the open, show and save paths set it.

## Shared by every option
- **One rule in one place:** a new number `SPOT_PIN.showZoom` in core, read by `spotMarkers`. Both engines and every map
  draw from that one function, so every way in draws the same pins at the same zoom (owner rule: one load path per screen).
- **On a water's own map, that water's spots always show**, at any zoom; the other spots follow the option. A water's
  map opens framed on its first part (`PART_FIT_MAX_ZOOM` bounds only the close end). Measured by `zoom-water-fit.py`
  (the app's framing restated, checked against the app: Kootenay Lake — Main Body, zoom 7.01 measured and computed),
  on the water page's own map, 390 × 348 px:
  - 770 of 19,793 waters (3.9%) open their own map further out than zoom 9;
  - 178 (0.9%) further out than zoom 8;
  - 2,557 (12.9%) further out than zoom 10.

  Pictured on the sheet: Kootenay Lake — Main Body opens at zoom 7; its two spots show, and the West Arm spot hides.
- **"Show on map" always lands on the spot** (zoom 14), where every option shows its pin. Search does not; see Today.
- A spot's parking P shows with the pins. Further out, the spot you chose last shows without its P (it would sit on
  the pin).
- Nothing new at the top of the map, no new button, no new words on the map (owner rules: the top holds only search and
  the day; the Map key stays near the bottom). The Layers sheet's Spots switch still hides every pin.
- A screen reader gets a button only for the pins drawn (`spotsInView`, T674), so a hidden pin is not read out.
- Tests in the build:
  - the pins at `showZoom - 0.5` and at `showZoom`;
  - the spot you chose last, kept further out (A, B, C);
  - a water's own spots on its map;
  - the count boxes (B).

  Then the phone pictures: Android and iPhone, Mapbox and MapLibre.

## A — From zoom 9, the spot you chose last stays (recommended)
- From zoom 9 in, the pins as today. Further out, no pins except the spot you chose last: one pin with its ring, no P.
- Cost **M**: one number and one filter in `spotMarkers`; the water's-own rule; the new chosen-spot rule in the rail;
  tests. Risk **low**.

## B — From zoom 9, a number further out
- From zoom 9 in, as A. Further out, spots closer than 64 px on screen join into one box with the number of spots (a
  lone spot is a "1"). A tap zooms in to zoom 9, or to where the box splits. The box with the spot you chose last has
  a ring.
- At zoom 4 the 21 spots draw 2 boxes (18 and 3). Today they draw 5 marks.
- Cost **M+**: A's work plus a second grouping and a new spoken line for the box, e.g. "18 spots in this area. Zoom in
  to see them" (new words to OK). Risk **low**. It still puts marks on the map fully zoomed out.

## C — From zoom 8, the spot you chose last stays
- As A, one zoom further out: "zoomed in a bit" read as zoom 8 (78 km across a phone). At zoom 8 the 21 spots show as
  8 marks, with boxes of 6 and 2.
- Cost **M** (as A). Risk **low**. More of the clutter is still there at zoom 8.

## D — From zoom 9, all hide
- From zoom 9 in, the pins as today. Further out, no pins at all, not even the spot you chose last.
- Cost **S** (no rail change). Risk **low**. A reader who zooms out after "Show on map" to see where the spot is loses it.

## Recommendation: A
- His words ask for no pins fully zoomed out. A, C and D do that; B keeps boxes there.
- Zoom 9 (39 km across a phone) is one valley. Pins show where an angler plans a day.
- One step out from where the app opens (zoom 10) keeps them.
- At zoom 8 the Vedder spots are still one box of 6, so C keeps more of the clutter.
- Keeping the spot you chose last answers the one case where a reader zooms out on purpose: "where is this spot?". This
  needs the new rule; today's selection would rarely be there.
- The water's-own rule keeps a big water's spots on its own page: 3.9% of waters open further out than zoom 9.

## Not verified
- Only the web app (MapLibre) at 390 px, light, text size 1. Not pictured:
  - 320 / 360 px, desktop, dark, colour-blind;
  - larger text (no new text is on the map in A, C or D);
  - the phone (Mapbox), which follows the pick.
- B's count box at large text: its count uses the map's own 10 px face, like today's group box, not the app's text size.
- The water-map share restates the app's framing in Python. Two approximations:
  - the end-label room is applied to every water with more than one part;
  - the first part stands for the part a plain open shows.

  It matched the app on the one water checked.
- The new chosen-spot rule and the water's-own rule: designed from the code, not built or tried.

## The question (dialog-ready; header "Spot zoom")
Show `zoom-proposal.png` in the chat just before the dialog.

From which zoom should your spot pins show on the map? The picture shows Today, then A, B, C and D, at zoom 4, 6, 8
and 9. In every option, a water's own map always shows that water's spots. "Show on map" always zooms in to a spot.
Search does not find saved spots, so after a Search the pins can be hidden until you zoom in. (The phone version
follows your pick.)
- **A: From zoom 9, the spot you chose last stays (Recommended).** Pins show from zoom 9 (about 40 km across a phone).
  Further out: no pins. Only the spot you last opened, showed on the map or saved stays, at every zoom.
- **B: From zoom 9, a number further out.** Pins show from zoom 9. Further out: one box for each area, with the number
  of spots. A tap zooms in to zoom 9 (or to where the box splits).
- **C: From zoom 8, the spot you chose last stays.** As A, but pins show from zoom 8 (about 80 km across). More
  spots show far out, still in boxes.
- **D: From zoom 9, all hide.** Pins show from zoom 9. Further out: no pins at all, not even the spot you chose last.
