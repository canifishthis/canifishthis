# T1656 — Creston Valley wildlife area: its bass and perch rule stops at the area's edge

Status: IN PROGRESS — built and in the 1.1.0 data (r-fe932c00c8d0), waits for the data pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1656 | Creston Valley wildlife area: its bass and perch rule stops at the area's edge | IN PROGRESS | fix(T1656) | the 1.1.0 data pull request |

Release: this release
Affects: data

Owner 2026-11-25, on how and when to fix it, verbatim: "Yes, cut Creston; others later (Recommended)" and "first patch so that it
has hopefully improved cycle time from the audit". It was T1149, folded into T1199 on 2026-12-15, and then dropped from T1199's
"what's left". Pulled into the next release's one data build on 2026-12-22 as a fix he had already ruled on (his pick on the
card: "Yes, fixes you already ruled on"). Creston was not named on that card: the coordinating chat added it, and he can take it out.

## Why
Synopsis p.36 gives bass and yellow perch no daily limit in "all waters within the CVWMA", except Duck Lake. Elsewhere in Region 4
they are "0 quota, CLOSED TO FISHING" (p.34). The app shows "No daily limit here." along about 190 km of creek outside the area
(measured 2026-11-25), and asks for the area's permit there. Kilometres outside: Goat River 23.8, Corn Creek 23.2, Summit Creek
21.8, Boulder Creek 10.2, Newington 6.9, Dodds 6.2, Teetzel 6.0, Midgeley 5.1, McLellan 3.9, and others.

Answer keys in release `r-82fc4a03690c`: 142, 168, 299, 300, 468, 579, 582, 1120, 1145, 1186, 1554, 1556, 2112.

## Cause
The area has `cut: false` in `data/curated/waters/area_closures.json`. A creek section that reaches 1 m into it takes the area's
rule on its whole length.

## The change
The plan of 2026-11-25 is in `tickets/archive/night-notes-2026-11-25.tar.gz`, `T1149-first-patch-plan.md`. In short:
- One curated edit, a proposal for the owner: Creston gets its own entry with `cut: "clean"`. The area's id stays.
- Fix `membership_only_prefixes` in `lake_loops.py`: one uncut area of a kind makes every `area:wma:` area count as uncut.
- First check what T1199's cut rule, built since, already covers. The plan counted about 66 new sections.
- Only Creston. Bowron Lake Park and the build check stay in T1199.

Must stay as it is: the Kootenay River and Canal inside the area, which p.36 names; Duck Lake's own limits (bass 3, perch 20).

## Done when
- No creek shows the area's bass, perch or permit rule outside the area, apart from the cut's normal edge band (T1199).
- The binding diff names only waters that touch this area.

## Owner
- [x] 2026-11-25 — The curated edit comes to you as a proposal, with before and after pictures of Goat River and Corn Creek, before it
  merges (carried from T1199). 2026-12-28, shown both waters before and after: "creston pictures look good."

- [x] 2026-12-28 — Which of the three fixes left for 1.1.0 to build: "3 should be done" (3 = this one).

- [x] 2026-12-28 — "Choose what a tiny creek half inside the Creston wildlife area shows": he picked "Treat it all as inside".

## Built (2026-12-28)
- The Mac's small build stopped at one creek (blue line 356515219, 0 to 159.3 m, G1): 45.8 m of it inside, 113.4 m outside. Under
  200 m no cut leaves two pieces of 100 m, so the cutter closes it whole, 60.9 m of it past the band. His pick is one accepted row
  of `area_edge_calls.json`, call `whole`: G1 accepts that one piece, by its two ends. No limit changed, and no cut.
- `area_closures.json`: Creston has a def of its own, `cut: "clean"`, `kind: "wma"` (the area's id stays). The other areas stay uncut.
- T1199's rule cuts it: the edge band and the floor, no `rejoin_m`. The plan's counts (66 new pieces) were for the older rule.
- `lake_loops.py` asks an area's own id whether it is cut (`cut_area_ids`), and refuses a kind that holds both when it is not told.
- Test: `test_t1656_creston_edge.py`.

## On the Mac, before the long build
- A small atlas build of the box round the area (`python -m pipeline.atlas.build --bbox ... --out ...`). The area-edge gate may stop
  on a river that wiggles along the edge (its G6): the owner decides each such stretch (`waters/area_edge_calls.json`).
- Pictures of Goat River and Corn Creek, before and after, for the owner. The Kootenay River and the Canal inside the area keep the
  rule, and Duck Lake keeps bass 3 and perch 20.
- A cut area's name on a part needs a look first: the answers step stops at each part it would name "inside" or "at" the area that is
  not in `part.REVIEWED_INSIDE` (only the Old Kootenay River Channel is). List them from the small build, before the long one.
