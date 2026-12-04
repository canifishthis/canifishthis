# T1392 — Water lying on a closure area's edge is edge water: closed, whatever side rounding puts it

Status: IN PROGRESS — the cutter and gate change and their tests are on `fix/T1392-edge-water-mark`; next: a side atlas
on the refetched sources, the list of what moves against live to the owner, review, PR

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1392 | Water lying on a closure area's edge is edge water: closed, whatever side rounding puts it | IN PROGRESS | the fix/T1392-edge-water-mark branch | side atlas on the new sources, the moved list to the owner, the Klanawa (and maybe Beaverfoot) area_edge_calls rows, review, PR |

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

## Work (done on the branch)
1. `tolerances.AREA_ON_EDGE_M` = 1 m. `clean_cut.on_edge`: a stretch within 1 m of the edge that runs along it for at
   least `DIP_M` (5 m long AND its ends 5 m apart, so a cut end or a dip in and back out is never one).
2. `decide_area`: crossings on a marked stretch are ignored; the marked stretch is inside (edge water), and the band,
   floor and move work from it; a line with no real crossing has its marked stretches closed, and whether the rest is
   inside is asked off the edge (`_off_edge_point`). Switch `ON_EDGE_IS_EDGE_WATER` (mutation-tested).
3. `area_cut_gate`: G5 counts a marked stretch as inside water; `_uncalled` (G6_stale) treats it as a stop.
4. Tests: the ±0.5 m wiggle and a line 0.3/0.9 m off the edge are now closed (the ruling); the G5/G6/edge-call guards
   moved to ±1.2 m and 1.5 m, outside the mark.

## Left
- A side atlas with the fix on the NEW sources; compare with live (`area_cut_gate.json` member_m per area, the
  membership intervals) and with X1; the list of what moves goes to the owner before anything ships.
- The Klanawa row (and the Beaverfoot row 11,976.2-12,099.2 m, if stale) are now covered by the mark: removing or
  keeping them is the owner's call, asked with the list.
- Independent review, `scripts/before_pr.sh`, PR.

## Owner
- [x] 2026-12-03 — (asked in T1333) → "assuming the water gets cut on the area boundary maybe during the cut it should be
  marked so that it is deterministic? i think we already mark it but maybe we could use that to see if it should get
  it or not?"; then "if only the ends are on the edge then it should make the whole item in the area (like when cut
  on end is always on the edge that doe not make it becoem in area)"; confirmed "A. Ends alone: not in
  (Recommended)": only water running ALONG the edge (at least 5 m within 1 m of it) is marked, and marked water is
  closed as edge water.
- [ ] 2026-12-03 — The list of what moves against live, and the Klanawa / Beaverfoot rows (asked after the side atlas).

## Acceptance
The same atlas from the old and the new park outlines (the rounding no longer moves closed water); the area-cut gate
passes; the owner has read what moved against live. Related: T1199 (the edge rule), T1333 step 6.
Severity: high (closed water moved by rounding). Size: M. Owner: yes (the moved list).
