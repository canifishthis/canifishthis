# T1474 — Waters that touch a region line get the neighbour region's base rules

Status: IN PROGRESS — data rebuilt in rc.6 (candidate r-133751c05352, binding diff accepted by the owner 2026-12-15), in production since 1.0.0; left (owner): check the 17 waters in T1600's 1.0.1 phone pass (line 63); ticket sweep 2026-12-17 (owner: "All as proposed")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1474 | Waters that touch a region line get the neighbour region's base rules | IN PROGRESS | — | owner: check the 17 waters in T1600's 1.0.1 pass (line 63) |

Release: this release
Affects: data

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
- [x] 2026-12-13 — The after-picture (`T1474-files/t1474-after.png`): cut at a and b, a-b in both regions, and only the channels between a and b too. Right? → "What you mean and only the channels ? I think it is right but you worded it weird" (2026-12-13). In plain words: a side channel is in both regions only if it joins the river between a and b; a side channel anywhere else belongs to the one region it is in.
- [x] 2026-12-15 — rc.6's data build (atlas rebuilt with this fix; candidate r-133751c05352 vs live r-cfb8e97ccdb7) changes answers on 48 map stretches of 17 waters next to a region line, most toward open (Rainbow, Cheslatta, West Road, Liard, Contact, Wolverine, Bonnevier, Copper, Similkameen, Canimred, Fraser above Mission to Spuzzum, Spuzzum, Hummingbird, Willow, Cottonwood, Antler, Dog Creek). Accept for staging and internal, or maps first, or rc.6 without this data? → "Accept, check on rc (Recommended)" (2026-12-15). So: the binding diff is accepted for rc.6; the owner checks these waters on the rc before prod. The full list: `pipeline.tools.audit.answers_diff` on the two releases (owner.md). The classified-water pins were re-cut for the extra sections (same lengths), 0b98ff228 on release/0.12.0.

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
Three rules for unit lines (regions, MU groups and, since the review of 2026-12-13, single MUs; parks keep T1399's
5 m), each a switch with a mutation pin:
- `border.A_CROSSING_IS_NOT_ON_THE_LINE`: a mouth-crossing piece on the line takes the units of the creek above it;
  with no creek piece above, the units holding its middle (`border.A_LONE_CROSSING_KEEPS_ITS_SIDE`).
- `border.A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`: a touch is not "along"; on the line means one stretch of 100 m (the
  straddle's length; "or half the piece" dropped in review: no named case needed it).
- `straddle.A_STRADDLE_IS_CUT_AT_A_AND_B` (owner 2026-12-13): `splits/straddle.py` finds each stretch where the line
  meets a river (a) and leaves it (b) (1 m zone, mouth crossing excluded, gaps inside the 50 m band or under 100 m
  joined, at least 100 m long); the atlas area-cut stage cuts at a and b (regions and MU groups in `_cut_straddles`,
  single MUs in `_cut_mu_straddles`; split ids `area:{polygon name}` like the first/last cuts), and the a-b piece is
  in both units. A side channel is in both only if it joins the river between a and b (within 5 m of a or b counts,
  `straddle.A_JOIN_AT_A_OR_B_IS_BETWEEN`); RULINGS Z15 narrowed to that. A channel with one end outside a-b is in its
  own unit.
POLICY_VERSION 58. Tests: `pipeline/tests/test_t1474_boundary_waters.py` (synthetic shapes, channels inside / outside
a-b, two straddles on one line, a river ending inside a-b, an MU-group-only line, single MUs, the build's split ids,
and the named waters from real geometry in `fixtures/t1474_boundary_waters.json`).
Review notes, no change: the straddle cut does not take the B.C.-outline exemption the first/last cuts have (extra
cuts on the border, no membership change); shallow repeated crossings within the 50 m band merge into one straddle (as
intended for a river wandering along a line).

## Counts (2026-12-13, full side atlas build at 6887ad6ab vs data/generated/atlas/full, same inputs; not a release)
Gates green: sliver gate, area-cut gate (156 areas G1-G6), close pairs (27, report only), item pins 20,984. Straddle
cuts: 38 on region lines, 2 on MU-group lines, 632 on single MU lines.
- Regions: stream pieces in two, 128 (528 km) before, 110 (305 km) after; 53 blue lines change, none gains a region;
  every piece left in none is outside B.C. (`out_of_bc`).
- MUs: pieces whose MUs span two regions' prefixes, 90 (491 km) before, 111 (305 km) after (more, shorter pieces: the
  cuts). Pieces in two MUs, 5,015 (26,318 km) before, 7,872 (26,980 km) after: every added one is a side channel
  joining a big river between a and b of an MU straddle (2,676 pieces, 2,900 km: Columbia 4-34 / 4-35, Stikine
  6-21 / 6-22, McGregor 7-16 / 7-17, Liard 7-53 / 7-54). No rule binds by a single MU today.
Named, the same as the after-picture:
- Liard 359573055: 13.5 km in 6 and 7B -> 687 m (the stretch on the line); channels 359006373 / 359017764 7B only.
- West Road 356364550: 5/7A 52.7 km -> 30.8 km, 5/6 50.9 km -> 39.0 km; its 8 channels (all outside a-b) Region 5 only.
- Wolverine 356351325: 5/7A 7.9 km -> 5.4 km (a-b), 2.5 km Region 5 only; channel 355998886 Region 5 only.
- Campbell 354154635 and channels 354088287 / 354088732 / 354088733: Region 1 and the MU 1-1 to 1-6 group, unchanged.
  Single MUs: the 1-6 / 1-10 straddle starts 946 m up, so the mouth piece is 1-6 only and channel 354088287 (joining
  inside it) takes 1-10 as well.
- Cheslatta, Rainbow (+ 2 channels), Contact Creek, the Region 2 tributary: lose the neighbour region.
- To check on the rebuilt maps: Fraser 356364114 2/3 14.7 -> 0.3 km and 3/5 59.1 -> 34.4 km; 356359494 2/3 24.8 km ->
  Region 2 only (those stretches are not 100 m on the line).
Picture: `T1474-files/t1474-after.png`.
