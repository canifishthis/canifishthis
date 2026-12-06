# T1444 — Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m)

Status: OPEN — left (Claude): basemap build grid

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1444 | Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m) | OPEN | — | basemap build grid |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.txt`, speed `T1324-files/speed-a-b.md`.

## Why
Saves 4.1 MB on the forest-raster basemap; not visible in the T1324 pictures at z11-z14.

## Acceptance
Measured MB; web + phone pictures at Vancouver and the coast at z13/z16 show no visible change. Size: S.
Depends: T1438.
