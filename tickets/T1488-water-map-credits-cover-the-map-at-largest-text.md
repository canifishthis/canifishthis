# T1488 — A water's Map tab: the map credits grow with text size and cover the map

Status: OPEN — 0.12.1 (to ask)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1488 | A water's Map tab: the map credits grow with text size and cover the map | OPEN | — | all (Claude): credits small and at the edge at every text size |

Source: T1481 UI sweep, 2026-12-09, Android (n1_pixel_b, 0.12.0 batch 4) at font scale 2.0, display size large
(`T1488-files/android-font2-water-map-credits.jpg`). Coquitlam River, Map tab: "© Mapbox © OpenStreetMap ·
Province of BC" wraps onto three lines across the middle of the small map, over the water's line and the expand
button. At normal size it sits as one line at the bottom.

## Owner
- [ ] 2026-12-09 — Fix in 0.12.1?

## Work
Cap the credits' text size (they need not grow with the reader's text size) or move them under the map, on the
water page's map and the main map; check both phones at the largest size. Size: XS.
