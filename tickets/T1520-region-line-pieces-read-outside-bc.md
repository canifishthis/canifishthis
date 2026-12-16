# T1520 — short pieces across a region line read "outside B.C."

Status: DONE — the fix rode the live data r-b533cb47afd5 (1.0.0)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1520 | a 5-7 m piece across a region line is held by no region and stamped `out_of_bc` | DONE | 72bd6d362, f5e3f867a | — |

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

## Done (1.0.1 lane C, 2026-12-16)
- The fix (72bd6d362, f5e3f867a, 2026-12-10) is in the live data r-b533cb47afd5: its atlas was rebuilt 2026-12-15
  (`atlas/full/COMPLETE.json`), after the fix.
- None of the three pieces (356251607:0, 360559326:1436, 356400308:0; handles 204761, 950815, 334357) is in the
  bundle's `outside_bc` (1,028 rows).
- `test_no_slivers.py::test_no_strip_inside_bc_reads_as_outside` passes on it (`-m slow`, through heavy.sh, 15 s).
