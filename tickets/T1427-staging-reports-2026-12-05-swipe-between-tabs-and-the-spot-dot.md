# T1427 — Staging reports 2026-12-05: swiping does not change tabs; the new spot's dot cannot be tapped on the map

Status: IN PROGRESS — left (Claude): iPhone proof of the tab swipe and the saved-spot dot tap, on rc.3 (Android checked 12-08); merged #611 #612 #614 #712 #719

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1427 | Staging reports 2026-12-05: swipe between tabs does nothing; the new spot's dot cannot be tapped | IN PROGRESS | b012/4-swipe | Claude: iPhone proof of the tab swipe and the saved-spot dot tap, on rc.3 (Android checked 12-08) |

Source: two staging reports, 2026-12-05 (the staging worker; the same tester wrote the TestFlight items in T1426):
1. report 3dfa68a4967fece4 (bug, on water gnis:12595): swiping left or right does not switch between the water's tabs
   (from Rules to Conditions and back).
2. report ca7db5b634cb4124 (feature): after saving a spot, going back to the map, the spot's dot cannot be tapped.
3. report 84eb26b5df349e8a (filed as a rule report, 2026-12-05 08:32, on water gnis:24496): "Trying to pan map here
   causes entire screen to scroll". Found unticketed 2026-12-08 by `pipeline reports`; feedback-log F89. Owner
   2026-12-08: "this was alreayd fixed? it was the pan on small map caused scrolling issue": it is T1419 (the Info tab's
   small map; slow drags fixed in #625, a fast Android flick still open there). Nothing to do here.

## Work
Reproduce both on an iPhone and on Android. For 1, check whether a swipe between tabs ever existed (then it is a bug) or
whether it is an ask for a new gesture (then ask the owner with a picture). For 2, the map's spot layer must take a tap on
both engines (the saved-spot marks are T1317's).

## Acceptance
Each fixed or answered on its row in `docs/play-production-access/feedback-log.md`; proof on both engines. Size: S-M.
Owner: only if 1 is a new gesture.

## Owner
- [x] 2026-12-05 — which of these items to act on, and when: "not all that feedback will be used but a lot is
  important. feedback goes through me before anything." Show each item with its screenshot, one row at a time.
  → 2026-12-08 (dialog): item 1 → "Add the swipe in 0.12.0" (a left/right swipe switches a water's tabs on the phones,
  whether or not one existed before; it must not fight the map's pan or the edge-back gesture). Item 2 → "Fix in 0.12.0
  (Recommended)" (a tap on a saved spot's dot opens its page, on both phones).

## Built (b012/4-swipe, 2026-12-08; no device run — the parent lane proves on the phones)
1. **The tab swipe already existed** (G1, 2026-10-21: `ViewSwipe.tsx`, `@app/ui` `useViewSwipe`, `@app/core` `gestures.ts`):
   Rules · Conditions · Facts · Map, on the frame's header on every view and on the Rules, Conditions and Facts bodies; it
   sets the same route action as a tab press (`{type: "view"}`). It was never proven on a device (T240 carries the walk).
   Not reproduced here (no device). The likely cause, from the code: on a phone EVERY detector activated BY HAND (T300), a JS
   round trip after the finger passed 15 px, while the page's vertical ScrollView (Android: past its 8 dp slop) can take the
   drag first. Changed:
   - A detector with no shielded thing under it (the Rules body, the headers) now activates natively on the recogniser's own
     offsets; one with a shield under it (Conditions' maps and chart, Facts' depth map) still activates by hand (T300).
     `ViewSwipe` counts its mounted shields (`useSwipeShield` registers); `swipeActivation.native.ts` decides; web unchanged.
   - The forecast-days row under the Conditions panel's horizon strip (`HorizonPicker`, a horizontal ScrollView) wears a
     shield: a drag on it is the row's scroll, never a tab change.
   - Thresholds (unchanged, `@app/core` `SWIPE` / `EDGE_BACK` and ViewSwipe's offsets): no start within 24 px of either screen
     edge; active past 15 px sideways; failed past 12 px up or down first; on release a step needs |dx| ≥ 2 × |dy| and
     60 px, or a flick ≥ 500 px/s that moved ≥ 20 px the same way. No swipe on the Map view's canvas (header only).
   - Tests: `ui-native/src/T1427.swipe.test.tsx` (activation follows the shields; the days row keeps its drag). Each
     mutation-checked (count off, phone half always by hand, shield removed: each fails one test).
2. **The spot dot's tap** (`map/src/native/usePress.ts`): a tap now asks the map for the spot dot DRAWN under the finger
   (the spot face and count layers, a 44 px box; `spotDrawnUnder` in `map/src/spots.ts`) before the old measure
   (`spotUnder`), which measures at the zoom the camera last SETTLED at (Mapbox `onMapIdle`); a camera not at rest since a
   zoom left that zoom stale and the dot untappable — the likely cause, not reproduced. Then `pressSpot` → `rail.openPin`
   → the spot's page, as before; back returns to the map (unchanged). Web: no spots (T1424), unchanged. Test:
   `map/src/native/usePress.spot.render.test.tsx` (mutation-checked: without the drawn-dot query the first test fails).

**Check on the phones** (Android `n1_pixel_mapbox` and iPhone `n1_iphone_mapbox`):
- Water gnis:12595: on Rules, swipe left mid-screen → Conditions; swipe right → Rules; Conditions → Facts → Map and back.
  A slightly diagonal swipe still steps; a vertical scroll with a little sideways drift scrolls and does not step.
- A swipe from the left edge on iOS goes back (EdgeBack), never a tab step; on Android the system back gesture from either edge.
- On Conditions: a pan on the route map / gauge map and a drag on the chart stay theirs; open the forecast days ("Choose a
  forecast day") and scroll the row sideways: it scrolls, the tab stays. On Facts (a lake): the depth map pans.
- The Map view: panning the map never changes tab; a swipe on its header does.
- Save a spot, go back to the map, zoom out a little (without waiting) and tap the dot: the spot's page opens; back returns
  to the map where it was. Repeat on the Conditions map and on a water's own Map view.
- TalkBack / VoiceOver: the tabs are still reached and pressed as before (the swipe is extra).
