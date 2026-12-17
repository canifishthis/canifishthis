# T1442 — Obstacle details move from the tiles into the release data

Status: OPEN — left (Claude): tiles keep position + type only; data holds the rest

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1442 | Obstacle details move from the tiles into the release data | OPEN | — | tiles keep position + type only; data holds the rest |

Release: future
Affects: data

Source: T1324 follow-up, owner 2026-12-06 picked option D (212 MB of tiles, from 434) from web + phone pictures
(`T1324-files/pick-web-and-phone.jpg`): "lets do D then the blur really didnt seem bad?". Measured in
`T1324-files/size-report.md`, ids proof `T1324-files/ids-proof.md`, speed `T1324-files/speed-a-b.md`.

## Why
Obstacle properties cost 2.8 MB in the z12 tiles; in release data they cost 0.24 MB gzipped (2.59 raw), or 0.52 MB
with lon/lat (3.19 raw).

## Catch
Obstacles have no MVT feature id (`obstacle_id` is a string), so a tap is matched by position unless the tile keeps a
small id; the style filters icons on `type`, so `type` stays in the tile or the filter changes. Rule 5 holds.

## Acceptance
Obstacle tap opens the same details as today on web + phone; icons unchanged in pictures; MB measured. Size: S-M.
Depends: T1438.

## Stopped (b012/4, 2026-12-08): not in this rebuild
Not built: it is not a tile trim but a new data path, and a wrong guess drops what a tap shows an angler.
- The details have no home in the release today: the bundle has no obstacle table (`pipeline/deliver/bundle`, batch 6's
  data build) and the web's map assets sit at a fixed `/map-assets/v1/`, not per tile version, so a file there would not
  pair with the tiles that name the ids.
- The tile must keep `type` (the icons) and an id the data is keyed by: `obstacle_id` is a string ("pscis:123456"); a
  numeric MVT id would renumber with the data (T1446's stable keys).
- The tap reads the rendered feature's properties (`map-props` `onPressObstacle` -> `ObstacleSheet` -> `obstacleSheet`);
  it would need a lookup on both engines, offline on the phone.
Options to pick from: (A) an `obstacle` table in the bundle keyed by `obstacle_id` (the tile keeps `obstacle_id` +
`type`; ~0.5 MB of tile ids remain, so it saves ~2.3 of the 2.8 MB) with a bundle rebuild in batch 6; (B) a sidecar in
the tile release folder beside the atlas (`release/tiles/<version>/obstacles.json`, installed like the map assets) with
a web fetch by tile version; (C) leave it (2.8 MB). Saves at most 2.8 MB of the ~94 MB still to go to 212.
