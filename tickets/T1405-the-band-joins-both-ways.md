# T1405 — The band joins both ways: a short mark before a seed is joined (the Morice's reserve gap)

Status: DONE — cc1964594, 11292cb25 (#578); the two tests the mutation report asked for in the DONE PR.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1405 | The band joins both ways: a short mark before a seed is joined (the Morice's reserve gap) | DONE | cc1964594, 11292cb25 (#578) | — |

Source: T1333 step 4 (2026-12-04), the binding diff of the new clone's full build against live: one real loss. The
Morice (blk 360885316) forms the east edge of the Morice River Ecological Reserve (a No Fishing closure); live and
T1392's side atlas closed 29,735-32,909 m whole, the T1399 build closes 29,728-29,828 and 29,969-32,909 and leaves
29,828-29,969 (141 m) open. Owner: "please fix morice" (T1333 ## Owner, 2026-12-04).
Numbered T1402 first: another chat claimed the same number unpushed at the same minute and merged first (#576); this
ticket and its commits were renumbered before they were pushed (the side atlases kept their t1402 / t1402b names).

## Findings (2026-12-04)
- Caused by T1399's `clean_cut.A_SHORT_MARK_SEEDS_NO_BAND` (the T1392 review's creek gap). The river comes from 25 km
  outside, runs on the edge for 87 m (a mark), drifts up to 9.5 m off the line for 147 m, runs on the edge for 17 m (a
  mark) and goes straight on into the reserve (49 m inside, then in and out along the edge to 32,909 m). Both marks are
  under the 100 m floor, so neither seeds the band; the cutter judges run by run, and the 17 m mark refused the join
  before the inside water it runs on into was reached.
- T1399's side-atlas classification put the 141 m piece under "under the threshold past the zone" (a loss by rounding);
  the piece lies wholly outside the reserve, so that test could not see it was a band join refused. Said to the owner.
- The first figure given to the owner ("1-2.1 m off the line") was measured at the line's vertices; between them the
  straight river segments lie up to 9.5 m off the curved outline. Corrected to him.

## Work
1. `clean_cut.THE_BAND_JOINS_BOTH_WAYS`: the band joined a seed only to the runs after it (one pass from the mouth up),
   so a short mark before a seed was refused, and the same line drawn the other way closed whole. A second pass joins
   each seed to the unseeded run before it: a chain of inside runs whose outside water between stays in the band is
   joined whole when any of them seeds. A chain with no seed (the review's creek) joins nothing, as before. The first
   version (a block of touching runs seeds when it holds real inside water) closed the Morice but the second review
   found two shapes it left one way only (a long mark reached across a dip or a 2 m step); it is replaced. The
   area-cut gate needs no change: every join has a seed (a mark of the floor or real inside water of `DEEP_M`).
2. Tests in `test_edge_membership.py`: the Morice's shape and the review's two shapes, each closed whole and the same
   both ways (fail on the code before T1405 and on the first version); a creek's mark with a 4 m dip after it stays
   the floor; the switch off gives the old two runs one way only. After #578's mutation report: a chain of three short
   marks joined back whole, and no join back where the water between leaves the band (kill 4 of its 6 survivors; the
   other 2 are equivalent: the band is the area widened by 50 m, so it always covers an inside run).
3. Side atlas on the new downloads against t1399 / the full build (closures only can move); what moves, with pictures,
   to the owner; then fast-fail, before_pr, PR, merge, and T1333's full build again.

## Side atlas t1402 against the full build (2026-12-04)
`wt-T1405/data/generated/atlas/t1402` (the first version, cc1964594, the new clone's downloads; 63 min, rc=0,
area-cut gate passed, 156 areas) against T1333's full build: one area differs, the Morice reserve: +140.5 m
(29,828.4-29,968.9, the gap) and -6.4 m (29,728.4-29,734.8, the closure again starts at the reserve's corner); now
29,734.8-32,909 m, as live. build_parity: 0 items added or removed, 5 changed, all the Morice's piece count (sections
-9). No region, MU or other area moves. Picture: the Morice before / after (chat). t1402b (the both-ways join,
11292cb25; 53 min, rc=0, area-cut gate passed): the same, the Morice alone, interval for interval; build_parity the
same 5 items. The pass joined 7 runs back (national parks 2, ecological reserves 5); the 6 besides the Morice were
already members.

## Owner
- [x] 2026-12-04 — (asked in T1333) the binding diff's one loss, the Morice's 141 m: A staging now, fix before prod / B
  fix first / C as built / D hold. → "we dont want to do a staging release from this repo yet. but yes please fix
  morice" (2026-12-04): fix it; no staging release from the new clone yet.

## Acceptance
The Morice closed 29,735-32,909 m as live; the review's creek still one floor around its mark; the side atlas's
closure moves against t1399 read by the owner. Related: T1399, T1392, T1199, T1333. Severity: high (a closure opened).
Size: S. Owner: yes (what moves).
