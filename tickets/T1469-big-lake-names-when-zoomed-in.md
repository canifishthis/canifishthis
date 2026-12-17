# T1469 — A big lake keeps its name when zoomed in on part of it

Status: IN PROGRESS — left (Mac): rebuild tiles with the z12 name points, shoot the six T1324 spots z11-z16 (web + both phones), owner picks

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1469 | A big lake keeps its name when zoomed in on part of it | IN PROGRESS | feat/T1469-deep-lake-name-points | Mac: tile rebuild + pictures of the six spots; then the owner picks (code for way 1 is in the PR, unarmed) |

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

## Cloud lane, 2026-12-17 (B3)
Built way 1 (more points by zoom) in `export.deep_label_points`: one more name point in each z12 tile (~6.4 km at 49 N)
the area fills 10% of, never in a tile that has a point, drawn from z13 only, so z10-z12 repeat nothing (the z8 points show
as before). A 390 x 844 phone at z13 sees about 4.9 x 10.6 km: a z12 tile is then 512 px, so the view holds a point about
3 times in 4 (two now and then); z11 tiles would be 1024 px (no repeats, a point in view only 1 time in 3).
Not done here (cloud has no tiles): the rebuild and the pictures. Mac: build tiles, shoot the six T1324 spots z11-z16 on
web and both phones with way 1; if the owner wants way 2 (a line along the lake's middle) or 3 (old outline labels above
z12), those are more work. Never armed: the PR changes what the map draws and needs these pictures first.
