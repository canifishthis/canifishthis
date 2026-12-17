# T1457 — Info's fish-up-the-river line lights a river's own polygon (a canal, a wide reach) below a "lower" limit

Status: OPEN — waits for the next data build after 0.12.0 (2026-12-08, batch 6): a new release column for each river polygon's span plus the app's placement on web and both phones (size M) would grow batch 6's PR past one review, and it must not delay the rc.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1457 | Reach line lights a river's own polygon below a "lower" limit | OPEN (next data build after 0.12.0) | — | all of it: a polygon's span on the blue line in the release, then the app places it |

Release: future
Affects: data, both apps

Source: owner, 2026-12-07 ("File a ticket" to the gap left by T1363, asked in the T1411 chat). T1363 (#686) lights a
river's own polygon (the Vedder Canal, FWA manmade waterbody 329707189) only when EVERY answer is "whole": the release
has no measure for a polygon, so the app cannot place it, and a gap in the main stem may be a lake.

## What is known
- On release r-cb33c6f1a341, 122 of 474 "lower" rivers checked have a gap in their main stem below the limit; some
  gaps are lakes (right to stay unlit), some are the river's own polygons (wrongly unlit).
- The registry folds a river's own polygon into the river (AGENTS 55) as a `lake:<id>` section with no line; the
  release's `lines` file holds only line sections; the tiles carry its route under the polygon's section id
  (`pipeline/deliver/tiles/export.py`).
- FWA gives the polygon's span on the blue line (e.g. Vedder Canal 79-4,738 m on blue line 356363467).

## Work
1. Pipeline: write each river's own polygon's span on its blue line (from, to, blue line) into the release's reach
   data, beside the line sections. A data change: it rides the next data build (the T1191 naming build if it is
   ready, else its own), never a hand edit.
2. App: `mainStem` places a polygon with a span on the stem like a line section, so `reachDraw` shades it by its
   measure (dark / light / split); a polygon with no span keeps T1363's rule (lit only when all answers are whole).
3. Count again: how many of the 122 gaps close, how many are lakes.

## Acceptance
A "lower" answer whose limit lies above a river's own polygon lights the polygon in the shade of the fish that reach
it (Vedder: salmon to 6 km, steelhead whole lights the canal dark); lakes stay unlit; web and both phones.

Severity: low (an unlit part, never a wrong shade). Depends: T1363 (#686); a data build. Size: M. Owner: no.
