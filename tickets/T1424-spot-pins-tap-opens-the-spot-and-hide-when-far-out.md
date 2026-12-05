# T1424 — Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit

Status: OPEN — part 1 (the tap): works on main on all four engine/platform pairs and both maps, no code bug found; regression proof added; part 2 (the zoom) is a proposal still to make

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1424 | Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit | OPEN | part 1: this PR | part 1 done when merged; part 2: the zoom proposal (pictures), then build on both engines |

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
   Search, the Spots list and "Show on map" still take the user to a hidden spot (the map zooms in to it).
- Built through the `ui` agent, both engines (owner rule), with tests on the zoom threshold and the tap target.
  Readable at the largest text (T1418).

## Owner

## Part 1 — the tap (2026-12-05, lane T1424a)
Reproduced first, on today's main, with a real finger tap (`input tap` / Maestro point) on a spot saved at Cultus Lake:
the spot is framed by "Show on map" (main map) and found on Cultus Lake's own Map view (the water page's map); the pin
is located in the screenshot and tapped once. Result: **the spot page opens on the first tap, with the pin on the
water, everywhere tried**:

| platform / engine | main map | water page's map |
|---|---|---|
| Android MapLibre (`n1_pixel_b`) | opens | opens |
| Android Mapbox (`n1_pixel_mapbox`) | opens | opens |
| iPhone Mapbox (`n1_iphone_mapbox`) | opens | opens |
| iPhone MapLibre (simulator) | opens | opens |

The code path is one: `spotUnder` (the 44 px target) then `pressSpot` -> `rail.openPin`, the same `openSpot` route the
Spots list uses; a tap on a spot returns before any water query, so a tap on both opens the spot. So no code bug was
found. If the owner still sees a tap do nothing, the likely cause is a build older than main (0.11) or a group (two
spots at one place: one "2" pin opens the Spots list, by design). Pictures: `tickets/T1424-files/`.

Added, as the regression guard: core test "(T1424) one tap on a spot's pin, or on its parking P, opens that spot" in
`app/packages/core/src/spotPins.test.ts` (pin and P each `open` the spot, a group zooms; mutation-checked), and the
test-bed scenario `spot-tap` (Android `scenarios/spot-tap.mjs`, iPhone `scenarios-ios/spot-tap.mjs`, both maps, saves
a spot and deletes it again).
Not touched: the zoom where pins appear (part 2). "The spot menu" was read as the spot page the Spots list opens.
