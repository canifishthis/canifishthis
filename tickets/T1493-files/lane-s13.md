# T1493 step 13 — data build speed: design (lane S13, 2026-12-10)

Read only; nothing built or run but a graph unpickle (13.4 s for graph.pkl, 627 MB). Baseline on 12-09
(`data/generated/atlas-timings.tsv`, `build-times.tsv`, `build-logs/`): atlas 2553 s, reach 739-786 s beside tiles
958-993 s, deliver 1026 s (bundle 611-852 s). Critical path: atlas → tiles ∥ reach → deliver, ~95 min.
Three read-only looks (deliver keys, atlas pools, input-hash pickles) plus my own checks; file:line in each row.

## Deliver: what it keys on today

- Each step (bundle, verdicts, status_index, export, answers, card_check, store) is already reused on what it read,
  its imported code included (T522, `pipeline/common/stepcache.py`). Modules per step: bundle 183, answers 160,
  card_check 134, export 128, store 127, verdicts 86, status_index 79 (union 265 = the outer stage key).
- An answers-only code change already costs ~5.5 min, not 22 (answers + card_check + release + runtiming).
- BUT every step's declared inputs are size+mtime stamps of ALL of `data/source` and the atlas dir
  (`deliver/__main__.py:149-166`). Any atlas rebuild, even byte-identical, reruns all seven: the 12-09 log shows
  "declared inputs changed: .../COMPLETE.json" on every step. Only the bundle reads the atlas; the other six read
  the bundle (compared by content).
- The bundle (10-14 min) prints no phase times, so where its time goes is unknown.

## Atlas: why the slow steps are slow

- A process pool is the wrong first move: graph.pkl 627 MB + geometries.pkl 2.07 GB cannot go to 18 spawned workers
  (macOS default) in 48 GB, and every cut mutates the one graph, whose pickled bytes depend on insertion order.
- The big waste is a full scan: `_target_blks` (`splits/anchors.py:58-70`) scans all ~1.08 M blue lines for every
  wsc-scoped split (450 gauge cuts are all wsc-scoped, `gauges/consume/cuts.py:95`, plus ~110 curated), while
  `by_wsc` is already built at `anchors.py:223` and unused. ~560 × 1.08 M × 0.55 µs ≈ 5.5 min a call, and
  `resolve_split_defs` runs twice (`build.py:938` in the T1242 loop step, `build.py:1195` in curated splits). Each
  call also re-reads gpkg layers (parks layer read 10 times).
- Ids are minted from content (`blk:measure`, `sectionizer.py:817`), so read-only judgement passes (braid sweeps,
  item pins, the area-cut gate) can be split and joined in input order byte-identically.

## The ideas (minutes = wall on a full build; parity risk = could the output differ)

| id | idea | saves | parity risk | size |
|---|---|---|---|---|
| A1 | split targets by the existing `by_wsc` / a `by_gnis` index; mu/area polygons read once for both calls | 8-11 min | low (same lists, same order) | ~30 lines |
| A2 | coast cuts: build blue lines only for coastal/tidal blks, one shared View | 1.5-2.5 | low | small-med |
| A3 | keep graph indexes current instead of rebuilding per call (`split_graph_at`, closure setup, length-cap Views) | 1-2 | low | medium |
| A4 | load fids vectorised (endpoints only, not every coordinate); lakes layer read once, not 3× | 1.5-2 | low | small-med |
| A5 | area-cut gate (read-only, 96 s) in a forked child beside the later steps | ~1.5 | low | small |
| A6 | fork pool (4-6 workers) for braid sweeps + item pins, joined in input order | 3-6 | medium (fork + GDAL threads on macOS, memory) | medium |
| D1 | phase timers inside the bundle: measure first, then cache a phase with narrow inputs (clim/gauges likeliest) | 0 now; unknown after | none | ~20 lines |
| D2 | the six steps after the bundle drop the atlas/source stamps they never read | up to 7 when the bundle comes out the same | low | ~10 lines + test fakes |
| D3 | the bundle keys the atlas/source by content hash, not mtime | up to ~12 more on a byte-identical atlas | lowest (stricter) | medium |
| P1 | cache the atlas state after the prune (load, graph, waters, prunes: 585 s) keyed on exactly its inputs + code | 8-9 on a cuts/area/later edit, 0 on an added_streams/name_variants edit | medium (a missed input = a stale graph; needs a key test) | 150-250 lines |

Not recommended: a pool for the mutating cuts (memory, order); caching `release` (it holds the size gate and the
identity); pooling closure area cuts per polygon (each polygon's cuts feed the next). Tiles' Python export (485 s)
was not looked at: a later item if wanted.

Expected: A1-A5 take the atlas from ~43 to ~28-30 min on every full build; with A6 ~25. D2+D3 matter for a rebuild
whose atlas did not change (a code-only release dry-run: ~22 → ~2 min of deliver). P1 matters for curated-cut edits.

## How each is proved (AGENTS 17, 19)

Baseline: one atlas built beside live from current main (`--side`), before any change (the live atlas reads
NEEDS REBUILDING, so live is no baseline). Each change: a side build from the same inputs, then `build_parity.py`
(registry fingerprint) AND a sha256 of every file in the build dir (graph.pkl, geometries.pkl, every sidecar): all
equal. Deliver changes: deliver run twice (cold, then after a touch) with identical release bytes. All through
`scripts/heavy.sh`, overnight when the 0.12.1 UI chat runs no heavy job; stage times from `build --status` and
atlas-timings.tsv before and after.

## Owner pick

Owner 2026-12-10 20:52, question dialog: "Low-risk set (Recommended)": A1-A5 + D1-D3. Not A6 (pool), not P1
(early-state cache). Build order: baseline side build, then A1, A4, A2, A3, A5, D1, D2, D3, each proved.

## Results (2026-12-11 overnight, branch perf/T1493-atlas-speed)

Built: A1, A4 (two ends only), D1-D3, plus what the profiles found: reach (border mouths once per walk, frozen
kind/name maps, set-difference limits), tiles (tippecanoe passes 4 at a time, the layer tail read before parsing,
`_metres`/`_to4326` on arrays), atlas (`apply_rehomes` edge index, `drawn_banks_many`, `mark_inside_areas` flags
batched, coordinates read as one array, item pins in 4 threads, `node_with` for node replace), bundle (rule sections
read a rule at a time, access cut in 4 threads with sums kept in file order). Not built: A2, A3, A5 (the code
recorder would be inherited by a forked child; ~2 min), A6/P1 (not picked). Tried and dropped: chunked endpoints
(FWA streams are all MultiLineString Z: no gain).

Parity, final candidate (`build --atlas --side data/generated/side-s13-final` from the branch head) against the
baseline from main b975dfeee (side-s13-base), same inputs:

| Stage | Files | Result |
|---|---|---|
| atlas | 38 | 36 sha256-equal; graph.pkl equal by content (1,953,849 nodes, 1,539,021 edges, adjacency, river unit gains: the repo's own rule); small_loops.json equal but for the checkout path |
| clim, facts | 3 | sha256-equal |
| reach | 15 | sha256-equal (report.json minus `seconds`) |
| tiles | 38 | sha256-equal incl. atlas.pmtiles and the tile keys (tiles dir seeded with the baseline's, so both read the same parent key table) |
| deliver | 861 | 860 equal, release `r-376ee7303bef` the same; bundle.sqlite equal in every SQL row but `meta.build` (the side dir's path) |

Times (wall / CPU = user+sys of the stage's process tree):

| Stage | Baseline (load 11-29) | Final (quieter machine) |
|---|---|---|
| atlas | 87m39s | 45m07s / 38m12s |
| clim | 0m31s | 0m30s |
| facts | 4m26s | 2m14s |
| reach | 24m50s | 11m32s / 11m27s |
| tiles | 32m17s | 11m48s / 24m11s (depth lines reused, see below) |
| deliver | 25m34s | 17m03s / 22m03s |
| total | 170m40s | 85m47s |

The baseline ran under another chat's load, so its wall times run high. The fair atlas pair ran side by side on the same machine, at the same time:
main's atlas took 85m27s wall, 68.5 min CPU (`/usr/bin/time`); the branch atlas took 53m05s wall, 42m15s CPU: 38 % less CPU.
The final's tiles reused the baseline's placed depth lines (a side dir otherwise rebuilds them; a live build reuses
its own), so its tiles wall is lower than a fresh side build's (31m11s in the first branch run, CPU 40m18s across 4
parallel passes). D3: an atlas byte-identical by content now reuses clim, facts, reach and tiles (seen in run 2).

Next, each needs the owner's word (a process pool, as A6): the trout and card checks of `card_check` (~4 min) and
`answers` split across processes; the per-zoom tile prep (layer copy + stream smoothing, ~6 min) in processes; A6
for the braid sweeps. Second review (Opus): no blockers; nits fixed or recorded in the PR.

## A5 (owner 2026-12-11, after #817: "A5 only")

The question offered deliver/tiles process pools, all pools incl. A6, stop, or A5. The owner picked A5 only: no
process pools.

A5: the area-cut gate (read-only, ~2 min) runs in a forked child (`pipeline/atlas/forked.py`). The child starts
after membership, beside management units, the registry and MU sets, and is joined before `write_graph`. Its
inputs are read in the parent; its words print and its SystemExit raises at the join, so a failed gate still leaves no
graph.pkl. A child that ends any other way (another exception, a signal): the parent runs the gate itself. The child
leaves by `os._exit`, because the parent's atexit hook removes the recorder's trace directory.

Proof (`side-s13-a5`, atlas from 8e7469ad2 against side-s13-base): 36 of 38 files sha256-equal, including
area_cut_gate.json. graph.pkl is equal by content. small_loops.json is equal but for the checkout path. The code
record (`graph.pkl.meta.json` `code`) loses nothing. Config and packages are equal. The modules are base's 109 plus
`forked.py` and `reach/water_kind.py` (which `extent.py` imports since #817). The hashes differ only for files #817
or A5 changed. The gate's step time went from 122-145 s to 0.4 s. Atlas CPU was 2216 s (user+sys), against 4112 s for main b975dfeee.

Second review (Opus) found four problems; f79c58938 fixes three of them:
- **Memory:** the child copies the pages the gate touches (reference counts). The garbage collector is now frozen at
  the fork until the join, so no collection pass adds copies. Group peak (heavy.sh samples): 29-30 GB with the child,
  25 GB without; the limit is 48 GB.
- **A build that fails before the join:** the child is killed and reaped, so it does not outlive the build or write
  into a dead build's out folder.
- **A hung child:** the join waits at most 30 minutes, then kills the child and runs the gate in place.
- **Not fixed, a known change:** when the gate fails, a few files (`close_pairs.json`, the MU fallback file,
  `registry.json`, the section handles) are now written before the build stops. graph.pkl and COMPLETE.json are still
  not written, so a failed build still cannot be promoted.

Proof again (`side-s13-a5r`, atlas from f79c58938 against side-s13-base): 36 of 38 files sha256-equal, graph.pkl
equal by content, small_loops.json equal but for the path. The code record has the same counts as 8e7469ad2. Gate
step 0.6 s. Atlas 46m37 real, CPU 2564 s.
