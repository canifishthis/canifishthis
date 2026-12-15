# T1592 — The Vedder's save window: its outline cannot be joined, so Download stays grey

Status: OPEN — found 2026-12-14 by the store-shots chat (T1567) at the rc.3 chat's ask; it belongs to the rc.3 picks

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1592 | The Vedder's save window: its outline cannot be joined, so Download stays grey | OPEN | | make `corridorShape` survive this input; a unit test on the Vedder's lines |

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
