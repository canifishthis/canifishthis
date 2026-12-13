# T1474 — Waters that touch a region line get the neighbour region's base rules

Status: IN PROGRESS — the fix is in its PR (branch fix/T1474-boundary-waters); left (Claude): the cut where a line leaves a river (owner 2026-12-13, ## Owner), then the data rebuild after rc.3 (owner 2026-12-13; first filed for 0.12.1, owner 2026-12-09: "Ship and ticket this for 0.12.1 we should do an entire boundary waters test
driven development changes")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1474 | Waters that touch a region line get the neighbour region's base rules | IN PROGRESS | — | data rebuild after rc.3 (Claude), then the owner checks the maps |

Source: the 0.12.0 binding diff (2026-12-09, candidate r-5fdc1a49235d vs live r-cb33c6f1a341; maps in `T1474-files/`).
Lines that lie inside ONE region now ALSO bind a neighbour region's base rules, where the live release did not:
- Cheslatta River (FWA 356358538, 38.9 km, wholly in MU 6-4): + Region 7A's 21 base rules (map 1)
- Rainbow River (359572713, 54.3 km) and two Liard-watershed lines (359003332, 359021264), Region 7: + Region 7A's 21 (map 2)
- Liard River (359006373, 359017764) and Contact Creek (359554864), Region 7B: + Region 6's 28; two pieces lie well
  inside 7B (map 3)
- an unnamed 10.5 km tributary (356288048, FWA 100-139764), Region 2 home: + Region 3's 21 (map 5)
Most touch the region line at one end only: "touches the line" seems to count as "lies in both regions". Right as built:
the West Road (Blackwater) River pieces and Wolverine River on the 5/7A boundary river (map 4). The atlas was rebuilt
for 0.12.0 on main's inputs since 2026-12-04; batch 6's code does not touch region membership.

## Owner
- [x] 2026-12-09 — The maps: fix before 0.12.0, or ship and ticket? → "Ship and ticket this for 0.12.1 we should do an entire boundary waters test driven development changes" (2026-12-09)
- [x] 2026-12-13 — Build in rc.3, or wait for 0.12.2? → "find data issue and fix the other items that dont need new data then rc3 will have non data change tickets and then after rc3 in 0.12.0 we will rebuild data fixes in before release to prod" (2026-12-13). So: find the cause and fix it test-first now; rc.3 ships no new data; the data rebuild with this fix comes after rc.3, inside 0.12.0, before prod.
- [x] 2026-12-13 — After the rebuild: West Road 356364550:248725 (9.7 km in Region 5; its lower 45 m run along the 5 / 6 line, under the 100 m a boundary river needs). Before: Region 5's and Region 6's base rules. After: Region 5's only (loses Region 6's). Right? → "Region 5 only (Recommended)" (2026-12-13)
- [x] 2026-12-13 — The Liard's two side channels (359006373, 359017764, 3-9 km inside 7B) keep Region 6's base rules: their 13.5 km Liard piece runs 687 m along the 6 / 7B line, so it is on the line, and RULINGS Z15 gives a channel its river's regions. Keep, or cut the Liard where the line leaves it (a new atlas cut)? → "Cut at the line (Recommended)": only the stretch that runs along the line gets both regions; the rest of the piece and its side channels are 7B only (2026-12-13).
- [x] 2026-12-13 — The picture (`t1474-cut-options.png`: 1 Liard-shape cut / 2 no cut / 3 cut everywhere the line leaves a river) → "Cut everywhere? But we just need to make sure straddling is handled properly. Like when straddling it gets both. A straddle should also have the side channels in the straddling section considered straddled too (like everything between a and b is straddling)" (2026-12-13). So option 3: the straddle is the stretch from where the line meets the river (a) to where it leaves (b); it and every channel leaving and rejoining between a and b are in both; the rest of the river and its channels outside a-b are in their own region. Replaces 2026-12-09's "right as built" for the West Road and Wolverine.

## Work
Test-driven, over ALL boundary waters: write the cases first (a line wholly inside one region and touching the line at an
end gets one region; a boundary river gets both; a line crossing the line gets each region on its own side; the
Cheslatta, Rainbow, Liard, Contact Creek, West Road and the R2 tributary as named cases), see them fail on today's atlas,
then find the change since 2026-12-04 and fix it. A province-wide count of lines binding two regions' base rules, before
and after, for the owner. Size: M.

## Cause (2026-12-13)
`84026a68b` fix(T1399), `pipeline/atlas/splits/border.py` `_edge_member` (the `on_edge(g, zone)` test) with
`ALONG_A_LINE_IS_IN_BOTH_SIDES`: any 5 m of a piece within 1 m of a region line made it "on the line", in both regions.
Live r-cb33c6f1a341 was built 2026-12-01, before it. Measured on the atlas (FWA source + `area_catalog.gpkg`):
- Cheslatta, Contact Creek, the Region 2 tributary: the creek's MOUTH CROSSING (FWA 1450, drawn across the river it
  enters) lies on the line for 110 m, 86 m, 119 m;
- Rainbow: the 7A line touches a 22 km piece for 7 m;
- Liard 359006373 / 359017764 and Rainbow's 359003332 / 359021264: side channels 3-10 km from the line took the region
  from the piece they leave (T1240's loop rule), which touches or runs along the line elsewhere.

## Fix
`border.py`, two switches for unit lines (regions, MU groups; parks keep T1399's 5 m), each with a mutation pin:
`A_CROSSING_IS_NOT_ON_THE_LINE` (a crossing piece on the line takes the units of the creek above it) and
`A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE` (one stretch of 100 m or half the piece). RULINGS Z15 is unchanged: a channel takes
every region its river is in, at any distance (a third rule limiting that was taken out, coordinator 2026-12-13). The
build passes `coast.edge1450_tops(fids)`. POLICY_VERSION 58. Tests: `pipeline/tests/test_t1474_boundary_waters.py`
(synthetic shapes + the named waters from real geometry, `fixtures/t1474_boundary_waters.json`).

## Counts (2026-12-13, the membership pass re-run on atlas/full, switches off vs on; no build)
Stream pieces in two regions: 128 (528 km) before, 108 (407 km) after. 27 stream pieces change; none gains a region:
- 20 lose the neighbour region: Cheslatta, Rainbow 22089 and its 2 channels, Contact Creek, the Region 2 tributary,
  West Road 356364550:248725, Spuzzum Creek, a Fraser piece (16 m touch), Dog Creek, Copper and Bonnevier Creeks, 7
  unnamed lines;
- 7 pieces already outside B.C. (`out_of_bc`) lose the region a touch of the border gave them.
The West Road and Wolverine channels keep Region 7A; the Liard channels keep Region 6 (## Owner).
