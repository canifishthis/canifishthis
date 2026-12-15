# T1585 — Map files smaller with nothing changed on screen (~22 MB)

Status: OPEN — owner 2026-12-14 picked it (T1576 follow-on); in rc.6, not rushed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1585 | Map files smaller with nothing changed on screen (~22 MB) | OPEN | perf/T1585-map-files | items 1 (name only) and 4 built, PR open, W69 review then merge; item 2 (basemap): separate lane with T1586; item 3: kept (below); buffer + grids: T1587 (look change, 34d) |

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

## Built 2026-12-15 (side builds beside the live atlas, rule 17; whole files; the base build equals the live 144.5 MB)
Pixel test: the 22 web views (Mamquam z9-15 light+dark, Lower Mainland / Osoyoos / Howe Sound z7-13) through
`app/tools/label-shots.mjs`; the renderer's own noise floor (base against base) is 1,458 px in one view.

| piece | atlas bytes | saved | on screen |
|---|---|---|---|
| base | 144,525,780 | | |
| item 1 shipped: `name` off stream / lake / wetland tiles (`LayerSpec.file_only`) | 143,737,657 | 0.79 MB | same as the noise floor (1 symbol-count flip, the basemap's `roads_shields`, also in base vs base) |
| buffer 40 -> 8 units (all but `stream_name`) on top | 137,153,026 | 6.58 MB more | NOT neutral: 197,822 px, 4 of 22 views change a label count (flow arrows, mu / park labels) |
| `stream_name` + `mu` on the 2048 grid on top | 134,357,226 | 2.80 MB more | NOT neutral: stream names move, a name drops or appears (Mamquam z11: 13 -> 12) |

LOOK CHANGE, GOES TO T1587 (34d): buffer 8 units (-6.6 MB) and the 2048 grid for `stream_name` + `mu` (-2.8 MB). Code
for both was tried and left out of this PR (`--buffer=1`; `ALONE_DETAIL`/`OWN_PASS_DETAIL` 11 with the tolerances halved).
"Features sorted by id": 0 bytes on a Lower Mainland subset (+8 B), not built. Tile parity (1,506 sampled tiles): no id
appears that the base lacks; `name` is on no stream / lake / wetland tile; no other property differs.

Item 4 shipped (rule book, `synopsis.py`): 11,722,031 -> 10,583,181 B = -1.14 MB (not 1.3). Text of all 88 pages, the
400 links and the page boxes the same (the PDF has no /PageLabels); worst page mean pixel difference 0.27/255; the copy
is deterministic; the render gate and the append index pass.

Item 3 (glyph ranges) KEPT, not shipped: 631 (not 632) of 776 files hold no glyph, worth 2.6 MB on disk and ~0.06 MB of
download. Device check on n1_pixel_mapbox (0.12.0, Mapbox): with the 631 gone the map draws and nothing is logged; but a
requested range that is missing (Noto Sans Italic 0-255) makes Mapbox log "Failed to load glyph range" and the app
REPORTS a failure (`styleAssets.ts`). A label with a character in a dropped range (a spot name in Chinese) would do the
same, so the files stay. Revisit with G2 in T1587.

Item 2 (basemap) after #944: T1586's lane.
