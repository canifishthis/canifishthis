# T1394 — Far too many "tidal water" labels on the phone map
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1394 | Far too many "tidal water" labels on the phone map | OPEN | — | all |

Source: owner, 2026-12-03, on Mapbox trial build 51 (Play internal): "another ticket to add to the ui changes for next
version is SOOO many tidal water labels...". 0.12.0 UI scope (T1373).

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
