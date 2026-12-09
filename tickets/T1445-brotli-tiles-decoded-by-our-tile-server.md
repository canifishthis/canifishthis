# T1445 — Brotli-compressed tiles, decoded by our tile server before the map sees them

Status: OPEN — later (0.12.1): follows T1443, moved there by the owner 2026-12-08

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1445 | Brotli-compressed tiles, decoded by our tile server before the map sees them | OPEN | — | later (0.12.1), after T1443 |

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
