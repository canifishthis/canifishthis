# T699 — Trim the map tiles and basemap

Status: OPEN — due now: measure the tile and basemap sizes now that depth draws from z8 (S); any trim or rebuild waits for stocked lakes (T200) and the engine pick (T1155) (owner 2026-12-04: "Split: due piece in (Recommended)", T1409); was: POSTPONED (deferred, owner 2026-11-13, verbatim: "Then the last 2 items for after closed t

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T699 | Trim the map tiles and basemap (≈ 412 MB: zoom levels, per-layer detail, simplification per zoom); split out of T686 candidate 8 / group B question 4 | OPEN | — | due: measure the tile and basemap sizes now that depth draws from z8 (S); any trim or rebuild waits for stocked lakes (T200) and the engine pick (T1155) |

Source: T686 candidate 8 / group B question 4 (shrink shipped data): the atlas tiles and basemap are about 412 MB on disk
(186.9 MB pmtiles + 215 MB basemap dir at the 2026-11-12 survey). Owner's earlier answer: "After closed testing"; now deferred.

## Scope (when picked up)
Zoom ranges, attribute columns per layer, and simplification per zoom for the tiles and the basemap; measure each saving
on the live release first, against what the map loses (detail at the zooms anglers use, T202 basemap look).

## Rules
- No shipped change and no tile rebuild until the owner un-defers it. Tiles and bundle share a vintage; promote file by file.

Depends: T686 (survey), closed testing started. Size: M. Owner: yes (the pick). Default: tiles and basemap stay as built.

## Added 2026-11-20 01:56 (owner)

T891 part two folds in here: braids simplified harder at low and middle zoom in the tile build, keeping rule-bearing pieces tappable at high zoom; pictures first (Lillooet at Tipella, lower Fraser, Squamish, Skeena). Owner picked "Fold into T699 later".

## Merged in 2026-12-04 (T1409)

Owner 2026-12-04 (T1409): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T461 — The tidal-water polygon: simpler, quieter (from T461-tidal-polygon-simpler.md)
- Status when merged: PARTIAL 2026-11-06. Built f3038a255 (the quieter look, owner approved: no edge below z12, outline ramp `[[11, 0], [12, 1.0]]`; lighter wash `opacity.tidal` light 0.4 -> 0.32, dark 0.45 -> 0.38; shots of the Fraser estuary and Howe Sound at z9 / z11 / z13 approved; in dark mode at z9 islands are a little fainter; the repeated "Tidal water" labels, one per stream footprint, not changed since the owner kept them).
- Owner: "the tidal polygon might be overwhelming stuff? should it be simplified more?"
- LEFT (Claude), riding a tile rebuild that ships with a release (tiles and bundle share a vintage; never alone on staging): (1) measure vertices / bytes of `tidal_water` (layers.source.json, T166: the DFO tidal-waters polygon plus footprints of stream pieces removed below a tidal boundary) per tile at z9-z14 (10 heaviest tiles) and its share of frame time at z9-z11 over the Fraser estuary and Howe Sound (test bed, the pan proxy); (2) simplify at the tile build: per-zoom tolerance (coarse z9-z10, finer by z13), drop island holes and slivers under an area threshold at low zooms, merge the stream footprints into the polygon; the tap answer must not move; a point inside tidal water stays inside at z >= 12 and the river's tidal boundary edge stays exact at z >= 12 (freshwater rules stop there). Any new look is shown to the owner before/after at z9/z11/z13. Related T166, T420 (frame cost), T457 (lake look). Size M.
