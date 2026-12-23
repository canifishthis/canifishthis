# T1656 — Creston Valley wildlife area: its bass and perch rule stops at the area's edge

Status: OPEN — ruled by the owner on 2026-11-25, never built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1656 | Creston Valley wildlife area: its bass and perch rule stops at the area's edge | OPEN | — | the clean cut as a proposal with before and after pictures, the atlas and release build, the binding diff, a PR (W69 second review) |

Release: next release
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
- [ ] 2026-11-25 — The curated edit comes to you as a proposal, with before and after pictures of Goat River and Corn Creek, before it
  merges (carried from T1199).
