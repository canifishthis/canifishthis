# T1594 — A saved satellite area draws its pictures with the phone offline

Status: OPEN — found 2026-12-15 by the T1581 lane on the test bed; needs a device repro before any fix

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1594 | Saved satellite area shows no pictures in airplane mode | OPEN | — | repro on Android + iOS, find the cause, fix, prove offline |

Source: T1581 (PR #947), its `storage` scenario on n1_pixel_b (APK f95a07a6f, 2026-12-15). Lane's words (mine marked):
"On the Corridors ground offline, the saved Mamquam shows only the water fill inside its outline, with no photo. Run 7
failed on this check. No Remove or free had run in that session yet, so T1581 did not cause it."

The owner's standing rule is that the app stays fully offline (memory app-port-direction). Saving an area is for exactly
this case, so this is a broken promise to the angler, not a look.

## Work
1. Repro on Android (n1_pixel_b, lock 4, `TESTBED_MAPBOX_AVD=n1_pixel_b`) and iOS (n1_iphone_mapbox): save an area,
   airplane mode, cold start, open the area on the satellite ground. The test bed has the steps: the `storage`
   scenario's draw check (`STORAGE_DRAW=1`, the default; the T1581 runs passed with `STORAGE_DRAW=0`).
2. Find the cause. Candidates (my notes, unproven): the style asks a tileset or zoom the saved pack does not hold; the
   TileStore is not attached to the map's source offline; the pack's style pack (sprites, glyphs) is missing.
3. Fix, then prove: the saved area draws its pictures in airplane mode after a cold start, on both phones.
   No proof pictures in git; cite the run in words.
