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
