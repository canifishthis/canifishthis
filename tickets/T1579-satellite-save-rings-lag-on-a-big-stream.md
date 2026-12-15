# T1579 — On a big stream, dragging the satellite-save rings lags

Status: DONE — 34867ba10; for rc.5

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1579 | Satellite-save rings lag on a big stream | DONE | 34867ba10 | — (owner tries Bridge Creek on rc.5) |

Source: owner 2026-12-14, phone screenshots (rc.3 build, 8:31–8:34) of Bridge Creek, Map tab, "Save satellite for
offline", 137 km water: "On a bigger stream like this photo sliding the slider to select section is very laggy or
something making it not really move that easily? Maybe needs to be denounced or something for the example images?"
("denounced" reads as "debounced".)

## Work
Reproduce on Bridge Creek. The ring should follow the finger smoothly; the Standard / Close-up preview pictures and the
size numbers should update only after the drag settles (debounce), not on every move. Check corridorSave
(app/packages/core/src/corridorSave.ts) for work done per move. Rings from T1500, frame from T1531. Phone (Mapbox).

## Cause (measured, n1_pixel_mapbox, test bed `corridor-drag`: Bridge Creek, 137 km, three real 2.5 s drags)
Two things. (1) A dragged ring moved at most three steps per update (`snapWithin`: 3 km on a 137 km creek, a few pixels at
the whole creek's zoom), and the updates come one at a time, so the ring crawled behind the finger: a drag of the end ring
most of the way to the start ring moved it 137 km → 135 km. (2) Each pause while a ring was held worked out the stretch's
outline and moved the two live pictures on the JS thread: the JS thread stalled up to 1.2 s during a drag.

## Fix (34867ba10)
The snap window also reaches twice the finger's straight distance from the ring (`SNAP_REACH`), never under three steps,
so a finger is followed in one update; the far side of a tight bend (much further along the river than across) stays out.
The size and the pictures wait until the finger lifts (`MapStretch.hold`); until then the last ones stay on screen.

## Numbers (same emulator, same three drags; before = main 7e53b4050, after = this branch)
| | before | after |
|---|---|---|
| end ring after drag 1 | 137 → 135 km | 137 → 113 km |
| JS thread's worst stall during a drag | 1273, 1210, 0 ms | 20, 21 ms (drag 3: 842 ms, after the lift: the outline) |
| JS ticks > 100 ms late during a drag | 2, 1, 0 | 0, 0, 1 |
The ring ends on the creek at the point nearest the finger (the swipe runs straight, not along the creek). Pictures in
the test bed's run only (no proof pictures in git). Not run: iPhone.
