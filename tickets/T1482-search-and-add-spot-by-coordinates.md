# T1482 — Search by coordinates, and add a spot from pasted coordinates in any common format

Status: IN PROGRESS — 0.12.1. Built (same PR): point row A in search (both maps), formats decimal, DMS, map links, UTM and plus codes in core `parseCoordinates` with tests; "Add a spot here" on the phone needs Shell.tsx to pass `onAddSpot` (not this lane's file).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1482 | Search by coordinates; add a spot from coordinates copied from other apps | IN PROGRESS | — | second-agent review, then device pictures |

Source: owner 2026-12-09: "being able to search by coords (will need to handle different coords formats copied from
different apps etc) also add spot by coord too. this is for 0.12.1".

## What there is now

- Add a spot already takes typed coordinates (T1315/T1317): `parseCoordinates` in `app/packages/core/src/addSpot.ts`
  (~L81), used by `app/packages/ui/src/addSpot.ts` (~L229). It reads decimal degrees (`49.0975, -121.9671`), degrees
  and minutes, and degrees, minutes and seconds, with N/S/E/W or a minus. Words: `ADD_COORD_WORDS`.
- Search (`app/packages/core/src/search.ts`) does not read coordinates at all.

## What to do

1. **One reader for both.** Widen `parseCoordinates` (keep it in core, one path) to what people paste from other apps.
   Check each against a real copy from the app, and put each in the tests:
   - Google Maps: `49.0975, -121.9671`, and a maps link (`google.com/maps/...@49.0975,-121.9671,15z`, `?q=49.0975,-121.9671`).
   - Apple Maps: copied coordinates (`49.0975° N, 121.9671° W`) and a shared link (`maps.apple.com/?ll=...` or `&q=`).
   - `geo:49.0975,-121.9671` links (Android share), and the iPhone Compass / Camera "Copy" formats.
   - Degrees with the symbol and the letter first or last (`N49°5.85' W121°58.03'`), and unicode marks (′ ″).
   - Garmin / gpx and fishfinder exports (degrees and decimal minutes), onX, Gaia, Navionics, iNaturalist if they
     differ; Fishbrain and others from docs/COMPETITORS.md.
   - Lat and lon in the wrong order (`-121.9, 49.0`): read it when only one order lands in B.C.
   - Open question for a later pass: UTM (`10U 563000 5438000`), what3words, plus codes. Not without the owner's word.
   The B.C. check, the "west" rule and the plain error words stay as they are (owner rule: words plain for ESL).
2. **Search.** When the search text reads as coordinates, the first result is that point: "49.0975, -121.9671",
   with the water it is on or the nearest water. Tapping it moves the map there and drops a mark. Any other result
   stays below it. Both maps (web MapLibre, phone Mapbox).
3. **Spot from it (phone only, spots never ship on the web).** The point result offers "Add a spot here". That opens
   the add flow with the coordinates already filled. Pasting into the add-spot field reads the same formats (step 1).
4. Tests: core cases for every format above, and a phone picture of search and add with a pasted Google Maps link,
   an Apple Maps copy and a `geo:` link.

## Notes

- UI work: run as the `ui` agent type (ui-change skill). The point result row and the "Add a spot here" words need the
  owner's pick (pictures, web first for search, phone for the spot).

## Owner
- [x] 2026-12-10 — Point in search (Q8, A row like a place / B card with 2 buttons / C row plus its own row; web and phone) → "A: row like a place (Recommended)". A. Which formats search reads (decimal, DMS, map links, UTM, plus codes) is still open.
- [x] 2026-12-10 — Point formats (Q11: A decimal, DMS, map links / B A + UTM / C B + plus codes / D decimal and DMS only) → "C: B plus plus codes". C.
