# T1419 — On the water page's Info tab, dragging the small map scrolls the page instead of panning the map

Status: OPEN — filed 2026-12-04 from the owner's own test (Mapbox build); for 0.12.0 (T1411); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1419 | On the water page's Info tab, dragging the small map scrolls the page instead of panning the map | OPEN | — | reproduce, fix on both engines, prove on Android + iOS |

Source: owner 2026-12-04: "also on info tab card on 0.11 bapbox version i cant pan the map around because it scrolls
the page".

## What happens
- Water page → Info → the river's small map (the "How far fish can swim up" card). A one-finger drag on the map moves
  the page's scroll view, so the map cannot be panned.
- Seen on the Mapbox build (T1411 step 1). Not yet known whether the MapLibre build (0.11 on the phones, web) does the
  same. Check both. The Conditions small maps may have it too.

## Lead (unproven)
- The page's vertical ScrollView takes the drag before the native map sees it. `useSwipeShield`
  (`app/packages/ui-native/src/ViewSwipe.tsx:118`) already holds the tab swipe while a finger is on a map. Nothing seems
  to hold the page's vertical scroll.
- Ways to fix it (pick with proof, not by guess):
  - turn off the page's scroll while a finger is on the map (onTouchStart / onTouchEnd);
  - let the map claim the touch on Android (nested scroll);
  - make the card's map pan by one finger and the page scroll outside it, the way other map apps do.

## What done looks like
- One finger on the small map pans it, and pinch zooms it. One finger anywhere else on the page scrolls the page.
  This holds on Android and iOS, with Mapbox and MapLibre (owner rule: UI changes reach both engines).
- The page can still be scrolled past the map with the map on screen (the map is not the full width of a page-tall
  area).
- A test that pins the scroll lock, and a short screen recording or before/after pictures on each phone.
- Mapbox proof only on the rules in T1411 (`n1_pixel_mapbox`, `install -r`, no new monthly users).

## Owner
