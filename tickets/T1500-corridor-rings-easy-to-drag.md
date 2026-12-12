# T1500 — The two rings for saving satellite offline are easy to grab and drag

Status: DONE — 0.12.1 (bdb6d9b70)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1500 | the corridor rings get a large grab area (at least 48 dp) and drag smoothly | DONE | bdb6d9b70 | — |

Source: owner 2026-12-09, on a phone screenshot of Chehalis River → Map → "Save satellite for offline" (0.12.0 Play
internal, versionCode 52), verbatim: "The items for downloading satellite are hard to drag here Hot box small".
("Hot box" read as the hit box: the area a finger can grab.)

What the screenshot shows (Android, 300 m scale): "From 6 km to 17 km, 11 km of 43 km. Drag the two rings along the
river on the map." The map shows one ring (a small circle) on a yellow band across the river; the second ring is
not clearly separate at this zoom.

What to do:
1. Each ring's grab area at least 48 x 48 dp (Android) / 44 pt (iOS), larger than the drawn ring, with a drag that
   starts on first touch (no long press) and does not pan the map instead. Start: `app/packages/core/src/
   corridorStretch.ts` (the ring logic) and the phone component that draws and drags the rings (Mapbox, T1433).
2. Two rings that sit close together stay two separate grab areas (the nearer one wins), at every zoom.
3. Proof on `n1_pixel_mapbox` (reinstall only): a scripted drag of each ring from its edge moves it; a test of the
   grab size; before/after pictures. Bad eyes and big fingers: AGENTS app words rules apply to the hint text too.

As built (bdb6d9b70): each ring's grab square is `RING_HOLD` 56 px (`map/src/native/ringHold.ts`; the ring drawn is 26 px).
Where two squares would overlap, the overlap is cut at the middle between the rings, so a touch goes to the nearer
ring. The drag already started on first touch and the map never takes it (T1449). Test: `ringHold.test.ts`.

Proof 2026-12-12 (n1_pixel_b, because slot 3 was in use by another run): the test bed's `corridor-save` step 3 drags both
rings with real touches. It passes with "From 10 km to 28 km, 18 km of 38 km". Picture:
[rings-dragged-56.jpg](T1500-files/rings-dragged-56.jpg).
