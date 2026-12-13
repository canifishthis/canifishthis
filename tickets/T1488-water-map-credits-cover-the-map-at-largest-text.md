# T1488 — A water's Map tab: the map credits grow with text size and cover the map

Status: IN PROGRESS — left (Claude): phone pictures of the map credits at the largest text size, on rc.3; review and merge are done; merged #726 #816

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1488 | A water's Map tab: the map credits grow with text size and cover the map | IN PROGRESS | feat/T1497-map-chrome-picks | Claude: phone pictures of the map credits at the largest text size, on rc.3; review and merge are done |

**Built (0.12.1 sweep, lane L2):** Built in the same PR (see T1483): the whole-water button is gone, and the credits are one row under the key and switch at the map's foot, so they no longer wrap over the small map at a large text size.

Source: T1481 UI sweep, 2026-12-09, Android (n1_pixel_b, 0.12.0 batch 4) at font scale 2.0, display size large
(`T1488-files/android-font2-water-map-credits.jpg`). Coquitlam River, Map tab: "© Mapbox © OpenStreetMap ·
Province of BC" wraps onto three lines across the middle of the small map, over the water's line and the expand
button. At normal size it sits as one line at the bottom.

## Owner
- [x] 2026-12-09 — Owner, on the sweep's water-map picture: "the expand button is also huge maybe we should only have the largest map size possilbe always and remove that button". The corner button is the whole-water
  button (T1349, owner "A" 2026-11-30), not a map-size toggle; the 0.12.1 fixing chat shows him the choice in
  pictures (web first) before building.
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)
- [x] 2026-12-10 — Credits (Q1, pictures of Today / A always shown / B folds to (i) / C solid strip, web 390 and 320x568, branch `proposal/0121-p2`) → "do A but make sure the i looks better then option you sent". A = the credits row under the key and the switch, always shown. Open: which "i" he means (A has none); asked back in round 2.
- [x] 2026-12-10 — Whole-water button (Q3, Today / A no button / B in the rail under Layers / C small corner) → "remove it. also the short screen really shows how much relastate is taken up with needless white space here.... we need to make this leaner and more efficent". A: the button goes (replaces T1349 "A"). A leaner Map tab on a short screen: new options in round 2.

## Work
Cap the credits' text size (they need not grow with the reader's text size) or move them under the map, on the
water page's map and the main map; check both phones at the largest size. Size: XS.
