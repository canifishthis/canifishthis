# T1585 — Map files smaller with nothing changed on screen (~22 MB)

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1585 | Map files smaller with nothing changed on screen (~22 MB) | OPEN | — | lane: pipeline change + a data build for rc.6 (W69 review: release files) |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work (each measured on the real files in T1576-files/savings.md)
1. Province map (atlas, 144.5 MB): `name` off stream / lake / wetland, tile buffer 40 -> 8 units on every layer but
   `stream_name`, `stream_name` + `mu` on the 2048 grid, features sorted by id: -9.9 MB
   (`pipeline/deliver/tiles/tippe.py:211,376,380`, `layers.py:130,170,216`). Grep the app for a reader of stream `name` first.
2. Basemap (118.5 MB): roads + boundaries z12 grid 8192 -> 2048, properties nothing reads off: -7.2 MB
   (`basemap_grid.py:40`, `basemap_roads.py:36`).
3. Map fonts: the 632 empty glyph range files not shipped: ~3-5 MB on the phone (`pipeline/deliver/tiles/assets.py:52`);
   a device check that Mapbox draws when a range file is missing.
4. Rule book: max zip level + path coordinates at 0.1 pt inside `_shrink` (`pipeline/deliver/release/synopsis.py:69-96`):
   -1.3 MB; every page's text, the 400 links and page labels the same.
5. Proof: `build_parity.py` beside the live atlas (rule 17, never rebuild live), the T1576 pictures area (Mamquam) shot
   before/after in the app, the `storage-size` row in the speed report.
