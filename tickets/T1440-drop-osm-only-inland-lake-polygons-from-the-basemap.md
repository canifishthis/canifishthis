# T1440 — Drop OSM-only inland lake polygons from the basemap (rivers and ocean kept)

Status: IN PROGRESS (b012/4) — filter built; left: the rebuild's numbers and pictures

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1440 | Drop OSM-only inland lake polygons from the basemap (rivers and ocean kept) | IN PROGRESS (b012/4) | — | the rebuild's numbers and pictures |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
OSM inland lake polygons are ~58 MB of the basemap's water layer and mostly sit under our own lake polygons.
Removing them saves 27.6 MB on the z12 build. Kept: `kind_detail=river` areas (wide rivers, 85% of OSM water our atlas
does not cover) and the ocean. Cost: OSM-only ponds/reservoirs (~3% of OSM lake area); our lakes look a little paler
where OSM water sat under them (B column of the picture). Owner yes: option D includes it ("OSM-only ponds are
dropped" was in the option text he picked).

## Acceptance
Basemap water without OSM inland lakes; river areas and ocean present (`T1324-files/measure/cover.py` rerun); the
atlas lake ids unchanged; pictures at the lake district and lower Fraser. Size: S. Depends: T1438.
