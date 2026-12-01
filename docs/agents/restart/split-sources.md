# Restart: the source-split chat (T1333)

Lead on Opus; sub-agents on disjoint files; heavy jobs through `scripts/heavy.sh`, at most TWO machine-wide (owner
2026-11-30; tell the other live chats before a second; T1296 has lane 2, this chat runs before_pr with both parts on
lane 1); a read-only Opus review before each merge. Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md`.

## State
- Merged: 0-2d (every reader on the per-dataset layout), 3a (one source registry, `pipeline/common/sources.py`; NOTICE
  and `data/LICENSE-ODbL.md` generated), 3b (#513: the app reads `sources.generated.ts`; depth credited OGL-BC; the
  owner's short Sources sentences), 4 (17 files pinned), the water-facts inputs (#495) and the 510 depth vector zips
  (#505) in the layout and pinned (old paths kept as hard links until step 5).
- Fresh-clone proof DONE (2026-12-01): `~/dev/personal/fresh-T1333` at #505's merge, its local `pins.json` without the
  3 old files and `bc.pmtiles`; pins fetched and hash-checked; clim, reach, tiles, facts, deliver built, every
  artifact's vintage agrees; atlas parity vs the 11-29 atlas: 0 removed, +7 lakes (all T1296's). `build --no-tiles`
  cannot finish a first build (deliver reads the tiles' `atlas.meta.json`). KEEP the clone: it becomes the main
  checkout after step 5 and 0.11.0 (ticket Owner).

## Next (none blocks a release)
1. The main checkout's `.git/info/exclude` hides `weller/`, `cwf/`, `bc/parks.json`, `bc/bathymetry_vectors/` until
   that checkout has origin/main's `data/.gitignore`; then drop those lines.
2. 5: old files, old pins, split tool, the orphan guard (pins tied to the files). Message the T1296 chat BEFORE the old
   `data/source/bathymetry_vectors/` goes (its worktrees link it). T1296 adds `bc/lake_depth_slices.gpkg` (pinned on
   its branch). Then the other layout moves, own PRs.
3. 6: refetch upstream, side build, binding diff + `--accept-diff` list to the owner; staging only.
4. Step 3 leftovers: `spots/weather.ts` and `map/src/gaugeDots.ts` credits still typed in their own words.
