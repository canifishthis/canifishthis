# T1302 — Layers sheet holds only what every map tab shares; Stocked moves to Info
Status: DONE — b51398f25 (#577).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1302 | Layers sheet holds only what every map tab shares; Stocked moves to Info | DONE | b51398f25 (#577) | — |

Owner 2026-11-29 (for a future release): "for the main map the later menu should have stocked layer removed and that
will become part of the info tab instead. The layer menu will then become only stuff shared between all the map
tabs. Like spots, obstacles, etc etc. satellite or corridor etc."
## Work
- The Stocked layer comes off the Layers sheet and the Rules map; stocking is shown on the Info tab (map and card).
- The Layers sheet keeps only what is the same on every map tab: spots, obstacles and the like, satellite, corridor.
  List every row of the sheet today and say for each: shared (stays) or one tab's own (moves to that tab); send the
  list to the owner before building.
- An old saved choice of Stocked is read as the default on restore, explicitly, pinned by a test (as T1288 did for
  Depth).
## Acceptance
The sheet shows the same rows on Rules, Conditions and Info; no row changes one tab only. Stocking is reachable on
Info. No saved choice breaks a restore.
Depends: T1297; goes with T1298 (stocking records on Info). Size: M. Owner: confirms the row list. Default: n/a.

## Owner
- [x] 2026-12-04 — The row list (T1401, picture): "A: only what every tab shares (Recommended)": every tab, Facts too: Map /
  Satellite / Corridors, Spots, Private land, Fish obstacles; colour choices and key rows leave the sheet; Conditions keeps
  "This tab": Gauges, Flow arrows; Stocked moves to Facts.
