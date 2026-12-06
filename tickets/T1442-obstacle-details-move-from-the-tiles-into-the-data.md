# T1442 — Obstacle details move from the tiles into the release data

Status: OPEN — left (Claude): tiles keep position + type only; data holds the rest

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1442 | Obstacle details move from the tiles into the release data | OPEN | — | tiles keep position + type only; data holds the rest |

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.txt`, speed `T1324-files/speed-a-b.md`.

## Why
Obstacle properties cost 2.8 MB in the z12 tiles; in release data they cost 0.24 MB gzipped (2.59 raw), or 0.52 MB
with lon/lat (3.19 raw).

## Catch
Obstacles have no MVT feature id (`obstacle_id` is a string), so a tap is matched by position unless the tile keeps a
small id; the style filters icons on `type`, so `type` stays in the tile or the filter changes. Rule 5 holds.

## Acceptance
Obstacle tap opens the same details as today on web + phone; icons unchanged in pictures; MB measured. Size: S-M.
Depends: T1438.
