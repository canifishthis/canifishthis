# T1483 — Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up

Status: IN PROGRESS — left (Claude): phone pictures of the Map tab (and the short screen), on rc.3; review and merge are done; merged #726 #798 #800 #803 #816 #852

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1483 | Web: a water's Map tab shrinks to a strip at 320×568, its controls pile up | IN PROGRESS | feat/T1497-map-chrome-picks | Claude: phone pictures of the Map tab (and the short screen), on rc.3; review and merge are done |

**Built (0.12.1 sweep, lane L2):** Built in the same PR with T1488 (owner's design A): the whole-water button is gone; the Map tab's bar no longer repeats the name or the where line; "Flows into X" is the lower step and, like a step into another water, asks "Go to X?" in a sheet first; the part's place ("From A to B") shows under the name in the top bar; the bar keeps one height while stepping (measured 240 px at 360 wide at every part of Pitt River). Not mine: the regs header's Place flips between long and short (regs/RegsHeader.tsx) and the missing pinned chips row on Pitt River (a Rules-page loading race, cause not found).

Source: T1481 UI sweep, 2026-12-09, web app at 320×568 (`T1483-files/web-320-water-map-strip.png`). On a water's page,
Map tab, the map is about 60 px tall: the scale ("30 km"), the credits, a place label and the expand / rail buttons
draw over each other. At 360 and wider the map has room.

## Owner
- [x] 2026-12-09 — Owner, on the sweep's water-map picture: "the expand button is also huge maybe we should only have the largest map size possilbe always and remove that button". The corner button is the whole-water
  button (T1349, owner "A" 2026-11-30), not a map-size toggle; the 0.12.1 fixing chat shows him the choice in
  pictures (web first) before building.
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)
- [x] 2026-12-10 — Whole-water button (Q3, Today / A no button / B in the rail under Layers / C small corner) → "remove it. also the short screen really shows how much relastate is taken up with needless white space here.... we need to make this leaner and more efficent". A: the button goes (replaces T1349 "A"). A leaner Map tab on a short screen: new options in round 2.
- [x] 2026-12-10 — His Map tab design, built (Q22, round 3: A sheet confirm + place under the name / B confirm in the panel / C sheet + "More" holds parts and report) → "A: sheet, place under name (Recommended)". A: panel 236 px, fixed while stepping; "Flows into X" asks "Go to X?" in a sheet; the top bar shows the place.

## Work
`app/packages/ui-native/src/water/WaterMapView.tsx` sizes the map `{ flex: 1 }` unless `short`, where it uses
`GROWN_MAP`; at 568 tall the page header and tabs leave the flex map almost nothing. Give the map a minimum height
(and let the page scroll) on short screens; check the phone build at the smallest width too. Pictures before / after
at 320×568 and 390. Size: S.
- [x] 2026-12-10 — Leaner Map tab (Q9, round 2: A trim the gaps / B trim + links on one row / C fold into a "More about this water" row) → "i have some ideas. the name is at the top so dont need it repeated below. the flows into x should instead be the downstream button except make it have a confiration popup when moving to a different stream like that to avoid the pain point of no confirmation... we need to make sure the size is constant and doesnt move around as you go up or downstream. the top name bar should have the location too (like section x to y or whatevs)". His own layout: no name under the map; "Flows into X" becomes the downstream button, with a confirm step when it leaves for another stream; the bar keeps one size while stepping; the top name bar shows where the part is ("section X to Y"). Round 3 builds it.
