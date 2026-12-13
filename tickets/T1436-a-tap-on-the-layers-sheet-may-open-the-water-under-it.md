# T1436 — A tap on the layers sheet may open the water under it (Android, Mapbox)

Status: DONE — 25a794f9b cc922b99b — the layers-tap fix and the `layers-tap` device walk merged (#654 #668); the cause was the test bed's `toMap`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1436 | A tap on the layers sheet may open the water under it (Android, Mapbox) | DONE | 25a794f9b cc922b99b | — |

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

## Findings (Claude, 2026-12-06)

**It does not reproduce, and the layers sheet was not the cause.** No app code changed.

- New walk `layers-tap` (Android `scenarios/layers-tap.mjs`, iOS `scenarios-ios/layers-tap.mjs`; not in `all`). It
  pans the Vedder River under the sheet's Done, then under its Satellite tile. Each way runs 10 tries: open Layers,
  tap a ground tile, tap Done. On Android, half the tries tap Satellite and Done in one shell line. The test-bed
  build logs `[tap]` for every press that reaches the map's water hit test (`usePress.ts`) and `[open]` for every
  water opened. A line logged late counts against the try before it. A control tap at the same point with the sheet
  closed must hit the river, or the tries prove nothing. Run on Wi-Fi, installed over (no fresh install).
- n1_pixel_mapbox: 20/20 sheet taps logged no `[tap]` and no `[open]`, and opened no page. Both controls hit the river
  (`stream 313207`). Runs `out/runs/2026-12-07T03-57-46` and, with the final walk, `out/runs/2026-12-07T05-44-57`.
- n1_iphone_mapbox: the same, 20/20, both controls hit the river. Runs `out/runs/ios-2026-12-07T04-01-57` and, with
  the final walk, `out/runs/ios-2026-12-07T05-03-40`.
- Why a tap does not fall through, reasoned and not traced: on a phone the sheet is a `Modal`, a native window of its
  own. Done fires on the lift, when that touch has ended in the sheet's window. Its root then takes no touches while it
  slides out (`Sheet.tsx` `pointerEvents`), but the Modal's window is still up until the slide ends. On the web, RNW
  calls `onPress` from the DOM `click`, the last event of a tap. The web was not run.
- **The real cause, from T1434's own Maestro logs** (`wt-T1434/.../runs/2026-12-06T12-29-35/maestro/offline`): the
  step before had left search's list of waters near Cultus Lake over the tab bar. The covered tab bar stays in the
  accessibility tree, so `toMap` took the map to be up. Maestro's RULES, CONDITIONS and SPOTS taps (y 2287 px) landed
  on the list's bottom row, Liumchen Creek, and picked it. The next MORE tap (988, 2287) hit that row's open button
  and opened Liumchen Creek. The Done tap (984, 1095) was on the sheet and did nothing to the map.

## Done
- `scenarios/common.mjs` `toMap`: backs out of search's list (`search-list`) before it trusts the tab bar's words.
- `scenarios/offline.mjs`: the stray-water finding no longer blames the layers sheet.
- No unit guard test. jsdom has no native windows, so a render test of "a tap on the sheet never reaches the map"
  could only check its own mocks. The device walk `layers-tap` is the guard.
- Android `offline` after the fix: 15/15 and no finding, in `out/runs/2026-12-07T05-14-01` and with the final `toMap`
  in `out/runs/2026-12-07T05-44-57`. Step 11 now ends on the map; in T1434's runs it ended on the list.
- Seen, not fixed (no ticket filed yet): under search's list, the covered tab bar stays in the accessibility tree.
  iOS `toMap` (`run-ios.mjs`) checks tabs the same way and taps the Map tab by point: it may have the same fault.
