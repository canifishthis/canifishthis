# T1483 — Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up

Status: OPEN — 0.12.1 (to ask)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1483 | Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up | OPEN | — | all (Claude): the map keeps a usable height on a short phone screen |

Source: T1481 UI sweep, 2026-12-09, web app at 320×568 (`T1483-files/web-320-water-map-strip.png`). On a water's page,
Map tab, the map is about 60 px tall: the scale ("30 km"), the credits, a place label and the expand / rail buttons
draw over each other. At 360 and wider the map has room.

## Owner
- [ ] 2026-12-09 — Fix in 0.12.1?

## Work
`app/packages/ui-native/src/water/WaterMapView.tsx` sizes the map `{ flex: 1 }` unless `short`, where it uses
`GROWN_MAP`; at 568 tall the page header and tabs leave the flex map almost nothing. Give the map a minimum height
(and let the page scroll) on short screens; check the phone build at the smallest width too. Pictures before / after
at 320×568 and 390. Size: S.
