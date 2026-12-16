# T1445 — Brotli-compressed tiles, decoded by our tile server before the map sees them

Status: OPEN — later (0.12.1): follows T1443, moved there by the owner 2026-12-08

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1445 | Brotli-compressed tiles, decoded by our tile server before the map sees them | OPEN | — | later (0.12.1), after T1443; plus T1588, T699 (merged, T1599) |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Brotli q11 instead of gzip: 226.3 -> 216.8 MB on the forest-raster stack; with T1444, 212.25 MB. zstd saves only
4.7 MB and iOS has no decoder for it: skip zstd.

## Plan
1. Build: tile-join/pmtiles with brotli for the atlas and basemap (the raster stays PNG).
2. Phone tile server decodes before Mapbox: iOS has brotli built in (Compression framework, iOS 15+); Android needs a
   decoder library (well-established, e.g. `org.brotli:dec`). Today the server refuses compression other than 0-2.
3. Web: pmtiles js 4.5.0 throws on brotli unless given a decompress function: a self-hosted decoder (no CDN).
4. Measure decode time per tile on a phone-class device; abandon if it slows panning.

## Acceptance
All three platforms draw brotli archives; decode cost measured; MB measured. Size: M. Depends: T1438, T1443.

## Moved to 0.12.1 (2026-12-08)

It depends on T1443, which the owner moved to 0.12.1 the same day to finish batch 4 sooner. Without the forest picture the saving is about 10 MB of 263 MB, for a new decoder on three platforms (one a new Android library). It ships with T1443.

## Merged in 2026-12-15 (T1599): T1588 — Map tiles compressed better (zstd or deflate with a trained dictionary)
From tickets/T1588-tile-compression-dictionary.md (full text in the archive after the next archive pass).
1. Map tiles compressed better (owner 2026-12-14: savings "C: B + big changes"; "Drop basemap's copy (Recommended)" of the province streams and lakes; "All data changes in rc6 but it isn't a rush"). Measures: [T1576-files/savings.md](T1576-files/savings.md); speed report: [T1445-files/speed.md](T1445-files/speed.md) (moved from T1588-files).
2. Speed tests first on both phones (tile decode time, first draw, a pan, before and after). Sample estimates: zstd 19 + 32 KB dictionary atlas -12.5 MB, basemap -15.8 MB (Android needs a library, iOS vendored C); deflate + preset dictionary -7.8 / -9.8 MB (zlib `setDictionary`, the web needs pako). Decode was faster (zstd) or equal; draw not measured without a reader.
3. The tile server is ours (`app/apps/mobile/modules/tile-server/*/PmTilesReader.*`), so the codec is free, but the tile compression byte changes: the app and data ship together. Owner decides the codec, then a lane. Read it with the brotli plan above (zstd has no iOS decoder).

## Merged in 2026-12-15 (T1599): T699 — Trim the map tiles and basemap
From tickets/T699-trim-tiles-and-basemap.md (full text in the archive after the next archive pass).
1. Due: measure the tile and basemap sizes now that depth draws from z8 (S). Any trim or rebuild waits for stocked lakes (T200) and the engine pick (T1155) (owner 2026-12-04: "Split: due piece in (Recommended)").
2. Scope when picked up: zoom ranges, attribute columns per layer and simplification per zoom for the tiles and the basemap (about 412 MB at the 2026-11-12 survey); measure each saving on the live release first, against what the map loses. No shipped change and no tile rebuild until the owner un-defers it; tiles and bundle share a vintage.
3. T891 part two folds in (owner "Fold into T699 later"): braids simplified harder at low and middle zoom in the tile build, keeping rule-bearing pieces tappable at high zoom; pictures first (Lillooet at Tipella, lower Fraser, Squamish, Skeena).
4. From T461: the tidal-water polygon simpler and quieter. The quieter look is built (f3038a255). Left: measure vertices and bytes of `tidal_water` per tile at z9-z14 and its frame-time share over the Fraser estuary and Howe Sound; simplify at the tile build (per-zoom tolerance, drop slivers, merge stream footprints); the tap answer must not move. Rides a tile rebuild that ships with a release.
