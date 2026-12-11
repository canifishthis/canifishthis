# T1483 — Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up

Status: OPEN — 0.12.1 (owner 2026-12-09)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1483 | Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up | OPEN | — | all (Claude): the map keeps a usable height on a short phone screen |

Source: T1481 UI sweep, 2026-12-09, web app at 320×568 (`T1483-files/web-320-water-map-strip.png`). On a water's page,
Map tab, the map is about 60 px tall: the scale ("30 km"), the credits, a place label and the expand / rail buttons
draw over each other. At 360 and wider the map has room.

## Owner
- [x] 2026-12-09 — Owner, on the sweep's water-map picture: "the expand button is also huge maybe we should only have the largest map size possilbe always and remove that button". The corner button is the whole-water
  button (T1349, owner "A" 2026-11-30), not a map-size toggle; the 0.12.1 fixing chat shows him the choice in
  pictures (web first) before building.
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)
- [x] 2026-12-10 — Whole-water button (Q3, Today / A no button / B in the rail under Layers / C small corner) → "remove it. also the short screen really shows how much relastate is taken up with needless white space here.... we need to make this leaner and more efficent". A: the button goes (replaces T1349 "A"). A leaner Map tab on a short screen: new options in round 2.

## Work
`app/packages/ui-native/src/water/WaterMapView.tsx` sizes the map `{ flex: 1 }` unless `short`, where it uses
`GROWN_MAP`; at 568 tall the page header and tabs leave the flex map almost nothing. Give the map a minimum height
(and let the page scroll) on short screens; check the phone build at the smallest width too. Pictures before / after
at 320×568 and 390. Size: S.
