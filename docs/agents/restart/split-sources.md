# Restart: the source-split chat (T1333)

Lead on Opus; sub-agents on disjoint files (at most 3); heavy jobs in the lead's lane through `scripts/heavy.sh`; a
read-only Opus review before each merge. Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md`.

## State
- Steps 0-1 merged: `SOURCE_LAYERS`, `SOURCE.require`, `fetch_data.datasets()`; all 24 layers copied, proved identical.
  The `.gpkg` files are in the MAIN checkout's `data/source/<folder>/`, linked into each worktree; sidecars in git.
- Step 2: a branch per stage, `refactor/T1333-2{a,b,c,d}-*` (worktrees `wt-T1333-2a`..`-2d`), all merged on
  `refactor/T1333-2-integration` (`wt-T1333-int`, never pushed; 2e's commits live there). Proved: atlas IDENTICAL,
  no binding changed, all 23 tile layers byte-identical. PRs in order 2a, then 2b, 2c, 2d, 2e.

## Left
2b-2e PRs; the habitat model to `bc/` after T1332 merges; 3 credits; 4 pins (upload needs the owner's yes); 5 removal +
orphan guard; 6 the refetch (binding diff to the owner first). Tell T1332 before `build.py` / NOTICE / `licences.ts`.
