# T1411 step 2, PR 2 — saving a satellite corridor on a phone (the owner's pick B, its save flow)

Phones only (Mapbox, both). The web has none of it, by file (AGENTS 34a; `app/tools/corridors-web.test.ts`).

## What a reader sees
- The water's Map tab: "Save satellite for offline" under "Show all N parts".
- Its window: Whole river / Part of it (the two ends tapped on the map), Standard / Close-up (a LIVE picture of the river
  being saved at each, below), "About N MB on this device. Parts you already saved are not downloaded again.", Download.
- More > Offline maps, "Satellite by area": each corridor's row — Kept or Downloading (a bar, the share, Stop) or
  Waiting for Wi-Fi or Download failed; its size; Remove. Storage used counts them, a part two areas share once
  (`corridorHeldBytes`: Standard and Close-up of one river are not counted twice).
- Layers: the Corridors row says how many are saved ("None saved", "2 saved") and opens Offline maps.

## How it works
- The download is a Mapbox TileStore tile region of `mapbox://styles/mapbox/satellite-v9` (the phone's satellite
  tileset) over the corridor's OUTLINE (`corridorShape`), not its box: `@app/map/corridor-packs` calls @rnmapbox/maps'
  native offline module with the MultiPolygon (its JavaScript takes only a box). The module wraps any geometry but a
  point pair in a GeometryCollection, and a region of one LOADS NOTHING (measured: 0 resources, "kept" at 0.0 MB):
  `app/patches/@rnmapbox__maps@10.3.19.patch` passes one geometry as itself (Android and iOS).
- ONE SOURCE OF TRUTH: the engine's regions. Each carries its corridor's record in its metadata; at start the app lists
  them and rebuilds the store (`corridors/native/saver.ts` `start`). A region whose record cannot be read is reported and
  listed as a Download failed row, "Unknown satellite area", with Remove (W46: it would hold packs unseen). A download
  the app was closed in goes on.
- Progress: one store write per 500 ms per corridor, done at once; the store replaces the row in place, so the outlines
  and the plain ground are not recomputed and the map style is never rebuilt for a tick.
- Wi-Fi only: the update setting (More > Offline maps, "Wi-Fi only"). On mobile data a new download is made and held
  (Waiting for Wi-Fi) and goes on when the connection is not metered. Until the setting is read (the update service
  loading) it counts as on, so nothing starts over mobile data first.
- Stop = pause, then remove: what came is deleted. Remove deletes the tile region and the row. A pause's cancel is no
  failure, however many the engine sends (iOS sends two per pause): an error for a row held for Wi-Fi or being stopped
  is ignored. A Stop or Remove while the region is still being made waits for it.
- The window greys Download when every pack is already on the device ("It is already on this device."): the button's
  own disabled look, nothing new.
- Size: the SDK gives no estimate, so the app counts the tile packs the outline touches times each band's pack bytes,
  measured (below). Packs another saved corridor already holds are not counted.
- MEASURED on the AVD n1_pixel_mapbox, 2026-12-05 (the test bed's `corridor-probe`, `CORRIDOR_PROBE=zooms`), the
  Mamquam River's outline, one region per zoom:

  | zoom alone | packs | bytes | the outline's tiles at |
  |---|---|---|---|
  | z11, z12, z13 | 4 | 22,573,474 | z11: 4 |
  | z14, z15 | 7 | 129,601,696 | z12: 7 |
  | z16 | 0 | 0 | (no z16 packs) |

  So Mapbox Satellite comes in z11 packs for z11-13 and z12 packs for z14-15, and z16 cannot be kept offline. The
  proposal's Standard z11-14 and Close-up z11-16 fetched the very same 11 packs, 152.2 MB (the first full run). Built
  meanwhile: Standard z11-13 (the Mamquam: about 22.6 MB), Close-up z11-15 (about 152 MB); look question 6.
- The SDK's limit: 750 tile packs per TileStore (Mapbox's terms). The window refuses a download past it, by name ("Too
  much satellite is saved on this device. Remove some in More, Offline maps first."); an engine failure ("Tile pack
  limit exceeded") is a Download failed row and a report.

## Proof (2026-12-05)
- Android, AVD n1_pixel_mapbox (`corridor-save`, 10/10 steps): the window; a real download of the Mamquam River
  (Standard, 4 packs, 22,573,474 bytes against 22,573,476 estimated); airplane mode: saved satellite inside the outline,
  plain outside, the key's row; the app closed and opened with no connection: still listed (the engine's regions are the
  one source); Remove: the row and the engine's region gone. The Downloading row is SEEDED (`done=0.45`): a second
  download of the same river came from the TileStore's cache at once, with no row to picture.
- iPhone, n1_iphone_mapbox (`corridor-save-ios`, 3/3): the window, a real download to Kept (22.6 MB, the patch works on
  iOS), still listed after a restart, Remove. The simulator cannot go offline (it shares the Mac's network): airplane
  mode is proved on Android only.
- `corridor-layers`: the Layers row's tag ("1 SAVED"), and a tap opens Offline maps.
- After the review (#637), on main with #636: `corridor-save` 10/10 again (22,573,474 bytes against 22,573,476
  estimated) and `corridor-save-ios` 3/3, on the kept devices (`TESTBED_AVD=n1_pixel_mapbox`,
  `TESTBED_SIM=n1_iphone_mapbox`, installed over).
- Pictures: `corridors-save-window.png`, `corridors-save-offline.png`, `corridors-save-layers-ios.png`.
- Not proved on a device: Wi-Fi only holding a download on mobile data (unit-tested: `saver.test.ts`); Stop on a real
  download; a real "Part of it" download (the Mamquam is one part); a failed download's row; the 750-pack refusal.

## Look questions for the owner (proposals, not picked)
1. The Layers "Corridors" row: built as the least change (a count tag, tap opens Offline maps). Other wholes: a row
   per saved corridor in Layers; or no row in Layers at all (Offline maps only).
2. New words, not in the proposal: "Chosen: lowest 3 km", "It is already on this device.", "Finding the size…",
   "Unknown satellite area" (the row of a saved area the app cannot read),
   "The app could not read this water from the map. This is an error in the app.", the 750-pack refusal, the two
   end hints ("Tap one end of the part on the river." / "Now tap the other end."), "part of the lake".
3. Stop deletes what came (no "paused" state kept).
4. "Part of it" snaps each end to the whole part tapped (no mid-part ends); on a water of one part it is greyed with
   the water map's own words ("This river is one part").
5. (ANSWERED 2026-12-06, "A: The chosen river, live": see "Owner answers 2026-12-06" below.)
6. The two details, now that the packs are measured (the proposal's z11-14 / z11-16 were the same 152 MB, and z16
   cannot be kept offline): A (built) Standard z11-13 and Close-up z11-15, sizes about 7x apart (the Mamquam: 23 MB /
   152 MB); B one detail only, z11-15, and the window loses its Detail row.

## Owner answers 2026-12-06 (built in `feat/T1411-corridor-detail-live`)
- Detail pictures, "A: The chosen river, live": the window's Standard / Close-up pictures are small non-movable Mapbox
  satellite maps of the river being saved (`@app/map/corridor-picture`, `ui-native/src/corridors/native/LivePicture.tsx`),
  side by side, each at its detail's sharpest saved zoom (`corridorPictureZoom`: tile zoom 13 and 15; a 256 px tile is
  drawn one camera zoom below its own, so the camera is 12 and 14), looking at the middle of the river's longest line
  (`riverPoint`). The owner: "we need it to be able to show the detail difference instead of zoomed out". When the
  tiles cannot be had the box says "The picture did not load. Check your internet." (W46; new words, a proposal until he
  says yes). They replace the bundled USGS Skagit pictures (files and README deleted; nothing else used them).
- Privacy: "Satellite areas you save for offline use stay on your phone until you remove them." (`IMAGERY_SAVED_PRIVACY`,
  `@app/core` imagery.ts, beside `IMAGERY_KEPT_PRIVACY`; the privacy page appends it, `tools/seo/html.ts`;
  `tools/imagery-cache.test.ts` pins both whole sentences). The other new corridor words: approved as written.
- "Part of it" ends: "we should have the slider logic like eaple i sent where you can slide a thing along the river for
  start and end (it runs up and down it? then displays km x to y?" and the water's Map tab card: "i dont like the layout
  of now with the save satellit. so muhch white space everywhere and the save satellite is kind of hidden idk... needs to
  play nice with more offlineline maps too": PROPOSALS ONLY, not built: `corridors-picker-proposal.md`.
- Proof (2026-12-06, after the pictures went live): Android n1_pixel_mapbox `corridor-save` 11 of 11 steps. The window shows both live Mapbox pictures side by side (Standard, Close-up); a real Mamquam download (22,573,474 bytes), airplane mode, restart and Remove pass. The river is opened online, then the connection is cut, then the window says "The picture did not load. Check your internet." in both pictures (Cowichan River). iPhone n1_iphone_mapbox `corridor-save-ios` 3 of 3 steps: both live pictures, download, restart, Remove. The simulator cannot go offline, so the offline sentence is seen on Android only.
  Pictures: `corridors-live-android-window.png`, `corridors-live-android-offline.png`, `corridors-live-ios-window.png`.

- Owner 2026-12-06 (dialog): the offline words "The picture did not load. Check your internet." → "Yes, as written".
