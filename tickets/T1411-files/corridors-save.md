# T1411 step 2, PR 2 — saving a satellite corridor on a phone (the owner's pick B, its save flow)

Phones only (Mapbox, both). The web has none of it, by file (AGENTS 34a; `app/tools/corridors-web.test.ts`).

## What a reader sees
- The water's Map tab: "Save satellite for offline" under "Show all N parts".
- Its window: Whole river / Part of it (the two ends tapped on the map), Standard / Close-up (the same spot's picture at
  each), "About N MB on this device. Parts you already saved are not downloaded again.", Download.
- More > Offline maps, "Satellite by area": each corridor's row — Kept or Downloading (a bar, the share, Stop) or
  Waiting for Wi-Fi or Download failed; its size; Remove. Storage used counts them.
- Layers: the Corridors row says how many are saved ("None saved", "2 saved") and opens Offline maps.

## How it works
- The download is a Mapbox TileStore tile region of `mapbox://styles/mapbox/satellite-v9` (the phone's satellite
  tileset) over the corridor's OUTLINE (`corridorShape`), not its box: `@app/map/corridor-packs` calls
  @rnmapbox/maps' native offline module with the MultiPolygon (its JavaScript takes only a box). Standard keeps z11-14,
  Close-up z11-16.
- ONE SOURCE OF TRUTH: the engine's regions. Each carries its corridor's record in its metadata; at start the app lists
  them and rebuilds the store (`corridors/native/saver.ts` `start`). A region whose record cannot be read is reported and
  left out. A download the app was closed in goes on.
- Progress: one store write per 500 ms per corridor, done at once; the store replaces the row in place, so the outlines
  and the plain ground are not recomputed and the map style is never rebuilt for a tick.
- Wi-Fi only: the update setting (More > Offline maps, "Wi-Fi only"). On mobile data a new download is made and held
  (Waiting for Wi-Fi) and goes on when the connection is not metered.
- Stop = pause, then remove: what came is deleted. Remove deletes the tile region and the row.
- Size: the SDK gives no estimate, so the app counts the tile packs the outline touches (z11 packs of 85 tiles for
  z11-14, z12 packs of 320 tiles for z15-16) times a per-tile size measured on the test phone (`TILE_BYTES`, below).
  Packs another saved corridor already holds are not counted.
- The SDK's limit: 750 tile packs per TileStore (Mapbox's terms). The window refuses a download past it, by name ("Too
  much satellite is saved on this device. Remove some in More, Offline maps first."); an engine failure ("Tile pack
  limit exceeded") is a Download failed row and a report.

## Proof
MEASURED — filled in from the device runs (below).

## Look questions for the owner (proposals, not picked)
1. The Layers "Corridors" row: built as the least change (a count tag, tap opens Offline maps). Other wholes: a row
   per saved corridor in Layers; or no row in Layers at all (Offline maps only).
2. New words, not in the proposal: "Chosen: lowest 3 km", "It is already on this device.", "Working out the size…",
   "The app could not read this water from the map. This is an error in the app.", the 750-pack refusal, the two
   end hints ("Tap one end of the part on the river." / "Now tap the other end."), "part of the lake".
3. Stop deletes what came (no "paused" state kept).
4. "Part of it" snaps each end to the whole part tapped (no mid-part ends).
5. The two detail pictures: USGS NAIP of the Skagit River (public domain; `app/packages/ui-native/assets/README.md`),
   not B.C. and not Mapbox's own imagery. A B.C. picture from Mapbox would need its terms checked.
