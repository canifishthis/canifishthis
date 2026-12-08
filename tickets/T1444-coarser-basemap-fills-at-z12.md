# T1444 — Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m)

Status: IN PROGRESS (b012/4) — grid built; left: the rebuild's numbers and pictures

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1444 | Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m) | IN PROGRESS (b012/4) | — | the rebuild's numbers and pictures |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Saves 4.1 MB on the forest-raster basemap; not visible in the T1324 pictures at z11-z14.

## Acceptance
Measured MB; web + phone pictures at Vancouver and the coast at z13/z16 show no visible change. Size: S.
Depends: T1438.
