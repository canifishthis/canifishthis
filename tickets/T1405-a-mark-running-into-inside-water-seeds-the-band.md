# T1405 — A short mark running on into inside water seeds the band with it (the Morice's reserve gap)

Status: IN PROGRESS — rule, failing-first test and side atlas done (only the Morice moves); gate, review, PR.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1405 | A short mark running on into inside water seeds the band with it (the Morice's reserve gap) | IN PROGRESS | — | gate, second review, PR, merge (Claude) |

Source: T1333 step 4 (2026-12-04), the binding diff of the new clone's full build against live: one real loss. The
Morice (blk 360885316) forms the east edge of the Morice River Ecological Reserve (a No Fishing closure); live and
T1392's side atlas closed 29,735-32,909 m whole, the T1399 build closes 29,728-29,828 and 29,969-32,909 and leaves
29,828-29,969 (141 m) open. Owner: "please fix morice" (T1333 ## Owner, 2026-12-04).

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
1. `clean_cut.A_MARK_TOUCHING_INSIDE_WATER_SEEDS_WITH_IT`: each block of inside runs touching end to end (no outside
   water between) seeds the band when it holds real inside water (a run not on the edge, at least `DIP_M`): the mark
   is that water's edge. A mark standing alone (the review's creek, 20 m beside the edge, never inside) seeds none, as
   before. The area-cut gate needs no change: every run the rule joins holds inside water of at least `DEEP_M` (5 m),
   so G5 never asks the marks.
2. Test: `test_edge_membership.py::test_a_short_mark_running_on_into_inside_water_seeds_the_band_with_it` (the
   Morice's shape; fails on the code before it; the switch off gives the old two runs).
3. Side atlas on the new downloads against t1399 / the full build (closures only can move); what moves, with pictures,
   to the owner; then fast-fail, before_pr, PR, merge, and T1333's full build again.

## Side atlas t1402 against the full build (2026-12-04)
`wt-T1405/data/generated/atlas/t1402` (d0f777f63, the new clone's downloads; 63 min, rc=0, area-cut gate passed, 156
areas) against T1333's full build: one area differs, the Morice reserve: +140.5 m (29,828.4-29,968.9, the gap) and
-6.4 m (29,728.4-29,734.8, the closure again starts at the reserve's corner); now 29,734.8-32,909 m, as live.
build_parity: 0 items added or removed, 5 changed, all the Morice's piece count (sections -9). No region, MU or other
area moves. The rule fired on 225 blocks (national parks 28, ecological reserves 187, Chilkoot 10); every other one
was already joined whole by the band. Picture: the Morice before / after (chat).

## Owner
- [x] 2026-12-04 — (asked in T1333) the binding diff's one loss, the Morice's 141 m: A staging now, fix before prod / B
  fix first / C as built / D hold. → "we dont want to do a staging release from this repo yet. but yes please fix
  morice" (2026-12-04): fix it; no staging release from the new clone yet.

## Acceptance
The Morice closed 29,735-32,909 m as live; the review's creek still one floor around its mark; the side atlas's
closure moves against t1399 read by the owner. Related: T1399, T1392, T1199, T1333. Severity: high (a closure opened).
Size: S. Owner: yes (what moves).
