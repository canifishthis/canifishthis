# Restart: the source-split chat (T1333)

Lead on Opus; sub-agents on disjoint files (at most 3); heavy jobs in the lead's lane through `scripts/heavy.sh`; a
read-only Opus review before each merge. Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md`.

## State

- Step 0 (the contract: `curated.SOURCE_LAYERS`, `SOURCE.require`, `fetch_data.datasets()`) merged.
- Step 1: `pipeline/tools/split_source_gpkg.py` copied all 24 layers, proved identical (rows, columns, index,
  metadata). The `.gpkg` files live in the MAIN checkout's `data/source/<folder>/`; a worktree links each one; their
  `.source.json` sidecars are in git. The old files stay until step 5.
- Step 2: each stage on its own branch `refactor/T1333-2{a,b,c,d}-*` (worktrees `wt-T1333-2a`..`-2d`), all merged for
  the combined proof on `refactor/T1333-2-integration` (`wt-T1333-int`, never pushed; 2e is its own commits there).
  2a proved: atlas parity IDENTICAL, `reach.binding_diff` no binding changed. PRs go in order 2a, 2b, 2c, 2d, 2e.

## Left, in order

2b tiles, 2c bathymetry/gauges/runtiming, 2d regs + audit tools (the habitat model moves to `bc/`), 2e the mini
release and tests; 3 credits; 4 pins (the upload needs the owner's yes); 5 removal + the orphan guard; 6 the refetch
(its binding diff to the owner first). T1332 (main checkout) wants a word before `pipeline/build.py` `sources()` /
`deliver_sources`, NOTICE or `licences.ts` change.
