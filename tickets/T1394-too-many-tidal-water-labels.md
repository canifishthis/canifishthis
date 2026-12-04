# T1394 — Far too many "tidal water" labels on the phone map
Status: OPEN — cause found in T1399; left (Claude): label points in the tiles (needs a tile rebuild)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1394 | Far too many "tidal water" labels on the phone map | OPEN | — | one label point per feature in the tiles (tile rebuild); a padding fix was tried and reverted |

Source: owner, 2026-12-03, on Mapbox trial build 51 (Play internal): "another ticket to add to the ui changes for next
version is SOOO many tidal water labels...". 0.12.0 UI scope (T1373).

## Found (T1399, 2026-12-04)
- Cause: a point label on a polygon is placed once per polygon piece per 512 px tile, and MapLibre drops only labels
  that overlap. A sea area, park or lake cut by tile edges is named once per piece. Every copy is ours (`lake__label`,
  `park__label`, `tidal_water__label`); the base map draws none of these names.
- Tried and reverted: a 190 px `text-padding` below z14 on those layers (a `lake__label_wide` layer for big lakes).
  At z11 it hid the names it meant to keep: Stave Lake, Alouette Lake, "Tidal water" and the park names drew no label,
  because the padding makes a name yield to any label within 190 px, not only to its own copies. Branch
  `feat/ui-sweep-labels` (commit 4b0d3aece) holds it, with a useful spread test.
- The fix: one label point per feature in the tiles (the pipeline's `lake_name` point layer, T1210, carried past z7,
  and the same for tidal water and parks). It needs a tile rebuild, so it is not in T1399.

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
