# T1439 — Both maps enlarge z12 past its top and keep small creeks hidden below z13

Status: OPEN — left (Claude): style change on web MapLibre + phone Mapbox

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1439 | Both maps enlarge z12 past its top and keep small creeks hidden below z13 | OPEN | — | style change on web MapLibre + phone Mapbox |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.txt`, speed `T1324-files/speed-a-b.md`.

## Plan
1. In `app/packages/map/style/layers.source.json` (AGENTS 28) the atlas and basemap sources get maxzoom 12 so both maps
   enlarge z12 at z13+; `pnpm style:build`. The `mus` (12) and basin (7) sources stay as they are.
2. Small creeks keep today's look: hidden below z13 by a style filter on what T1438 puts in the tiles. Owner
   2026-12-06, asked "At z12 every option shows all the small creeks; today they first appear at z13": "Hide until
   z13 (Recommended)" (they stay in the file).
3. `ui` agent (ui-change skill); web + phone pictures at the six T1324 spots, today vs new, at z11/z12/z13/z16.

## Acceptance
Both maps draw from z12 tiles at z13-z16 with no blank tiles; z12 creek density matches today's z12 in the pictures;
style tests pass. Size: S. Depends: T1438 (same release).
