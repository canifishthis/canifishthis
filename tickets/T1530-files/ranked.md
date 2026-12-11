# T1530 — what is left after step 13, ranked (2026-12-11)

Profile: one full side build of main 1c32ddc32 (`side-t1530-base`), every stage process under cProfile. Profiled
wall / CPU: atlas 52m19s / 50m40s, reach 45m34s / 29m45s, facts 12m17s / 4m30s, tiles 25m20s / 33m37s, deliver
34m41s / 38m53s. cProfile inflates code with many tiny calls (reach most: ~2.6x), so savings below are scaled to
step 13's unprofiled times (atlas ~46 min, reach ~11.5, tiles ~12-31, deliver ~17) and are ESTIMATES until built.

## No pool (algorithm work: same process, same order, ~no extra memory)

| # | where | what | profiled | est. saves (unprofiled) | parity risk |
|---|---|---|---|---|---|
| N1 | atlas cuts | keep the graph indexes current instead of rebuilding them: `split_graph_at` rebuilds adjacency + per-blk node lists on each of 15 calls (~170 s), `braid_sweep` re-indexes on 11 setups + 6 adjacency rebuilds (~150 s) (A3 of step 13) | ~320 s | 3-5 min | low-med (a test asserts the kept index equals a rebuild) |
| N2 | deliver card_check | 4.7 M `can_keep` calls fan out to 270 M cheap `_applies` tests: memo `can_keep` per (fish, place kind) where inputs repeat (repeat rate to measure first) | ~110 s of 397 | 0.5-2 min (uncertain) | low (pure function, memo) |
| N3 | reach | `_waters` / `lower_bound_cuts` walk every section of huge reaches (680 M lookups); memo by section set, and lower bounds as a set intersection | ~500 s | 1.5-3 min | low |
| N4 | atlas coast | blue lines only for coastal/tidal blks, one shared view (A2 of step 13); `graph_lines` 128 s, clean-cut `on_edge` 128 s | ~260 s | 1.5-2.5 min | low |
| N5 | atlas load | `apply_to_fids`: one bulk spatial query instead of 4.7 M single ones (80 s); `_fwa_node_for_measure`: an index instead of a scan (288 calls, 75 s) | ~155 s | 1.5-2 min | low |
| N6 | deliver release | `water_digests.law` (already memoized per frame) walks 49 k frames recursively, 209 M calls: strip the words in one pass while hashing | ~80 s | ~0.5 min | low |
| N7 | tiles | stream export: 304 M `round` calls + per-ring projection (`ring`, `_to4326`) on arrays | ~250 s | 1-2 min | low (same floats, proved as in s13) |

All seven: roughly 10-17 min of CPU off a full build (atlas ~7-10, reach ~1.5-3, deliver ~1-2.5, tiles ~1-2).

## Needs a process pool (a new opening: owner's word first)

| # | where | what | est. saves (wall) | memory cost | risk |
|---|---|---|---|---|---|
| P1 | deliver | `card_check` trout + card checks and `answers` split across 4 forked processes, joined in order | 3-5 min | +4-8 GB at peak (deliver peaks 8.6 GB) | low-med (order of output; fork after load) |
| P2 | deliver bundle | gauges + clim (223 s) in a forked child beside access + rules (as A5 did for the area-cut gate) | ~3.5 min | +3-5 GB | low |
| P3 | tiles | per-zoom prep (`_inputs` 137 s, smoothing 89 s, layer copy 121 s profiled) in 4 processes | 3-5 min | +2-4 GB (tiles peaks 5.2 GB) | low |
| P4 | atlas | braid sweeps + area-cut judging in 4-6 forked workers (A6) | 3-6 min | +10-20 GB (graph pages copied as refcounts touch them; one fork in A5 cost ~5 GB) | medium (48 GB machine; GDAL + fork on macOS) |

A pool spends more total CPU (start-up, copies) to cut wall time; the no-pool items cut both.
