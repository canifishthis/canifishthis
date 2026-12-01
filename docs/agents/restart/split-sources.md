# Restart: the source-split chat (T1333)

Lead on Opus; sub-agents on disjoint files (at most 3); heavy jobs in the lead's lane through `scripts/heavy.sh`; a
read-only Opus review before each merge. Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md`.

## State
- Steps 0-2 and 4 merged: every reader opens its layer by its `SOURCE_LAYERS` name (`SOURCE.require`), each file
  pinned on its own; the water facts too (their sources keyed by layout name). The `.gpkg` files are in the MAIN
  checkout's `data/source/<folder>/`, linked into each worktree; sidecars in git. Proved at each step: atlas
  IDENTICAL, no binding changed, tile layers byte-identical.

## Left
3a one source registry (the habitat model to `bc/`), 3b the TypeScript emitter; the fresh-clone proof; 5 removal +
orphan guard (old files deleted only after the proof); 6 the refetch (binding diff + `--accept-diff` to the owner).
