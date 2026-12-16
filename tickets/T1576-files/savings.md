# T1576 follow-on: more ways to shrink the app's storage (measured 2026-12-14)

Owner, verbatim: "The breakdown doesn't show what is using the storage. Maybe we could look for other easy wins in the
regulation data? Should be smaller then 50 maybe?" and "opus could be used to find savings here look at complex ways to
find savungs". Regs data formats are T1583 (POSTPONED); removed satellite areas T1581; the Offline maps total T1582.

How (mine): three Opus measuring lanes, nothing changed. Device: n1_pixel_mapbox (lock 1, reinstall only), the 0.12.0
APK the owner has (052509e51). Tiles: every unique tile of the live atlas (144.5 MB) and basemap (118.5 MB) re-encoded,
saving = same tiles re-encoded unchanged minus re-encoded with the cut. App: the vc57 AAB and release r-cfb8e97ccdb7.
EST = estimated, not measured on the whole file or a device.

## The unnamed ~70 MB and the 25.7 MB cache: found

| item | MB (emulator / owner est.) | capped? | written by |
|---|---|---|---|
| Mapbox's map cache `files/.mapbox/map_data/map_data.db` | 61.3 / ~55-61 (measure.md counted 6.2) | yes, ~57 + wal | Mapbox SDK; size never set (`packages/core/src/imagery.ts:141`) |
| ...of it: the app's OWN atlas/basemap tiles from `127.0.0.1` | 18.5-21.3 | inside the cap | `tile-server/.../TileHttpServer.kt:196` sends `no-store`; Mapbox caches anyway; URL changes each launch, so never reused |
| satellite packs owned by no area (`tile_store`) | 870 here / ~10-15 his | trimmed only past 1 GB | rnmapbox `deletePack`, `corridorPacks.ts:110` (T1581 frees future removes, not old leftovers) |
| `cache/synopsis-open.pdf` (rule book + highlight, a full copy) | 11.7 / 11.7 | no | `packages/ui-native/src/regs/synopsisPdf.native.ts:107` |
| `cache/http-cache` | 5.6 / up to 10.5 | 10 MiB | RN `OkHttpClientProvider.kt:62` |

His cache: 11.7 + up to 10.5 + ~2.2 fonts and compiled code = ~24-25 (matches 25.7). Update peak (from code, not
measured): atlas + basemap both downloaded whole: steady ~343, staged ~673, up to ~818 MB during the move out of the
system download folder (`BgDownloadModule.kt:95-97`); the space check counts the download once, not the copy.

## Savings

| # | item | MB now | MB saved | cost (speed, looks, risk) | code |
|---|---|---|---|---|---|
| D1 | local sources `volatile` + clear `map_data` once at upgrade | 55-61 | 18-21 junk; up to ~55 for map-only users | none seen; device test (EST) | `packages/map/src/native/style.ts`, `mapbox/View.tsx:110` |
| D2 | free satellite leftovers once, first launch after T1581 | ~10-15 his | ~10-15 (EST) | never a kept area; W69 (deletes) | T1581's `free()` |
| D3 | delete `synopsis-open.pdf` on close (or draw the highlight over the page) | 11.7 cache | 11.7 | re-copy on each marked open | `synopsisPdf.native.ts:107` |
| A1 | atlas: `name` off stream/lake/wetland, buffer 40→8, `stream_name`+`mu` grid 2048, sort by id | 144.5 | 9.9 | none on screen | `pipeline/deliver/tiles/tippe.py:211,376,380`; `layers.py:130,170,216` |
| B2+B3 | basemap: roads/boundaries z12 grid 8192→2048; unread fields off | 118.5 | 7.2 | none (1.6→3.1 m roads) | `basemap_grid.py:40`; `basemap_roads.py:36` |
| G1 | glyphs: drop the 632 empty range files | 17.4 | ~3-5 (EST) | none; Mapbox missing-range check | `pipeline/deliver/tiles/assets.py:52` |
| R1 | run timing stored gzipped | 5.84 | 4.8 | ~100-200 ms first open (EST) | `packages/data/src/spots/runTimingStore.native.ts:7` |
| P1 | rule book: max zip + path coords 0.1 pt | 11.72 | 1.3 | pixel diff ≤0.55/255; text, links same | `pipeline/deliver/release/synopsis.py:69-96` |
| N1 | GIF + extra WebP decoder off (app) | 0.82 | 0.82 | WebP decode check | `gradle.properties:56,60` |
| G2 | glyphs: only the 13 ranges labels use | 17.4 | ~14 (EST, incl. G1) | a spot name in Arabic/CJK/Hindi draws blank | `assets.py:52` |
| A2 | atlas water simplified at z12, tol 1.5 | 113 at z12 | +6.6 | up to ~4.7 m more at z14-16 | `tippe.py:186` |
| B1 | basemap `earth` off, background takes earth colour | 118.5 | 8.0 | per-theme background: 34d | `basemap.py:76`; app runtime style |
| K1 | coho loader sheets colour-snapped (app) | 3.37 | 2.6 | linocut grain goes: 34d | `app/tools/build-coho.mjs` |
| P2 | rule book photos 1200 px q75 | 11.72 | +1.4 | photos softer zoomed | `synopsis.py:27-30` |
| C1 | tiles zstd 19 + trained dictionary | 263 | ~28 (EST) | tile reader on both phones; speed test | `modules/tile-server/*/PmTilesReader.*` |
| A4 | atlas: z12 dropped, overzoom z11 (4096 grid) | 131 (z11+z12) | ~33 (EST) | z11 ~5x heavier to draw; speed test | `tippe.py` maxzoom, `ladder.MAX_ZOOM` |
| U1 | update: data files shared by content name; read downloads in place | peak | up to 50 + one file at peak | install/boot rework; W69 | `packages/data/src/release/install.ts:462-466` |
| B4 | basemap buffer 8 units | | 6.3 (overlaps) | drops landuse pieces: **T1443 chat** | basemap build flags |

Not worth it: stream pieces under 1-2 px (0.9, removes tappable sections); tile dedup (already done); basemap name:xx
(0.09); dex/R8 (<1); pdfium → PdfRenderer (5.2 app, high risk). Also found: atlas `obstacle.water` U+FFFD comes from
`data/source/bc/pscis_crossings.gpkg` (broken at fetch).

Picked by the owner 2026-12-14: "C: B + big changes", "Drop basemap's copy (Recommended)", "All data changes in rc6 but it isn't a rush doesn't need to be done tonight". Tickets T1584-T1591.
