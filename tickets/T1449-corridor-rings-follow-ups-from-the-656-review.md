# T1449 — Corridor rings: two follow-ups from the #656 review

Status: OPEN — filed 2026-12-06 for 0.12.0 (T1411); left (Claude): fix 1, add the test in 2, phone proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1449 | Corridor rings: two follow-ups from the #656 review | OPEN | — | ring targets follow a pan; a StretchRings drag test |

Source: the independent review of #656 (T1411 corridor picker A, the rings), 2026-12-06. Items 6 and 9 of that review
were kept out of #656 on purpose; this ticket holds them.

## What to do
1. Ring targets go stale while the map pans or zooms. The rings' press targets are placed from the map's screen
   points once; when the reader pans or zooms with the picker open, the drawn rings and the place to grab them can
   part. Re-place the targets on every camera change (or block the pan while a ring is held), on both phones
   (`map/src/native/StretchRings.tsx`).
2. `StretchRings` has no test. Add one that drags a ring and checks the km it reports (snap to whole km, the lower ring
   never past the upper, a drag only snaps within three steps of the ring's km).

## Done looks like
- Both items in, with tests; a pan then a drag on n1_pixel_mapbox and n1_iphone_mapbox grabs the ring where it is drawn
  (install over only).
- The look does not change.
