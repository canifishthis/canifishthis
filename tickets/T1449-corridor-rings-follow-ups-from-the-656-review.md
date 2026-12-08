# T1449 — Corridor rings: two follow-ups from the #656 review

Status: DONE `7c5298be8` in PR #675 (2026-12-07), review fixes in; left (Claude): before_pr

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1449 | Corridor rings: two follow-ups from the #656 review | DONE | `7c5298be8` | merge #675 |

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

## Built (2026-12-07, PR #675)
- Fix 1: no new touch on the squares while the camera moves (`useCameraEvents.ts` keeps `camMoving` between the map's
  will-change and did-change; `StretchRings.tsx` stops handing the squares their touch then and asks the map for the rings'
  places again at rest). A square never parts from the ring drawn: during a pan, fling or zoom a finger goes to the map; at
  rest it takes the ring where it is drawn. A ring already held keeps its touch to its release (a second finger's pinch or a
  fit never kills a drag), and the screen reader's steps stay on through a move (review of #675). Same code on both phones. The look is unchanged.
- Fix 2: `map/src/native/StretchRings.render.test.tsx` drags a ring through the real responder, a fake map and the caller's
  own `snapKm` + `moveRing`: whole km, the lower ring never past the upper (and the reverse), a drag only within three
  steps of the ring's km, the latest finger place; and the squares leave on a camera move and return at the new places.
  Each guard was broken in turn (moving ignored, finger travel ignored, no re-place at rest, no `near`, no clamp, no snap)
  and the test failed; restored, 5 of 5 pass.
- Phone proof (test bed scenarios `corridor-rings-pan` and `corridor-rings-pan-ios`, build 7c5298be8, installed over): the
  window open, the map panned from between the rings, each ring's target moved with the ring (Android 114 px of 114; iPhone
  25 pt of a 36 pt swipe, the touch slop), then a ring dragged from where it is now drawn: "From 10 km to 38 km", both
  devices PASS. Pictures: `T1449-files/android-dragged.jpg`, `T1449-files/ios-dragged.jpg`.
- Both scenarios re-run after the review fixes (66f9fd1de, the squares' touch code changed): PASS on both devices.
- Not proved on a device: a pan in motion (a fling) with a finger put on a ring at once (unit-tested only).
- The drag test runs core's `dragRing`, the one function `useCorridorSave`'s drag calls.
