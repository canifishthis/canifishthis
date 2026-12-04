# T1392 — Water lying on a closure area's edge is edge water: closed, whatever side rounding puts it

Status: IN PROGRESS — fix, tests, row removal and the owner's answers on `fix/T1392-edge-water-mark`; the side atlas on
the new sources passes the gate; next: independent review, `before_pr.sh`, PR, merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1392 | Water lying on a closure area's edge is edge water: closed, whatever side rounding puts it | IN PROGRESS | 5e87b5a1d 2df23c424 (fix/T1392-edge-water-mark) | independent review, before_pr.sh, PR, merge |

Source: T1333 step 6 (2026-12-03). The full build in the new clone stopped at the atlas's area-cut gate: the owner's
Klanawa edge call (`data/curated/waters/area_edge_calls.json`, unnamed creek 318.3-370.0 m) went stale.

## Findings (2026-12-03)
- The refetched park outlines (`bc/provincial_parks`, `bc/national_parks`) differ from the old by coordinate rounding
  only: every changed reserve within 4 mm (Hausdorff), symmetric difference 7-512 m2.
- Where a park edge is drawn ON a river, that rounding flips which side the line falls on: the Beaverfoot along Yoho
  (blk 356566041) lies within 1 cm of the edge for 12,453 m and crosses the old outline 301 times, the new 73 times;
  the Klanawa creek (354154906) 12 -> 2; Bowser (354148393) 72 -> 68. The cutter (`clean_cut._by_crossings`) reads
  them as real crossings, so closed water moved: Yoho -2,554 m, Nitinat -78 m, Bowser -46 m, Trout Creek +5 m, about
  27 more under 1 m.
- Proof by side atlases (scratch worktrees `~/dev/personal/wt-T1333-x1`, `-x2`; outputs under their
  `data/generated/atlas/`): X1 = main's code + every old source file = the live atlas exactly (graph equal field by
  field; registry, handles, geometries, gate report byte-equal). X2 = old sources + the new park outlines = every
  change above and the stale Klanawa row. X2b (X2 with the Klanawa row dropped in that scratch tree only) built.
- Within 1 m of the edge the stretches are the same under both outlines and match today's closures within 10-20 m:
  Beaverfoot 1,567-10,170 / 11,683-12,049 / 12,306-13,308 / 14,254-16,744 (live closed 0-12,099 / 12,324-13,287 /
  14,255-16,733); Klanawa 24-371 (live 0-370); Bowser 1,724-2,845 (live 1,734-2,835); Nitinat 627-964 (live 627-956).

- Side atlas A (the first fix on the new sources, `wt-T1392` `data/generated/atlas/t1392`) STOPPED at the gate: G1 12,
  G2 26, G4 29, G6_stale 2. With the crossings on a marked stretch dropped, a line entering or leaving an area ALONG
  the edge had no real crossing left, and one point (`_off_edge_point`) decided every run off the edge: 1.6 km of the
  Beaverfoot deep inside Yoho went out, 30 km of 356569187 outside Yoho came in. Fixed (2df23c424): such a line goes
  through `_by_crossings`, each run asked its own side; test `test_a_line_entering_along_the_edge_...` (fails on the
  old cutter).
- Side atlas B (`data/generated/atlas/t1392b`, the fix, the new sources, both edge rows out) PASSES the gate (156
  areas, worst 46.6 m of 50). Against live (X1), closure areas: +1,192 m closed on 89 blue lines in 51 areas (112
  pieces along an edge, median 3.2 m; Stoyoma Creek +151 m, its ~60 m past the corner by the 100 m floor), opened the
  Beaverfoot 12,048.6-12,099.2 (the row out) + 2.6 m (Burnt Cabin Bog) + 1.4 m (Chilliwack River); Yoho +8 m, Nitinat
  +8 m, Bowser +18 m. Accepted by the owner (## Owner). Pictures: the chat's scratchpad (gone after a reboot).
- NOT T1392, for T1333 step 6's full build: non-closure areas moved a lot in B (only 11 of 43 also with the new parks
  alone): regions -28.9 km (7a, 6, 3), indigenous lands -32.5/+9.9 km (Whispering Pines -25 km, Katzie +9.7 km),
  parks -40.4/+6.1 km (Kluskoil Lake -23.5 km, Peace River Corridor -13.0 km), WMAs +48.8 km (Meteor Lake Wetland,
  likely the new 36th). Cause not yet found; the region losses may be the same edge-on-a-river rounding on the
  refetched WMU lines, which the mark does not cover. Read before the full build's binding diff.

## Work (done on the branch)
1. `tolerances.AREA_ON_EDGE_M` = 1 m. `clean_cut.on_edge`: a stretch within 1 m of the edge that runs along it for at
   least `DIP_M` (5 m long AND its ends 5 m apart, so a cut end or a dip in and back out is never one).
2. `decide_area`: crossings on a marked stretch are ignored; the marked stretch is inside (edge water), and the band,
   floor and move work from it; the marked stretches' ends bound runs, each asked its own side (2df23c424). Switch
   `ON_EDGE_IS_EDGE_WATER` (mutation-tested).
3. `area_cut_gate`: G5 counts a marked stretch as inside water; `_uncalled` (G6_stale) treats it as a stop.
4. Tests: the ±0.5 m wiggle and a line 0.3/0.9 m off the edge are now closed (the ruling); the G5/G6/edge-call guards
   moved to ±1.2 m and 1.5 m, outside the mark.
5. `area_edge_calls.json`: T1199's two rows removed (owner 2026-12-03), its `_about` says marked water needs no row;
   `test_area_edge_calls` pins them gone.

## Left
- Independent review, `scripts/before_pr.sh`, PR, merge. Before before_pr: restore the 27 copied `*.source.json` in
  `wt-T1392` (`git checkout -- data/source`; the links to the new clone's files are untracked and may stay).
- Review (2026-12-04, read-only, Opus): nothing blocking; its two gaps and the gate/cutter `on_edge` line
  difference moved to T1399 (## Owner).
- Not checked: the acceptance's "same atlas from the old and the new park outlines" was not built (B is new sources
  only); Yoho +8 m against live is the evidence that the rounding no longer moves water.

## Owner
- [x] 2026-12-03 — (asked in T1333) → "assuming the water gets cut on the area boundary maybe during the cut it should be
  marked so that it is deterministic? i think we already mark it but maybe we could use that to see if it should get
  it or not?"; then "if only the ends are on the edge then it should make the whole item in the area (like when cut
  on end is always on the edge that doe not make it becoem in area)"; confirmed "A. Ends alone: not in
  (Recommended)": only water running ALONG the edge (at least 5 m within 1 m of it) is marked, and marked water is
  closed as edge water.
- [x] 2026-12-03 — Closure areas, fixed cutter on the new downloads vs live (side atlas t1392b): rounding gone (Yoho
  +8 m, was -2,554 m); +1,192 m closed on 89 blue lines in 51 areas (112 pieces along an edge, median 3 m; Stoyoma
  Creek +151 m the one over 100 m); opened 51 m of the Beaverfoot (its row out) and 2.6 m + 1.4 m. A accept / B
  pictures first. → "B. Pictures first" (2026-12-03): pictures of Stoyoma, Southern Gulf Islands, Torkelsen and Fort
  Nelson sent; asked again (Stoyoma's ~60 m past the corner to the mouth closes by the 100 m floor). → "A. Accept
  (Recommended)" (2026-12-03).
- [x] 2026-12-03 — The edge rows: Klanawa 318-370 m (the mark closes 24-371 m itself); Beaverfoot 11,976-12,099 m (the
  mark closes to 12,049 m; 12,049-12,099 closed today only by the row). A drop Klanawa, shrink Beaverfoot to
  12,049-12,099 / B drop both (50 m opens) / C keep both, the gate counts a row on marked water as met. → "can i see
  pictures?" (2026-12-03): pictures of both rows' stretches sent (drawn with both rows out); asked again. → "they both
  seem fine to me if not better now" (2026-12-03): read as B, the map as drawn: both rows dropped; Klanawa unchanged,
  the Beaverfoot's 50 m outside the park (12,049-12,099 m) opens.
- [x] 2026-12-04 — An independent review found nothing blocking and two gaps today's data does not hit: (1) a line
  meeting the edge at under about 11 degrees is marked, so its end alone can pull up to 100 m in; (2) a creek just
  outside an edge, marked for 5 m or more once, can be closed for its whole run and G5 passes it. A merge now, fix in
  the next edge ticket / B fix here first / C leave. → "what you think?" (2026-12-04): Claude's call A; both gaps are
  T1399's, fixed and proved by its side atlas before T1333's full build.

## Acceptance
The same atlas from the old and the new park outlines (the rounding no longer moves closed water); the area-cut gate
passes; the owner has read what moved against live. Related: T1199 (the edge rule), T1333 step 6.
Severity: high (closed water moved by rounding). Size: M. Owner: yes (the moved list).
