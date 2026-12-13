# T1444 — Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m)

Status: IN PROGRESS — left (Claude): phone pictures of the coarser z12 fills, on rc.3; built, measured and promoted; merged #721

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1444 | Coarser basemap fills at z12 (water and earth 6 m, landuse 12 m) | IN PROGRESS | — | Claude: phone pictures of the coarser z12 fills, on rc.3; built, measured and promoted |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Saves 4.1 MB on the forest-raster basemap; not visible in the T1324 pictures at z11-z14.

## Acceptance
Measured MB; web + phone pictures at Vancouver and the coast at z13/z16 show no visible change. Size: S.
Depends: T1438.

## Built (b012/4, 2026-12-08)
- Built (ca41293e9): `basemap_top.TOP_DETAIL` water/earth 10 (1024 units, ~6 m), landuse 9 (~12 m); roads, boundaries, places untouched. Test: the z12 tiles' extents per layer (mutation: the old grid fails).
- Measured with T1440 in the same build: landuse 71.29 -> 61.61 MB, earth 10.54 -> 10.13 (layer-alone gzip); its water share is inside T1440's line. No visible edge shift in the pictures at z13/z16 (Vancouver, coast).
- Rebuilt with every b012/4 trim (T1440, T1441, T1444, T1394) through heavy.sh into the worktree's `data/generated/tiles-trim`: atlas 148.88 -> 144.53 MB ("tiles and bundle agree", tile version `70ae251e968ca3b2.06ae56442ec6`), basemap 156.77 -> 118.46 MB (`basemap-48cccbd0ef77`, sidecar by `--release-only`); pair 305.65 -> 262.99 MB (target 212: T1443 + T1445 still to come). ids proof vs the live z12: stream 1,269,790, lake 387,483, wetland 55, 0 missing, 0 new. Per-layer MB (each layer gzipped alone): `/private/tmp/claude-502/s/090537757410/scratchpad/trims/stats/`. Web pictures today | trims at the six T1324 spots, z11/12/13/16: `/private/tmp/claude-502/s/090537757410/scratchpad/trims/web-<spot>-z<zoom>.jpg`.
