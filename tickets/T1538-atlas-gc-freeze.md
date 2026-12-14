# T1538 — Atlas build: freeze the garbage collector once the graph is built

Status: DROPPED — 2026-12-14, owner: a full pair gave CPU −2.4 % for +1.2 GB peak; not worth it (the code never merged; #911 records the result)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1538 | atlas build: gc.freeze() after the graph is built, so full index rebuilds stop paying the collector | DROPPED | — | — (built on 7ef1edd5b, not merged: gain too small for the memory) |

Source: T1530 atlas lane, 2026-12-11. On the full graph (1.95 M nodes, 1.54 M edges) `_rebuild_adj` took 12-21 s
with the collector on and 3.1 s with it off; `_stream_nids_by_blk` 2.4-2.9 s against 0.94 s. Every allocation-heavy
step after the graph exists likely pays the same tax. Freezing moves the graph's objects out of the collector's
generations; it cannot change any output.

## Work
1. Measure: one atlas build with `gc.freeze()` (and, to compare, a raised gen-2 threshold) after blk-chains+graph;
   CPU per step from summary.txt against a same-load plain run.
2. If it pays: build beside live (`--side`), graph.pkl equal by content, every other file by sha256.
3. Check the forked children (A5 area cuts already freeze before fork) still behave.

## Owner
- [x] 2026-12-14 — picked: "Implement ticket T1538 ... Time it before and after with light local runs only".
- [x] 2026-12-14 — "yes run the full atlas pair through heavy.sh".
- [x] 2026-12-14 — merge or drop, after the full pair: "that sounds not worth it?" Dropped; the code is taken out of #911, which merges the result only.

## Built, then dropped (2026-12-14; the code is on 7ef1edd5b, never merged)
`atlas/build.py` `_freeze_gc()`: after `build_graph`, one `gc.collect()` then `gc.freeze()`; `main` unfreezes at its end
and on a failure (`FREEZE_GC = False` gives the build before T1538). `atlas/forked.py`: the A5 child unfreezes at
`join`/`cancel` only a freeze it made itself, so the build's freeze holds through the area-cut gate's join.
Tests: `test_atlas_gc_freeze.py` (frozen from the graph to the last write, unfrozen after a failure), `test_forked.py`.

## Light timings (2026-12-14, through heavy.sh; the 0.12.0 rc.3 job was running beside them)
- **Chehalis bbox build** (module docstring's bbox; one job, plain → freeze → thresh → plain → freeze; CPU = user+sys):
  the first pair was skewed by cold file reads (plain 55.8 s, freeze 46.3 s). On warm files: plain 40.6 s, freeze
  39.3 s (−3 %), raised gen-2 threshold (700, 10, 1000) 42.5 s; peak 4.85 GB in all three. Its graph is tiny
  (0.1 s to build; 35 of 40 s are coast cuts), so this run proves no harm, not the full-build gain.
- **Parity of those builds:** graph.pkl, geometries.pkl, registry and every other file are sha256-equal, except
  times (`build_ts`, `COMPLETE.json` `at`, summary.txt step times) and area_catalog.gpkg's header, whose table
  rows are equal; `build_parity` IDENTICAL (3,608 items, 3,536 sections, 21 boundaries).
- **`sectionizer._rebuild_adj` on a synthetic heap of the full graph's size** (1,953,849 nodes, 1,539,021 edges,
  3 calls each, CPU s): plain 1.63 1.31 1.29 / 1.63 1.27 1.25; freeze 1.15 1.18 1.17 / 1.16 1.16 1.16; thresh
  0.91 0.89 1.24. The synthetic nodes carry far fewer objects than the real graph (its geometries and fids), so
  T1530's 12-21 s → 3.1 s on the real graph is the better guide to the size of the gain.

## Full-atlas pair (2026-12-14, one heavy.sh job: plain then freeze, `--full`, other jobs on the Mac)
| | plain | freeze | |
|---|---|---|---|
| atlas CPU (user+sys) | 1417.1 s | 1382.7 s | −34 s (−2.4 %) |
| wall | 1451.4 s | 1389.4 s | −62 s |
| peak RSS | 17.40 GB | 18.64 GB | +1.24 GB |
| steps before the freeze (load, graph) | 461.7 s | 474.7 s | +13 s (load noise: nothing changed there) |
| steps after the freeze | 971.5 s | 899.1 s | −72 s (−7.5 %) |

Largest step moves after the freeze: management units 124 → 66 s, area membership 77 → 61 s, braid prune 40 → 25 s;
but blanket area splits 101 → 125 s and coast cuts 174 → 198 s. One pair under changing load, so read it as a
few percent, not T1530's 4-6x (that was measured under cProfile, which inflates the collector's share).
**Parity:** graph.pkl equal by content (nodes 1,954,398, edges 1,539,570, up_adj, down_adj, river unit gains, in
order); area_catalog.gpkg rows equal; the other 32 files sha256-equal; only `build_ts`, `COMPLETE.json` `at` and
summary.txt's seconds differ; `build_parity` IDENTICAL (4,601,920 sections, 11,588 boundaries).

## Acceptance
Atlas CPU lower in a same-load pair; outputs equal to a build without it. Size: S. Owner: picks it.
