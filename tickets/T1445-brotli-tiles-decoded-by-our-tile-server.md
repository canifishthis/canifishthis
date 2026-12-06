# T1445 — Brotli-compressed tiles, decoded by our tile server before the map sees them

Status: OPEN — left (Claude): decode on Android, iOS and web

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1445 | Brotli-compressed tiles, decoded by our tile server before the map sees them | OPEN | — | decode on Android, iOS and web |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.txt`, speed `T1324-files/speed-a-b.md`.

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
