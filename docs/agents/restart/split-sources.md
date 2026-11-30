# Restart: the source-split chat (T1333)

Lead on Opus; step-2 reader stages go to sub-agents on disjoint files (at most 3), heavy jobs stay in the lead's
lane, one at a time through `scripts/heavy.sh`. A second read-only Opus agent reviews every diff before it merges
(owner's words + the code, mutation-testing the guards in a scratch worktree). Work in `~/dev/personal/wt-T1333` (a
worktree of `origin/main`; `.venv` is a link to the main checkout's, `app/node_modules` installed), never the main
checkout. The plan, the owner's answers and the step rows are `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md`.

## The contract (step 0)

- `pipeline/common/curated.py`: one `Source` field per file (`fwa/`, `bc/`, `osm/`, `parcelmap/`, `dfo/`),
  `SOURCE_LAYERS` (layer -> field), `SOURCE.layer(name)` and `SOURCE.require(name)` (a reader's: raises on a missing
  file or layer, naming the fetch command).
- `data/fetch_data.py` `datasets()`: one entry per layer, keyed by its name, with `dest` and `licence`
  (`pipeline/common/licence.py` `source_licence`). The guards: `pipeline/tests/test_source_layout.py`.
- Layer names were made consistent (owner 2026-11-30); the old -> new table is in the ticket and in
  `pipeline/tools/split_source_gpkg.py` `RENAMES`.

## Step 1 (the copy, done 2026-11-30)

`python -m pipeline.tools.split_source_gpkg` (through `scripts/heavy.sh`) copied all 24 layers out of the old files,
each proved identical (rows, columns, spatial index). The new `.gpkg` files live in the MAIN checkout's
`data/source/<folder>/`; a worktree links each one (`ln -s`), its `.source.json` sidecars are in git. The old files
stay until step 5.

## Left, in order

1. Step 2 a-e: the readers move to `SOURCE.require` (the reader list is PR #452's description); each stage proves a
   side build's parity against live (`pipeline/tools/audit/build_parity.py`), identical per-rule bindings and equal
   tile layers. Stage 2a also renames the `area_closures.json` `layer` names (back up first, diff after).
2. Step 3 credits, step 4 pins (the upload needs the owner's yes), step 5 removal + the orphan guard, step 6 the
   fresh refetch (its binding diff to the owner first).

## Neighbours

T1332 (water facts, main checkout, `feat/T1332-water-facts`) rebases onto step 0 and moves its sources to this
layout. Message its lead when step 0 merges, and before touching `pipeline/build.py` `sources()` /
`deliver_sources`, NOTICE or `licences.ts` (it edits them too).
