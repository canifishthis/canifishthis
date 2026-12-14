# T1538 — Atlas build: freeze the garbage collector once the graph is built

Status: PARTIAL — built and proved on light runs (2026-12-14); left (Claude): the full-atlas same-load pair after the release

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1538 | atlas build: gc.freeze() after the graph is built, so full index rebuilds stop paying the collector | PARTIAL | — | a full side build pair (plain vs freeze) through heavy.sh, CPU per step + byte parity; after the 0.12.0 release frees the Mac |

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

## Built (2026-12-14)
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

## Acceptance
Atlas CPU lower in a same-load pair; outputs equal to a build without it. Size: S. Owner: picks it.
