# T1576 step 1: what fills the app's storage (measured 2026-12-14)

How: the test bed's `storage` scenario (`app/tools/testbed/scenarios/storage.mjs`, `lib/storage.mjs`) on the emulator
`n1_pixel_b` (reinstall only), the 0.12.0 build the owner has (052509e51, versionCode 55), staging data r-cfb8e97ccdb7.
The app's folders are read as root (`du`). Sizes are decimal MB (1 MB = 1,000,000 bytes), as Android's Storage page and
the app's Offline maps page count. Steps: as found; opened on the live release; one satellite area saved (Mamquam River,
whole river); a big update staged, then applied; the next launch; back on the live release; the area removed; the next
launch after that. Runs 3 and 4 (the two that got that far) agree to 0.5 MB.

## The totals at each step

| step | app | user data | cache |
|---|---|---|---|
| as found, and on the live release | 83.3 | 351.7 | 4.0 |
| one satellite area saved (the screen says 152.2 MB) | 83.3 | 510.8 | 4.0 |
| a big update staged beside the set in use | 83.3 | 561.1 | 4.1 |
| that update applied (first launch on it) | 83.3 | 510.7 | 4.1 |
| the area removed (the screen no longer lists it) | 83.3 | 510.9 | 4.0 |
| the next launch after Remove | 83.3 | 512.3 | 4.1 |

## By folder (with the area saved)

| folder (in the app's data folder) | MB | what it is | written by | fetched again? |
|---|---|---|---|---|
| `files/release/tiles/<v>/atlas-*.pmtiles` | 144.5 | the province map: waters, colours, names | `packages/data/src/release/install.ts:330` (`bigFiles`), `:410` (`install`) | yes, with the release |
| `files/release/tiles/<v>/map-assets-1/` | 17.4 | map pictures, fonts and icons | `install.ts` (the assets pack, unpacked) | yes |
| `files/release/basemap/<id>/*.pmtiles` | 118.5 | roads, towns, land and forest under the map | `install.ts:330` | yes |
| `files/release/r-<release>/` | 50.4 | regulations, waters, salmon, conditions (SQLite and data files, stored unzipped) | `install.ts:410` | yes |
| `files/synopsis-<sha>.pdf` | 11.7 | the rule book (PDF) | `install.ts:600` | yes |
| `files/feeds/runtiming.json` | 5.8 | run timing | `packages/data/src/spots/runTimingStore.native.ts:7` | yes |
| `files/.mapbox/tile_store/` | 154.5 | saved satellite areas (Mapbox's offline store) | `packages/map/src/native/mapbox/corridorPacks.ts:110` (remove), rnmapbox `deletePack` | yes, by saving the area again |
| `files/.mapbox/map_data/` | 6.2 | Mapbox's cache of satellite pictures looked at | the Mapbox SDK; the app never sets its size (`packages/core/src/imagery.ts:141`) | yes |
| `cache/` | 4.0 | the system's and the web client's cache | Android, the HTTP client | yes |
| `files/spots/`, `files/spots/photos/` | 0 here | the angler's own spots and photos | `packages/data/src/spots/store.native.ts`, `photoStore.native.ts` | **never dropped** |
| `bg-download/` (on the phone's app storage) | 0 when idle | a download in flight, moved into `files/` when done | `apps/mobile/modules/bg-download/.../BgDownloadModule.kt:68` | yes |

Everything but spots and photos can be fetched again. No spots or photos were on the test phone.

## What the steps show

1. **One release on the phone, never two.** After an update the old set is deleted at the first launch on the new one
   (`install.ts:608` `prune`, called from `packages/data/src/release/boot.ts:548`). While an update waits to be applied,
   the new set sits beside the old (+50.4 MB here). The test channel's "big" update copied only the data set; an update
   that changes the basemap or the tiles would add that file too (+118.5 or +144.5 MB) until the next launch (not measured).
2. **Remove does not free a satellite area at once.** Mapbox drops the area from its list, but its pictures stay in
   `files/.mapbox/tile_store/` (152 MB). They were still there after the next launch, and were gone by the next run on
   the same phone (an emulator restart and another app session later). When Mapbox clears them is not pinned down.
   "Choose another part" replaces an area the same way, so the old part's pictures stay too.
3. **Two map files are most of it.** In both, the top zoom (z12) is most of the bytes: the province map 107.8 of 144.5 MB
   (streams 62 %, lakes 15 %, stream names 9 %); the basemap 73.8 of 118.5 MB (land and forest 48 %, roads 25 %).
4. Nothing is stored zipped: the data files arrive gzipped and are stored unzipped, so SQLite reads them in place.

## Against the owner's phone (Pixel, 0.12.0, 2026-12-14)

| | MB |
|---|---|
| one release, as measured | 351.7 |
| his three satellite areas, as Offline maps says | 188.8 |
| **sum** | **540.5** |
| his phone's user data | 610 |
| **not yet named** | **about 70** |

His Offline maps page the same day (his screenshot): "Storage used 513.7 MB" = regulations 50.2 + rule book 11.7 + map of
B.C. 263.0 + his areas 188.8. A release keeps 26.8 MB the page does not count (map pictures and fonts 17.4, feeds 5.8,
Mapbox's own small files), so 610 - 513.7 - 26.8 = about 70 MB with no line anywhere.

The 70 MB is most likely satellite pictures kept after an area was removed or replaced (finding 2), plus Mapbox's cache of
satellite looked at, which grows with use. Neither can be read on his phone without root, so this stays a likely cause,
not a measured one. His app size (78.6 MB) and cache (25.7 MB) differ a little from the emulator's (Play's split APK,
his use).

## The Offline maps page today

It already shows "Storage used" (the release + saved areas, from the manifest and Mapbox's own counts), the
regulations (50.2 MB), the rule book (11.7 MB) and the map of B.C. (263.0 MB). The region rows have no size because every
region is part of the one province file. It does not count pictures kept after Remove, Mapbox's cache, feeds or cache.
