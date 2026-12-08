# T1469 — A big lake keeps its name when zoomed in on part of it

Status: OPEN — later (0.12.1)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1469 | A big lake keeps its name when zoomed in on part of it | OPEN | — | all (Claude): name a lake, park or the sea wherever part of it is in view |

Source: owner, 2026-12-08, shown T1394's one-point labels (lake district z12: Helena Lake named once; Lac la Hache
unnamed while its point is off screen): "Shop how it is now but 0.12.1 will find a way to make it work zoomed on too".

## Why
T1394 (batch 4) names each lake, park and tidal area from one point (plus one per z8 tile it fills 10% of). That ends
the repeats, but zoomed in on part of a big lake, or the sea, no name shows when the point is off screen.

## Work
1. Measure ways that keep one name in view and no repeats: more points on big areas by zoom (one per z10/z12 tile the
   area fills), a label line along the lake's middle, or the old outline labels only above z12.
2. Pictures today | each way at the six T1324 spots, z11-z16, web MapLibre and both Mapbox phones; MB each.

## Acceptance
Zoomed in on any part of a big lake or the sea, its name shows once; no repeats at z10-z12; the owner picks from the
pictures. Size: M. Depends: T1394.
