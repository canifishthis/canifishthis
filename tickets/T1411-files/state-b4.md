# Batch 4 state (b012/4-tiles)

- Updated: 2026-12-08 13:00 MST
- Taken by: batch 4 lane chat (Opus), started 2026-12-08 12:19 MST
- Merged in: local docs/T1426-T1427-triage (18d84dcc2, never pushed) for the "Extended" block.
- Sub-branches (merge into this one): b012/4-units (T1458 build, owner pick B), b012/4-swipe (T1427 items 1+2).

## Done (on this branch)
- T1292 ZOOM_LINE: Help drops the Zoom line on wide web windows; a tablet-wide phone app keeps the switch (02827e12a).
- T1403 items 1-3: tokens for the 12/12.5 overrides, BasinDays dash as a mark, SCALE_RULER (1ea0d4230).
- T1426 item 5 first half: phone Game fish | Salmon strip drawn at once (e84b6d49f). Item 3: owner said "no change".
- Owner picks 2026-12-08 recorded in T1426 / T1458.

## In hand
T1438: side builds in the main checkout -> data/generated/tiles-z12 (basemap done 149.5 MB; atlas running). Then ids
proof (T1324-files/measure/ids.py), basemap `--release-only` for its sidecar, promote pmtiles + sidecar.

## Proof owed
Tile sizes; ids proof; same-place pictures web + both phones; airplane mode; pictures for T1292/T1403; device repro of
T1426 1/2/4/5 (items 1+2 pass in jsdom on the add-visit chips); T1427 + T1458 phones; step 5 phone pictures.

## Traps
- rtk's git push filter swallows the result: push with `rtk proxy git push` and check `git status -sb`.
- The basemap changed: batch 6's release needs `--accept-basemap <new id>` (T1448).
