# T1592 — The Vedder's save window: its outline cannot be joined, so Download stays grey

Status: DONE — fix 5d7c2d993 in v0.12.0-rc.5 (pick 72d29ac91, #953); the Vedder and Burbridge Creek join; the 46 streams still not joined are T1593

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1592 | The Vedder's save window: its outline cannot be joined, so Download stays grey | DONE | 5d7c2d993, 72d29ac91 | — (the rest is T1593) |

Source: the 0.12.0-rc.3 release chat asked (2026-12-14): "If the Vedder throws, please file a ticket; it belongs to
the rc.3 picks, so send me the number." It throws.

## What happens
On the Vedder River's Map tab, "Save satellite for offline" opens the window. The river's lines are read ("Whole river:
0 km to 13 km", "13 km of 13 km"), but the size line never comes and Download stays grey: `corridorPiece` throws,
`reportFailure` logs it, the piece is null.

    [failure] Error: corridor: the outline of 15 line(s) could not be joined: Unable to find segment #889
    [-3599.2595068812807, 2099.6688132861373] -> [-2503.2326150760123, 329.2468101097837] in SweepLine tree.
      at corridorShape … at corridorPiece …

"Unable to find segment … in SweepLine tree" is `polygon-clipping`'s known failure on near-degenerate input (many
overlapping capsules, `unionAll` in `app/packages/core/src/corridors.ts` `corridorShape`).

## How it was seen
Build 052509e51 (release/0.12.0, Mapbox testbed APK), n1_pixel_b, data r-cfb8e97ccdb7, whole river (no rings moved):

    CORRIDOR_Q="Vedder" CORRIDOR_ROW=".*Vedder River.*" node app/tools/testbed/run.mjs corridor-window

(the `corridor-window` scenario, added by T1567: opens the window, waits 60 s for the size line, prints the words and
the JS log). No line in 60 s. The Skeena gets its line on the same build (rc.3 chat's run).

## What to do
- Get the Vedder's 15 lines as a fixture (the test bed's `[corridor]` log or the atlas tiles) and make a failing unit
  test on `corridorShape`.
- Make the join survive it: e.g. round the capsule points to a grid before `unionAll`, union in smaller batches, or on a
  throw retry with a tiny `half`/simplify change. The window must never stay grey without saying why.
- Check other rivers the same way (`corridor-window` with another CORRIDOR_Q) once it is fixed.

## Fix (5d7c2d993)
Every projected vertex and capsule vertex is rounded to a 1 cm grid (`GRID_M` in `core/src/corridors.ts`), so a vertex
two channels share is the same number and polygon-clipping no longer meets two edges that almost touch. A join failure
still throws by name (W46). Unit test on the Vedder's 15 lines (frozen fixture): fails before, passes after. Grids
0.001-5 m all join the Vedder.

## Sweep (2026-12-15)
Every stream water, new code: 11,660 of 12,147 join, 46 still throw, 441 fail at the line read: T1593. The old code
never finished Burbridge Creek (over 2 h); the fix joins it in about 3 s.
