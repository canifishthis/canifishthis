# T1587 — Storage cuts with small look changes, each shown first (34d)

Status: DONE — every pick built or kept as picked: a, j kept; b, e #966 (449da8dee); c, f, g #962 (c9ed723e7); d #969 (78c94bae4); h #968 (a9daf607f); i #965 (045ce9f33)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1587 | Storage cuts with small look changes, each shown first (34d) | DONE | merges 449da8dee (#966), c9ed723e7 (#962), 78c94bae4 (#969), a9daf607f (#968), 045ce9f33 (#965) | — |

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work (each an option shot from the real screen; T1443 forest chat consulted before any landuse change)
1. Map fonts only for the 13 Unicode ranges labels use: ~-10 MB more than T1585 (a spot name typed in Chinese,
   Arabic or Hindi would draw blank: show it) (`assets.py:52`).
2. Province map streams and lakes simplified at z12 (tolerance 1.5): -6.6 MB; up to ~4.7 m more at z14-16
   (`tippe.py:186`).
3. Basemap `earth` polygons off, the background takes each theme's earth colour: -8.0 MB (`basemap.py:76`, the app's
   runtime style).
4. Coho loader sheets colour-snapped at the phone's size: -2.6 MB of the app (`app/tools/build-coho.mjs`; T852 asked for
   high resolution).
5. Rule-book photos 1200 px, quality 75: -1.4 MB more than T1585 (`synopsis.py:27-30`).
6. Basemap tile buffer to 8 units (-6.3, overlaps): drops landuse pieces. T1443 chat 2026-12-14 (mine, from its
   message): the owner picked forest option E ("E: edges as today (Recommended)", "Today's green (Recommended)"), cut 8
   in the basemap build (`basemap_grid.WOOD_CUT`), basemap 118.46 -> 89.72 MB. Measure the buffer ON TOP of E, check
   seams at forest edges (`app/tools/basemap-shots.mjs --keep-all`, z12/z14); a seam is a new look: 34d pictures first.
7. Item 3 (earth off): wood draws at `opacity.ground.cover` 0.65 in light and cvd, so the background must equal each
   theme's earth exactly (light, dark, cvd) or every forest shifts colour (T1443 chat). Basemap sizes in T1585/T1586 are
   re-measured on top of E too.

## Picks (owner 2026-12-15, 34d dialog; pictures index: [T1587-files/pictures.md](T1587-files/pictures.md))
Option labels as he picked them, verbatim; MB measured on the whole file (not additive):
- a atlas buffer 40->8 (-6.58): "A: Keep today (Recommended)". b stream_name+mu 2048 grid (-2.80): "A: Cut (Recommended)".
- c basemap roads/boundaries z12 2048 (-5.46, PR #962): "A: Cut (Recommended)".
- d basemap water under the atlas (B -2.04, C -3.80): his words "Drop all maybe?" (mine: measure and show dropping
  ALL basemap river/stream water inside B.C., ocean and outside-B.C. water kept, before building).
- e atlas water z12 tol 1.5 (-4.99): "A: Cut (Recommended)". g basemap buffer 8 on forest E (-3.51): "A: Cut (Recommended)".
- f earth off: "A: Earth off, island names kept (Recommended)" (-7.45; background = each theme's earth exactly).
- j rule-book photos: "C: Keep today". i coho loader: "A: Web palette (Recommended)" (-2.63).
- h glyphs, 10 ranges (-8.7 on the phone): "A: Cut after a phone check (Recommended)" (typed Arabic/Hindi names).

## Built 2026-12-15: b, e (side builds, whole files; base = main after #961, 143,737,657 B; `a` stays buffer 40)
| cut | atlas bytes | saved |
|---|---|---|
| b alone: `stream_name` + `mu` on the 2048 grid (`lake_name` stays on 4096), tolerances halved (8/4/5 -> 4/2/2.5) | 140,773,096 | 2.96 MB |
| e alone: water (stream/lake/wetland) top pass z12 at tolerance 1.5, its own pass (`WATER_SIMPLIFICATION_AT_MAX`) | 139,084,159 | 4.65 MB (the 4.99 shot was every top layer at 1.5) |
| b + e | 136,170,102 | 7.57 MB |

Pixels (24 web views, Mamquam z9-16 light+dark, Lower Mainland / Osoyoos / Howe Sound z7-13; base against base = 1,460 px,
1 symbol flip in `roads_shields`): e alone moves nothing but water at z13-16 (24,151 px, 0 symbol-count changes); b moves
labels (150,279 px; Mamquam z11 `stream_name` labels 13 -> 12; the lake label 2 -> 3 is a collision knock-on: lake_name and lake_label tile bytes are identical to base, the freed stream label spot lets a lake label place). Tile parity (1,507 of 57,247
tiles, same tile set): stream and wetland ids identical; 6 lake ids missing from a sampled tile, all slivers wholly in
the 40-unit buffer (the lake is whole in its neighbour); mu_id sets and every point layer (lake_name, lake_label, park_label, tidal_water_label, coordinates too) identical; `stream_name`
16 base-only / 5 new-only of 6,789 pieces (re-cut lines); no `name` on a stream, lake or wetland tile. The registry is
untouched (no `build_parity.py`). Pictures stay in the scratchpad (t1587a/pics).

## h (map fonts, 10 ranges) checked 2026-12-15: not shippable as picked
The style draws the tile `name` field. A per-feature scan of the basemap tiles finds drawn names in ranges 3 (combining
marks, e.g. "Ging̱olx") and 4 (Cyrillic schwa in "Upper Campus Way - xwiɬ k̓әl tqәltkusms") outside the 10. Keeping 10 + 3 + 4
saves 8.14 MB on the phone (the 10 alone: 8.74 MB). A typed Arabic or Hindi spot name needs ranges 6 or 9, which neither
keeps; T1585 found a missing requested range raises "Failed to load glyph range" and a failure report. Atlas `name` values
not scanned; phone check not run. Needs the owner's word before any variant.

## h owner pick (2026-12-15, verbatim): "A: 12 ranges, typed Arabic/Hindi not drawn (Recommended)"
Built as 13 ranges: the 10, plus 3 and 4 (above) and 37 (the flow arrow ◀, `stream__arrows`, a drawn mark the "12" did not
name; without it the arrows blank). Atlas tiles (57,247, the live release atlas) hold no `name` outside the 13. -8.09 MB on the
phone (11.08 -> 2.98 MB of glyph files). Phone check, n1_pixel_mapbox, real glyph bytes pushed over the kept device's empty
stubs, then only the 13 ranges: Mamquam and Gingolx map pixels equal the all-ranges shots (0 px differ); a control with Regular +
Medium 0-255 removed blanks the labels. Device restored: 768 files, as before. `assets.py` `KEPT_RANGE_INDEXES`.
