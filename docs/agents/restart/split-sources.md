# Restart: the source-split and repo-move chat (T1333, then T1382)

Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md` (## Owner holds every answer).
Heavy jobs only through `scripts/heavy.sh`, at most two on the machine; a read-only review agent before each merge.

## Where things are (2026-12-03)
- THE NEW CHECKOUT is `~/dev/personal/canifishthis`: a fresh clone of canifishthis/canifishthis (owner 12-03: "A.
  Re-clone, same repo", git's default folder name). Hooks, a fresh `.venv` and the app install are done
  (`bootstrap.sh --setup-only`). Copied in as APFS clones (`cp -c`) and checked: every pinned source file (542, every
  hash equal to `pins.json`), the live release (LATEST, its tiles and basemap), `data/sourcemaps/`, the pinned MapLibre
  build, `fixtures-full/`, the feeds run tokens, the debug keystore, `app/dist/*/last-*`, `CLAUDE.md`, `.claude/`
  settings and skills, `.rtk/`. NOT copied: old releases, `data/generated/` (rebuilt there), `.env` (dead keys),
  old branches.
- The OLD checkout `~/dev/personal/BC-freshwater-fishing-regulations` is still on disk; keep it until the owner says.
  `~/dev/personal/fresh-T1333` (36 GB, the 12-01 proof clone) goes at the swap, on his word.
- Step 5 done: #543 (old names out of the code, the pins orphan guard). The 29 old worktrees and the old side-build
  folders are gone (owner 12-03); their branches are kept (the 4 T1317 test-bed commits and T1352's 15a890f04 are on
  branches only, not on main).

## Next, in `~/dev/personal/canifishthis`
1. `git pull`, then `.venv/bin/python -m pipeline.tools.source_pins check` (must say every file ok).
2. Step 6, the clean fresh state: `scripts/heavy.sh refetch 30 -- env PYTHONPATH=. .venv/bin/python data/fetch_data.py`
   (every dataset, about 55 min). Since T1383 that one command fetches every upstream source: `bc.pmtiles` from
   Protomaps' latest build, the depth zips. Not refetched: HYDAT (AGENTS 64, the owner's run). Pin the new `bc.pmtiles`
   hash-keyed (its pin has no bucket copy until then; drop its `URL_NOT_BY_SHA` exception).
   Then a FULL build in the new clone (no atlas there yet; that build is also the fresh-clone proof), compared with
   the live release: `build_parity.py`, the per-rule binding diff (AGENTS 63) and the release's `--accept-diff` list
   go to the owner. Pin the refetched files (`source_pins pin`, uploads to the build bucket) only after he reads the
   diff. Staging only; production is his.
3. Update `docs/repo-move/OUTSIDE-GIT.md` (its 11-25 tables are superseded), `docs/runbooks/fresh-machine.md`, this page.
4. T1382: the 25 loose `data/source/` files into publisher folders, ONE PR, after step 6 (owner 12-03).
5. Claude memory lives under `~/.claude/projects/<path with dashes>/memory/`; the new path's folder was seeded with a
   copy on 12-03. A note written in an old-path chat after that needs copying by hand.
