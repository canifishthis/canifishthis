# T1520 — short pieces across a region line read "outside B.C."

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1520 | a 5-7 m piece across a region line is held by no region and stamped `out_of_bc` | OPEN | (this PR: `regions.unheld_claim`, `border._claim_unheld_pieces`) | the next data release carries it (atlas rebuild) and its binding diff; then `test_no_slivers` goes green |

Source: T1493 lane K, 2026-12-10, from the release slow tier's first run on r-5fdc1a49235d (0.12.0, staging and
Play internal). `test_no_slivers::test_no_strip_inside_bc_reads_as_outside` names three pieces:
356251607:0 (5.5 m, on the Region 3 – Region 5 line), 360559326:1436 (5.1 m, Region 5 – Region 6) and 356400308:0
(7.4 m, 1.3 m inside the B.C. outline). None has a region in `in_areas`; all are `out_of_bc` and in the bundle's
`outside_bc`. An angler who taps one reads "outside B.C." and gets no rules for water inside B.C.

Cause: a region holds a line piece only when more than `SLIVER_M` (5 m) of it lies inside the region
(`registry/regions.py` `holds`, T183). A piece of 5-7 m across a region line has under 5 m on each side, so no
region holds it. `border.mark_regionless` then stamps every node in no region `out_of_bc` (T679 #1).

## Spec

1. A stream piece whose midpoint lies inside the B.C. outline and that no region holds goes to the region that
   holds the most of its length (ties: every tied region). It is never regionless and never `out_of_bc` for that
   reason.
2. Only a piece outside the outline (midpoint, `mark_out_of_bc`) or with no region overlap at all stays out of B.C.
3. T183 stands for every piece that some region does hold: a piece a metre over a line still does not take the
   second region's rules.
4. Tests: the three pieces above as cases (two halves of a line under 5 m each; a piece by the outline), and one
   that is truly outside the outline: it stays regionless and `out_of_bc`.
5. No data is rebuilt here. The next data release carries the fix. Its binding diff (AGENTS 63) should show only
   these pieces moving from outside B.C. into a region.
