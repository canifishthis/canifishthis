# T1440 — Drop OSM-only inland lake polygons from the basemap (rivers and ocean kept)

Status: IN PROGRESS — left (Claude): phone pictures of the basemap without OSM-only lakes, on rc.3; built, measured and promoted; merged #721

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1440 | Drop OSM-only inland lake polygons from the basemap (rivers and ocean kept) | IN PROGRESS | — | Claude: phone pictures of the basemap without OSM-only lakes, on rc.3; built, measured and promoted |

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

## Built (b012/4, 2026-12-08)
- Built (485de6d6b): `basemap.feature_filter` drops water polygons of kind `water`/`lake` unless `kind_detail` is `river`; ocean, reefs, river areas, river lines and the sea's label points kept. Tests: the filter, and a real tile-join run on a fixture (mutation: the old clause fails 2).
- Measured with T1444 in the same build: basemap water layer 49.96 -> 20.02 MB, basemap -38.3 MB in all. Cover check (`/private/tmp/claude-502/s/090537757410/scratchpad/trims/stats/cover.txt`, 1,500 z12 tiles): ocean, reef and river-area area 100% kept, inland OSM lake area 0%; 5.0% of the dropped inland water had no atlas polygon over it (OSM-only ponds, reservoirs). Atlas lake ids unchanged. Seen: our lakes read paler at z12+ (lake district) and the OSM-only ponds are gone (lower Fraser z13), as the option said.
- Rebuilt with every b012/4 trim (T1440, T1441, T1444, T1394) through heavy.sh into the worktree's `data/generated/tiles-trim`: atlas 148.88 -> 144.53 MB ("tiles and bundle agree", tile version `70ae251e968ca3b2.06ae56442ec6`), basemap 156.77 -> 118.46 MB (`basemap-48cccbd0ef77`, sidecar by `--release-only`); pair 305.65 -> 262.99 MB (target 212: T1443 + T1445 still to come). ids proof vs the live z12: stream 1,269,790, lake 387,483, wetland 55, 0 missing, 0 new. Per-layer MB (each layer gzipped alone): `/private/tmp/claude-502/s/090537757410/scratchpad/trims/stats/`. Web pictures today | trims at the six T1324 spots, z11/12/13/16: `/private/tmp/claude-502/s/090537757410/scratchpad/trims/web-<spot>-z<zoom>.jpg`.
