# T1424 — Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit

Status: OPEN — part 2 built and proven on Mapbox Android and iPhone (owner's pick D: pins from zoom 9, a water's own map exempt; web draws no spots); in review; part 1 (the tap): cause unknown, not reproduced: the first tap opens the spot on all four engine/platform pairs and both maps (pin, P, unselected pin, after a zoom); group tap not verified on iPhone; no code change, regression proof added; part 2 (the zoom): proposal made, waiting for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1424 | Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit | OPEN | part 1: #626 (f20379a88) | part 2: the owner picks from the zoom proposal (his step), then build on both engines and the phone pictures |

Source: owner 2026-12-05: "also when a user clicks on spot on map it should open up the spot menu. also make spots
only appear when zoomed in a bit so not visible at fullly zoomed out etc".

## Today
- Spot pins come from `spotMarkers` (`app/packages/core/src/spotPins.ts`, `SPOT_PIN`). A spot's pin is meant to open
  the spot (a11y "Open spot …"), a group zooms in or opens the Spots list, and a parking P opens the spot. The owner's
  ask says a tap does not open the spot's menu, at least on the build he uses (0.11 MapLibre and/or the Mapbox build).
  Reproduce which, on which engine.
- Spot pins show at every zoom. Names show from zoom 12 (`labelZoom`). Fully zoomed out, the pins sit on the whole
  province.

## What done looks like
1. Tap: one tap on a spot's pin (and on its parking P) opens that spot's menu / page, the same one the Spots list
   opens (owner rule: one load path per screen). That holds on Android and iPhone, Mapbox and MapLibre, and on the
   main map and the water page's map. A group keeps its zoom-in / list. A tap that lands on a water and a spot opens
   the spot. If "the spot menu" means something other than today's spot page (e.g. a short sheet with Open, Parking,
   Share), show that as a picture first.
2. Zoom: spot pins hide when zoomed far out and appear from a set zoom. A proposal with pictures before the build
   (owner rule: whole options):
   - the zoom where they appear (e.g. 8 / 9 / 10);
   - whether anything shows further out (nothing, or one count per area);
   - whether the selected or just-saved spot stays visible at any zoom.
   "Show on map" (the Spots list, a spot's page) still takes the user to a hidden spot: the map frames it at zoom 14.
   Search does not look up saved spots (its `spot` is a T927 boundary place), so after a Search the map can land
   further out than the zoom where pins show.
- Built through the `ui` agent, both engines (owner rule), with tests on the zoom threshold and the tap target.
  Readable at the largest text (T1418).

## Owner
- [x] 2026-12-05 — part 2, the zoom where spot pins show, from `T1424-files/zoom-proposal.png` (A from zoom 9, the
  spot chosen last stays; B a number further out; C from zoom 8; D from zoom 9, all hide) → "D: From zoom 9, all
  hide". No new "spot chosen last" rule; a water's own map still shows its spots (shared by every option).

- [x] 2026-12-05 — spots are phone-only on the web: "Make sure web only gets the features it is supposed to get too. Like
  remove corridors from web and spot stuff etc. but testing in maplibre for those first is good before using mapbox
  engine". Built: the web map no longer draws spots at all (`web/useSpots.tsx` deleted; `MapProps.spots` is native-only, listed in
  `map-props-gate.test.ts`; test "the web map ignores spots"), by the file split, no runtime check. Proof order: zoom 9 on the MapLibre phone engine first, then Mapbox; no
  web pictures for this feature.

## Part 1 — the tap (2026-12-05, lane T1424a)
**Cause unknown, not reproduced.** On today's main a real finger tap opens the spot on the first try, in every case
below that could be run. No engine code was changed. If the owner still sees a tap do nothing, the likely causes are a
build older than main (0.11) or a group (two spots near each other draw one "2" pin that opens the Spots list, by
design). A tap on a spot returns before any water query, so a tap on a water and a spot opens the spot. The path is
one: `spotUnder` (44 px target) then `pressSpot` -> `rail.openPin` -> `openSpot`, the route the Spots list uses.

Method: the test-bed scenario `spot-tap` saves spot A at Cultus Lake with a parking picked on the map east of it, finds
the pin or P in a screenshot (`lib/spot-pin.mjs`), taps ONCE, and FAILS unless the spot page opens (no second try, no
offsets). Every cell used the final finder (the Mapbox Android run predates one 2.5 s wait in the group step's typing only); a pre-tap check fails a step if a spot page is already open.
First-tap results, last full runs (logs: ml14, mbx13, iosml18, iosmbx13; a cell is "-" where it could not be run):

| first tap | Android MapLibre | Android Mapbox | iPhone MapLibre | iPhone Mapbox |
|---|---|---|---|---|
| the selected pin, centred (Show on map) | opens | opens | opens | opens |
| the parking P | opens | opens | opens | opens |
| (a) an unselected pin, off-centre, normal zoom | opens | opens | opens | opens |
| (b) tapped 21-49 ms after a pinch zoom-out (18 dp off the pin) | opens, and once settled | opens, and once settled | not driven | not driven |
| (b') tapped at once after a double-tap zoom-in (12 pt off) | - | - | opens | opens |
| the water page's map (Cultus Lake, Map) | opens | opens | opens | opens |
| (c) a group (B 15 m from A): zooms, no spot page | zooms | zooms | not verified | not verified |

(b) is the `spotsAt.current.zoom` risk (`native/usePress.ts` `spotUnder` checks against the zoom the marks were last placed
at): it did not miss on either Android engine. Only a zoom-out can miss; iPhone has no pinch in the test bed, so the
zoom-out case is not proven there, only the zoom-in one. iPhone (c): the second spot could not be saved by the test
bed (Next did not advance on the add page's step 2 with the simulator keyboard up), so the group tap is not verified on
iPhone; its logic is the same core `spotPress` (unit-tested, `zoom`/`list` for a group).
Not run: web (the owner's report is the phone), a real device. Not touched: the zoom where pins appear (part 2). "The
spot menu" was read as the spot page the Spots list opens.

Pictures (`tickets/T1424-files/`): `<platform>-<engine>-main|water|parking|unselected|group-before-tap|after-tap.png`.
Android Mapbox has main, parking, unselected, water and group; iPhone MapLibre and Mapbox have main, water, parking and
unselected. The iPhone main and water pictures are from the first wave, made with the earlier inline finder (the final
`lib/spot-pin.mjs` was checked offline on them); the parking and unselected iPhone pictures use the final finder.
Seen on the way: the Mapbox marks (pin and P) are drawn about half the size of MapLibre's (P about 8 pt, not 14 pt):
`android-mapbox-parking-before-tap.png` against `android-maplibre-parking-before-tap.png`. Not part of this ticket.

Regression guard, in the PR: core test "(T1424) one tap on a spot's pin, or on its parking P, opens that spot" in
`app/packages/core/src/spotPins.test.ts`: the pin and a P 100 px away each `open` the spot, a tap on neither is null, a
group `zoom`s, and a P inside the pin's own 44 px box (a tie between two targets) opens the spot either way and the pin,
first in the list, wins the tie. Mutations that fail it: `d < bestD` -> `d <= bestD` in `spotUnder` (the tie goes to the
P; the tie test fails), a `if (m.parking) continue;` in `spotUnder` (the P is no target; 2 tests fail), `spotPress` not
opening a parking mark (2 fail), the half-box test shrunk to a quarter (3 fail). Test-bed: `spot-tap` for Android
(`scenarios/spot-tap.mjs`) and iPhone (`scenarios-ios/spot-tap.mjs`); each deletes only its own spots by title
("Testbed pin T1424 ...").

## Part 2 — the zoom proposal (2026-12-05, lane T1424b)
Proposal only, nothing built: `T1424-files/zoom-proposal.md` (the question is at its end) and one sheet,
`zoom-proposal.png`: Today, A-D at zoom 4 / 6 / 8 / 9, and what all share (zoom 12; a water's own map), web app (MapLibre).
Recommended A: pins from zoom 9; further out only "the spot you chose last" (a new rule: last opened, shown or saved).
B: zoom 9 and a count box per area further out; C: zoom 8; D: zoom 9, all hide. Every option: a water's own map always
shows that water's spots (770 of 19,793 waters, 3.9%, open their map further out than zoom 9). Phone pictures follow his pick.

## Part 2 — built (2026-12-05, lane T1424c)
Owner's pick D, built: `SPOT_PIN.showZoom = 9` in core; `spotMarkers(all, zoom, selected, ownMap = false)` returns nothing below it unless
`ownMap`; the tap path (`spotUnder`) and the screen-reader buttons (`spotsInView`) read those same marks, so a hidden pin can never be tapped.
`MapSpots.ownMap` is set once, in `WaterModeHost` (the water page's Map); `native/useMapMarks.ts` passes it to `spotMarkers`.
Spots are phone-only: `web/useSpots.tsx` is deleted and the web map reads no `spots` (`map-props-gate.test.ts` lists it native-only; test "the web
map ignores spots"). `useMapInstance` now asks for the one render that attaches the other web hooks (spot marks used to cause it by accident).
Tests: core 8.99 none / 9 drawn, every kind and the selected spot hidden, own-map exempt, tap at a hidden zoom is null; shell test that only the water
page's map gets `ownMap`. Review round: `onMade` is a counter so a REBUILT web map re-attaches the hooks (render test, mutation-proven); native render test that `ownMap`
reaches `spotMarkers` (zoom 5: said with it, not without; mutation-proven). Mutations proven: guard removed (4 fail), `&& !ownMap` dropped (1 fails), `ownMap` not passed by the water page (1 fails).
Proof (Mapbox only; MapLibre phones are being dropped): test-bed `spot-zoom` (Android `scenarios/spot-zoom.mjs`, iPhone `scenarios-ios/spot-zoom.mjs`).
- Android n1_pixel_mapbox: zoom 9 and 9.5: a `spot-mark` node and the pin; zoom 8.5 and 8: none; a tap on the hidden spot's place opens nothing; the water
  page's own map draws it, also Kootenay Lake - Main Body (opens at about zoom 7): `android-mapbox-zoom-z9|z8.5|z8|water-cultus|water-kootenay-far.png`.
- iPhone n1_iphone_mapbox: `ios-mapbox-zoom-z9|z8|water.png` (zoom 9: spot-mark nodes; zoom 8: none; water map draws it). The tap rule (a hidden pin cannot be tapped) is proven by core's `spotUnder` test at a hidden zoom and by the Android
  tap step; the iPhone scenario does not tap.
