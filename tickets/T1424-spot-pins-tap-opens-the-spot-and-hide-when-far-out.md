# T1424 — Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit

Status: OPEN — filed 2026-12-05; for 0.12.0 (T1411); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1424 | Spots on the map: a tap opens the spot's menu, and the pins show only once zoomed in a bit | OPEN | — | reproduce the tap, a zoom proposal with pictures, build on both engines |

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
