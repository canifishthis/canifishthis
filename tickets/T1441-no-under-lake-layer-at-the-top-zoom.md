# T1441 — No under_lake layer at the top zoom

Status: DONE — a7f508976; rebuilt, measured and promoted in batch 4 (25cc6da8a)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1441 | No under_lake layer at the top zoom | DONE | a7f508976 | promoted in batch 4 |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
`under_lake` at the top zoom costs 5.0 MB on the z12 build (5.9 today). Check against T493 why it exists first.

## Acceptance
Nothing T493 needs is lost (read T493, test what it asked for); size measured. Size: S. Depends: T1438.

## Built (b012/4, 2026-12-08)
- Built (a7f508976): `export_streams` writes a lake's `under_lake` thread with maxzoom 11 where its lake is drawn (`lake_z`), and cuts the 203,664 threads first drawn at the top zoom; a lake drawn with no polygon keeps its thread to the top (the only line joining its creek; dropping it would reopen the T493 gap). T493 read: what it asked is the lake LINK (in `stream`, below the lake's zoom), untouched. Test `test_tile_under_lake_top.py` (two mutants fail).
- Measured: under_lake layer 9.77 -> 3.14 MB (layer-alone gzip); atlas net -4.35 MB with T1394's +1.5 MB of label points. Seen: the dotted thread through a lake is drawn at z10-z11 only now (lake district z12 pictures).
- Rebuilt with every b012/4 trim (T1440, T1441, T1444, T1394) through heavy.sh into the worktree's `data/generated/tiles-trim`: atlas 148.88 -> 144.53 MB ("tiles and bundle agree", tile version `70ae251e968ca3b2.06ae56442ec6`), basemap 156.77 -> 118.46 MB (`basemap-48cccbd0ef77`, sidecar by `--release-only`); pair 305.65 -> 262.99 MB (target 212: T1443 + T1445 still to come). ids proof vs the live z12: stream 1,269,790, lake 387,483, wetland 55, 0 missing, 0 new. Per-layer MB (each layer gzipped alone): `/private/tmp/claude-502/s/090537757410/scratchpad/trims/stats/`. Web pictures today | trims at the six T1324 spots, z11/12/13/16: `/private/tmp/claude-502/s/090537757410/scratchpad/trims/web-<spot>-z<zoom>.jpg`.
