# T1363 — Info's "modelled fish up the river" highlights both, but not the canal properly (Vedder River)

Status: IN PROGRESS — owner report 2026-12-02 (staging, 0.11.0 build 47); the cause is the app (no data change, no release needed); left (Claude): second review, merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1363 | Info's modelled fish-up-the-river highlight does not cover the canal (Vedder) | IN PROGRESS | — | review + merge; phone proof; a "lower" limit above a river's own polygon still leaves it unlit (below) |

Source: staging report e2a54f2f15563318 (2026-12-02 16:19 UTC, Vedder River `gnis:3062`, zoom 10.8 at 49.106, -122.033, Android 37):
"Modelled fish up the river in info has highlight for both but doesn't properly highlight the canal". Read: on the Info tab, the "modelled fish up the
river" card draws a highlight for both the river and its canal, but the canal's line is not drawn along its whole length (or not at all in places).

## Work
1. Reproduce on staging data at the report's view; compare the highlighted geometry with the canal's lines in the atlas (the Vedder Canal is the
   river's lower, channelled part; the Sumas side may be another water). Say which lines are drawn and which are missing.
2. Find the cause: the modelled reach's own parts (data: the reach step skipped the canal's lines or a braid/slough the finder knows), or the card's
   highlight layer (app: a filter on the part index, a line style for canals). Fix at the cause; a data fix is a pipeline change, so name the
   release it needs.
## Acceptance
The Vedder's modelled fish-up card draws the river and the whole canal in the highlight; the same check on one other river with a canal.

## Found (2026-12-07, live release r-cb33c6f1a341)
- Reproduced on the web: the reach line covered the Vedder above the canal, its 79 m foot and its 276 m side line; the
  canal itself (4.7 km, straight) was not lit.
- The Vedder Canal is FWA manmade waterbody 329707189 (type X) on the river's own blue line 356363467, measures 79-4,738 m.
  The registry folds it into the river (AGENTS 55): section `lake:329707189`, 4,785 m. The release's `lines` file holds
  only line sections, so the app's stem reader (`@app/ui` `stemSections`) dropped it: never on the stem, never in `off`,
  never lit, never read from the tiles. The tiles DO carry its route: the tile export writes a stream's own polygon's
  route to the `stream` layer under the polygon's section id (`pipeline/deliver/tiles/export.py`).
- Cause: the app. Fix: `stemSections` keeps the line-less sections (`polys`); core `mainStem(sections, polys)` carries
  them as `Stem.polys`; `reachDraw` lights them only when EVERY answer is "whole" (dark), and the card draws their route
  line, the same line style. No new look. (Review of #686: with mixed answers, e.g. salmon to 6 km and steelhead whole,
  the first cut lit the canal "steelhead only" although salmon reach it too. The app has no measure for a polygon and a
  stem gap may be a lake, so it cannot place one honestly: any answer but all-whole leaves it unlit, never a wrong shade.)
- Second river: Sumas Lake Canal (`gnis:6015`, its own polygon 329707192): before, only the part below dam 2 was lit;
  after, the whole canal, both dam numbers on it.
- Left (not this fix): with a "lower" limit (or mixed answers), a river's own polygon has no measure in the release, so it
  stays unlit even when the limit is above it (on r-cb33c6f1a341, 122 of 474 "lower" rivers checked have a gap in their main stem below
  the limit; some gaps are lakes, which are right to stay unlit). Placing a polygon needs its span on the blue line in
  the release (a pipeline change and a data release) or a geometry rule; the owner's call whether to file it.
