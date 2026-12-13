# T1394 — Far too many "tidal water" labels on the phone map
Status: IN PROGRESS — left (Claude): phone pictures (Mapbox Pixel and iPhone) of the tidal labels and one name per lake, on rc.3 (owner said ship as built 12-08); merged #569 #577 #597 #721

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1394 | Far too many "tidal water" labels on the phone map | IN PROGRESS | — | Claude: phone pictures (Mapbox Pixel and iPhone) of the tidal labels and one name per lake, on rc.3 (owner said ship as built 12-08) |

Source: owner, 2026-12-03, on Mapbox trial build 51 (Play internal): "another ticket to add to the ui changes for next
version is SOOO many tidal water labels...". 0.12.0 UI scope (T1373).

## Found (T1401, 2026-12-04)
- Cause: a point label on a polygon is placed once per polygon piece per 512 px tile, and MapLibre drops only labels
  that overlap. A sea area, park or lake cut by tile edges is named once per piece. Every copy is ours (`lake__label`,
  `park__label`, `tidal_water__label`); the base map draws none of these names.
- Tried and reverted: a 190 px `text-padding` below z14 on those layers (a `lake__label_wide` layer for big lakes).
  At z11 it hid the names it meant to keep: Stave Lake, Alouette Lake, "Tidal water" and the park names drew no label,
  because the padding makes a name yield to any label within 190 px, not only to its own copies. Branch
  `feat/ui-sweep-labels` (commit 4b0d3aece) holds it, with a useful spread test.
- The fix: one label point per feature in the tiles (the pipeline's `lake_name` point layer, T1210, carried past z7,
  and the same for tidal water and parks). It needs a tile rebuild, so it is not in T1401.

## Work
1. Reproduce on both engines at the same places (coast, an estuary, a river mouth), MapLibre build 50 and Mapbox
   build 51, with pictures: is it Mapbox only (its own symbol placement and collision on the tidal polygon, which is
   cut per tile) or on MapLibre too?
2. Find the layer that writes the label (`app/packages/map/style/layers.source.json`, the `tidal_water` source layer,
   T166) and why it repeats: a label per tile piece or per polygon part, no `symbol-spacing`, no minzoom.
3. Fix it in the one style source (built to `style.json`, both engines read it): one label per sea area or estuary at
   a sensible zoom, never over our waters' names. Same check for any other area label that repeats the same way.
4. The owner sees the before/after pictures before it merges (a new look).

## Acceptance
At the places in 1, at most one "tidal water" label in view at each zoom on both engines; the render and style tests
pin it. Depends: none. Size: S. Owner: yes, the look.

## Merged in 2026-12-04 (T1412)

### T1396 — Base map: one place name is drawn two or three times ("Stave Lake", "Say Nuth Khaw Yum Park") (from T1396-base-map-draws-one-name-several-times.md)
Status was OPEN, cause found in T1401; no commits (a padding fix tried and reverted, branch `feat/ui-sweep-labels` commit
4b0d3aece, which holds a useful spread test). Release: NEXT update (moved out of T1372 item 11, 2026-12-03).
Source: T1372 item 11 (owner's list and tester feedback, 2026-12-02): "Duplicate base-map labels ("Say Nuth Khaw Yum
Park" twice, "Stave Lake" three times): find the cause, dedupe." The GSD UI-SPEC review (T1395, 2026-12-03) marked it a
bug, not a design item. It shares T1394's cause and fix (same T1401 finding): one label point per feature in the tiles
(the `lake_name` point layer, T1210, carried past z7, and the same for tidal water and parks), needing a tile rebuild.
Left: reproduce the Rules and Conditions maps around Stave Lake and Golden Ears Park, web and phone, at the testers'
zooms, noting which layer draws each copy; fix at the source (`layers.source.json` or the tile build), never with a
per-name list; a test that one feature gets one label in view at those zooms.
Acceptance: pictures before and after at the reported places; the test; T1372 item 11 says "moved to T1396".
Depends: nothing. Size M. Owner: no. Default: one label per feature in view. Owner lines: none.

## Built (b012/4, 2026-12-08)
- Built (3330e4338, da8209ef2): point layers `lake_label` (7,601), `park_label` (797), `tidal_water_label` (69, the tidal pieces dissolved into one area), from the written polygon files (`export.export_area_labels`): one point per feature in its biggest piece, plus one per z8 tile a feature fills >= 10% of. `lake`, `park`, `park_closed`, `tidal_water` labels read them (`label.sourceLayer`). +1.5 MB atlas. Tests: `test_tile_area_labels.py` (3 mutants fail), `tools/T1394.area-labels.test.ts` (fails on the old style), the style golden re-recorded.
- Seen (`labels.json` beside the pictures): "Tidal water" no longer repeats (coast z11: 3 -> 0 in view); Helena Lake named once. COST for the owner's look: a big lake or the sea is named only where its point is, so zoomed in on part of it no name shows (lake district z12: 6 -> 3 names; Lac la Hache unnamed there). Also: this style draws no lake/park/tidal names on tiles built before it, so the app with it must ship with these tiles.
- Rebuilt with every b012/4 trim (T1440, T1441, T1444, T1394) through heavy.sh into the worktree's `data/generated/tiles-trim`: atlas 148.88 -> 144.53 MB ("tiles and bundle agree", tile version `70ae251e968ca3b2.06ae56442ec6`), basemap 156.77 -> 118.46 MB (`basemap-48cccbd0ef77`, sidecar by `--release-only`); pair 305.65 -> 262.99 MB (target 212: T1443 + T1445 still to come). ids proof vs the live z12: stream 1,269,790, lake 387,483, wetland 55, 0 missing, 0 new. Per-layer MB (each layer gzipped alone): `/private/tmp/claude-502/s/090537757410/scratchpad/trims/stats/`. Web pictures today | trims at the six T1324 spots, z11/12/13/16: `/private/tmp/claude-502/s/090537757410/scratchpad/trims/web-<spot>-z<zoom>.jpg`.

## Owner

- [x] 2026-12-08 — One name point per lake (lake district z12 picture: Helena Lake once, Lac la Hache unnamed while
  its point is off screen): ship it? → "Shop how it is now but 0.12.1 will find a way to make it work zoomed on too"
  (ship as built; the zoomed-in name is T1469).
