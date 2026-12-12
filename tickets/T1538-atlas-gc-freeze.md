# T1538 — Atlas build: freeze the garbage collector once the graph is built

Status: OPEN — waits for the owner's pick (a new speed item, not on the T1530 list)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1538 | atlas build: gc.freeze() after the graph is built, so full index rebuilds stop paying the collector | OPEN | — | owner pick; then measure, build beside live with byte parity |

Source: T1530 atlas lane, 2026-12-11. On the full graph (1.95 M nodes, 1.54 M edges) `_rebuild_adj` took 12-21 s
with the collector on and 3.1 s with it off; `_stream_nids_by_blk` 2.4-2.9 s against 0.94 s. Every allocation-heavy
step after the graph exists likely pays the same tax. Freezing moves the graph's objects out of the collector's
generations; it cannot change any output.

## Work
1. Measure: one atlas build with `gc.freeze()` (and, to compare, a raised gen-2 threshold) after blk-chains+graph;
   CPU per step from summary.txt against a same-load plain run.
2. If it pays: build beside live (`--side`), graph.pkl equal by content, every other file by sha256.
3. Check the forked children (A5 area cuts already freeze before fork) still behave.

## Acceptance
Atlas CPU lower in a same-load pair; outputs equal to a build without it. Size: S. Owner: picks it.
