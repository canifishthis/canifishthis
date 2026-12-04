# T1399 — Water along an area or MU line is in both sides; a piece touching a line only at its end is in its own side

Status: DONE — 84026a68b, 06069a05f, 191d76fde, 1b3fce380 (#573). The PR's mutation report (report only) left about 30
survivors, mostly boundary details of `clean_cut.on_edge` and the area-cut gate; T1333's full build proves the rule on data.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1399 | Water along an area or MU line is in both sides; a piece touching a line only at its end is in its own side | DONE | 84026a68b, 06069a05f, 191d76fde, 1b3fce380 (#573) | — |

Source: T1333 step 6 (2026-12-04): side atlas B (T1392) on the new downloads moved non-closure areas by km. The areas'
outlines are the same to 4 mm.

## Findings (2026-12-04)
Measured X1 (live, `~/dev/personal/wt-T1333-x1/data/generated/atlas/x1`) against B
(`~/dev/personal/wt-T1392/data/generated/atlas/t1392b`), per (area, blk) membership intervals:
- Real upstream outline edits (fine, they go in the binding diff): Meteor Lake Wetland WMA is new (+47.7 km, 11 lakes);
  Whispering Pines/Clinton's outline halved (10.6 -> 5.3 km2, -32.5 km); Katzie 1 (+9.7 km, 25 m edit), Blaney Bog
  (21 m), Homathko Estuary (142 m), Kamloops ammunition area gone, one new restricted access area.
- Every other mover's outline is the same within 4 mm, and every changed piece's change in length inside is at most its
  length lying within 1 m of the edge (none unexplained). Two shapes:
  - A river drawn ON the line: West Road (Blackwater) River on the Region 7A / 5 line (7A -18.1 km), Region 6 -9.5 km,
    Region 3 -1.0 km, Monashee, Peace River Corridor (-13.0 km), Yoho, Fraser on MU 2-8 (a 22.7 km piece leaves 2-8).
  - A piece touching an area only at its end: membership-only areas flag any piece with length inside, so a 23 km piece
    of the West Road River was in Kluskoil Lake Park by about 4 m (-23.5 km); Nechako Canyon 4 m, Cottonwood River Park
    11 m, Lac du Bois 13 m.
- MUs (zone rules, `border.mark_mus`, a bare `intersects`): 11,796 pieces change MUs between X1 and B, 11,560 of them by
  a point touch (a piece ending on an MU line), 230 rivers drawn along an MU line. On B, of 16,122 pieces with 2+ MUs:
  11,406 MU memberships are a touch only (under 1 m inside, nothing along), 2,416 run along the line, 18,601 really
  inside.
- Regions count a piece with more than `SLIVER_M` inside (`registry.regions.holds`); other membership areas any length
  (`border.mark_inside_areas`). Both read millimetre-exact geometry, as the closure cutter did before T1392.

## Side atlas t1399 against live (2026-12-04)
`wt-T1399/data/generated/atlas/t1399` (84026a68b + 06069a05f, new downloads; 54 min, rc=0, area-cut gate passed)
against X1 (live). Every changed stream piece classed by why (scripts in the chat's scratchpad, gone after a reboot):
- Areas and regions (170 differ): along the line, now both: 68 pieces, 327.8 km (Region 7A +87.6 km, Region 3 +75.5 km,
  6 +28.3, Pinnacles +29.2, 8 +25.8, Inlailawatash 4A +19.3, Stawamus 24 +17.0); a touch at the end, now out: 3 pieces,
  26.2 km (Kluskoil Lake Park 24.7 km); under the threshold past the 1 m zone (an end approach or a graze), now out:
  103 pieces, 204.8 km (Mount Edziza -22.0, Tweedsmuir -20.8, Junction Sheep -18.3, Boundary Bay -17.2, Lower Skeena
  -12.5); loops taking their river's region (T1240, RULINGS Z15): 13 pieces, 4.8 km; real outline edits: 40 pieces,
  126.4 km (Whispering Pines, Meteor Lake WMA, Seymour, Katzie 1, Codd, Blaney Bog). None unexplained.
- MUs: no MU outline moved. A touch at the end, now out: 11,746 memberships (pieces' length 27,309 km); a graze or end
  approach: 16; along the line, now both: 44 (212 km, the Fraser on 2-8). On t1399, 0 memberships are a touch only.
- MU fallback: all 434 pieces the rule left in no MU were `out_of_bc`, in no region (the Kootenay's 263 km U.S. loop,
  the Tatshenshini); the fallback gave each the MU it touched (live: 238 one, 196 none, by rounding). Fixed in
  191d76fde: `border.A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE`, their own side; the full build will show it.
- ALONG ONLY AT AN END: of the 68 along-gains, 14 (81.6 km) run along away from their ends; 54 run along only at an
  end, 37 of them (89.5 km) by under 50 m: a 24.7 km Fraser piece joins Region 3 (and MU 3-31) whole on a 16.5 m run
  where the 3 / 5 line leaves the river; Pinnacles 22.9 km on 13 m; a West Road piece 9.7 km into Region 6 on 45 m.
  Runs at an end, in m (pieces / km): 0-10 2/1.2, 10-20 26/66.2, 20-30 5/4.1, 30-50 4/18.1, 50-100 5/20.5,
  100-200 4/11.8, 200+ 8/124.4 (MUs: 0/0, 7/27.2, 5/30.8, 5/22.5, 4/4.0, 10/16.9, 11/93.1). The approach the rule
  discounts is 5 m (`clean_cut.AN_APPROACH_IS_NOT_ON_EDGE`); membership takes the whole piece. Asked below.

## Work
1. One edge rule for every membership test (regions, MUs, areas that are not cut), the T1392 mark
   (`clean_cut.on_edge`: 5 m or more within `AREA_ON_EDGE_M` of the line): water along the line is in both sides; a piece
   whose only contact is at its end (or under 1 m in) is not in the other side.
2. The two gaps the T1392 review found (owner: fix here, 2026-12-04):
   - a line meeting a closure edge at a shallow angle (under about 11 degrees) is marked, so its end alone can pull up
     to 100 m in (the floor); probe in the review: a 400 m line ending at 10 degrees closes 300-400 m;
   - a creek running just outside an edge that is marked for 5 m or more once can be joined by the band for its whole
     run, and G5 (`area_cut_gate.py`) passes it (probe: 20 m outside for 2 km, 6 m at 0.5 m: closed 0-1,930 m).
   Also: G5/G6_stale run `on_edge` on the merged member run, the cutter on each stretch; make them one.
3. Tests that fail on today's code for each; a side atlas on the new downloads; the list of what moves against live
   to the owner with pictures, before the full build.

## Owner
- [x] 2026-12-04 — (asked in T1333) Areas move with the new downloads by rounding: what decides? A one edge rule (along =
  both sides, a touch at the end = own side only) / B along = both, a touch still counts both / C ship as downloaded /
  D old outlines for now. → "so if i understand right A is correct so items like west road straddling get bioth but one
  end touching like kluskoil or mu touch only get one ?" (2026-12-04): A, confirmed in chat as read.
- [x] 2026-12-04 — (asked in T1392) the review's two gaps: A merge T1392, fix here / B fix in T1392 first / C leave. →
  "what you think?" (2026-12-04): Claude's call A (no case in today's data; this ticket's side atlas proves both).
- [x] 2026-12-04 — Side atlas t1399 vs live (pictures: Fraser / Region 3 and its end, Pinnacles close-up, West Road 7A,
  Kluskoil, Edziza, an MU end touch): rule A works; a long piece whose END runs a few metres along a line where the
  line leaves the river joins that side whole (Fraser 24.7 km into Region 3 on 16.5 m; 37 pieces, 89.5 km under
  50 m). A 50 m at an end / B as built, 5 m / C 200 m / D cut at the turn later. → "Didmt we already look into this
  and decided to not change it back?" (2026-12-04): yes, RULINGS Z4 (T183, 2026-10-24, "Both regions (reverse
  T115)"): more than 5 m in a region = both regions' rules, the stricter per fish; a 16.5 m run along the line is that.
- [x] 2026-12-04 — Confirm: T1399 as built (B, Z4 + answer A), plus the fix found here (434 pieces outside B.C. ending
  on its line keep no MU, `border.A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE`); then fast-fail, the gate, PR, merge, the full
  build. A go / B hold. → "A. Go, as built (Recommended)" (2026-12-04).

## Acceptance
The same membership (regions, MUs, areas) from the old and the new downloads, except where an outline really changed;
both T1392 gaps closed by a failing-first test; the owner has read what moved against live.
Related: T1392, T1199, T183 (region sliver), T1333 step 6. Severity: high (zone and region rules move with rounding).
Size: M. Owner: yes (the moved list).
