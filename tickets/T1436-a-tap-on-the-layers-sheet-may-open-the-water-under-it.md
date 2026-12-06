# T1436 — A tap on the layers sheet may open the water under it (Android, Mapbox)

Status: OPEN — left (Claude): reproduce on n1_pixel_mapbox, then fix

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1436 | A tap on the layers sheet may open the water under it (Android, Mapbox) | OPEN | — | reproduce on the Pixel, then fix |

Source: Claude, 2026-12-06, from the T1434 device runs (#650). In the Android `offline` walk a water page was open
right after the Satellite step, and the next More tap landed on it. #650's review read it as the layers sheet's Done or
Satellite tap falling through the closing sheet to the map underneath. Not confirmed: the walk now fails with a
finding when a water page is open where it opened none (`closeWaters` count, `scenarios/offline.mjs`), and it did not
fire on the run after. A user would see a water open that they never tapped.

## Plan
1. Reproduce by hand and with the walk on n1_pixel_mapbox (reinstall only): open Layers, tap Satellite, tap Done,
   over a river; then the same on n1_iphone_mapbox.
2. If it falls through, the map ignores taps for the sheet's closing animation (one place, both engines' sheet).
3. A test that a tap ending on the sheet does not reach the map's press handler.

Size: S. Depends: none.
