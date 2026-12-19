# T1469 — A big lake keeps its name when zoomed in on part of it

Status: IN REVIEW — owner picked A (2026-12-17), merged in #1063 (5a64f0be5); owner: see ## Owner (the look, line 73 of T1600's 1.0.1 pass); ticket sweep 2026-12-17 (owner: "All as proposed")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1469 | A big lake keeps its name when zoomed in on part of it | IN REVIEW | feat/T1469-deep-lake-name-points, 76ffd1d65, 5a64f0be5 | owner: the look on the 1.0.1 build (T1600 line 73) |

Release: this release
Affects: data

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

## Mac lane, 2026-12-17: tiles rebuilt beside the live ones, pictures, three looks (owner picks; nothing armed)
Tiles built `--tiles-only` into a scratch folder through `scripts/heavy.sh` (never `data/generated/tiles`; layer files cloned,
`--keys-parent` the live tiles), once on the PR's parent (Today) and once per look. z12 tile bytes (MB = 10^6; all z12 tiles
summed, largest tile 50,061 B in every build; z4-z11 unchanged):

| look | z12 MB | change | atlas.pmtiles MB | lake_label points |
|---|---|---|---|---|
| Today (live atlas 136.19) | 106.695 | 0 | 136.193 | 7,601 |
| A: z12 grid, from z13, 10 % share (the PR's code) | 107.458 | +0.763 | 136.536 | 8,636 |
| B: z11 grid, from z12, 10 % | 107.146 | +0.451 | 136.342 | 7,835 |
| C: z12 grid, from z13, 3 % share | 107.521 | +0.826 | 136.599 | 9,322 |

The tidal-water points add about 12,900 in A (one per z12 tile the sea fills). A z13 grid (a try at "a name in every view")
did not finish in 19 minutes (the export loop over the sea's cells), so it is not offered.
Pictures (web MapLibre, the app's own style over the scratch archives, `app/tools/label-shots.mjs`, light, 900 x 640, z11-z16):
the six T1324 spots plus three big-water views (`t1469-okanagan-mid`, `t1469-lac-la-hache-north`, `t1469-howe-sound`); the six
T1324 spots show no change at all but Lac la Hache's lake (they sit on land); Howe Sound shows none either. In
`scratchpad/t1469/`: `shots-before/`, `shots-after/` (A), `shots-B/`, `shots-C/`, and one side-by-side per look.
Left (phones; the emulators were busy that night): the same nine spots z11-z16 on `n1_pixel_mapbox` and `n1_iphone_mapbox`
(Mapbox), Today vs the look the owner picks; and the real app shell on the web (this used the map alone, not the tabs).
Owner: pick A, B, C or Today (way 2, a line along the lake, and way 3, outline labels above z12, are not built).

## Owner
- [x] 2026-12-17 — pick A, B, C or Today: "A: zoom-12 grid (Rec.)" (the PR's own code).
- [x] 2026-12-17 — the phone pictures (Mapbox) of the pick move to the release pass. Owner, word for word: "Ideally a lot of prs shouldn't need Mac follow up tho. Any issues would be discovered later".
- [ ] 2026-12-17 — a big lake's name when zoomed in, on the 1.0.1 build: T1600 line 73.

