# Restart: the source-split and repo-move chat (T1333, then T1382)

Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md` (## Owner holds every answer).
Heavy jobs only through `scripts/heavy.sh`; a read-only review agent before each merge.

## Where things are (2026-12-03, night)
- THE NEW CHECKOUT is `~/dev/personal/canifishthis`: a fresh clone (owner 12-03: "A. Re-clone, same repo"), on main,
  hooks, its own `.venv`, app installed. Run it in a clean env: `env -u VIRTUAL_ENV` and a PATH without the old
  checkout's `.venv` (the old one leaks in from a shell started there).
- The OLD checkout `~/dev/personal/BC-freshwater-fishing-regulations` stays until the new clone is proven (owner 12-03:
  "We want to make sure new one is good before deleting old one too"): every source compared, a full build there with
  its binding diff read by him, and the full gate passing there. Then ask him. `fresh-T1333` is deleted.
- T1383 (#547) merged: `data/fetch_data.py` fetches every upstream source (`bc.pmtiles` from Protomaps, the depth zips
  as `bathymetry_vectors`); the synopsis extraction and row boxes are in git (`data/curated/regulations/`); the basemap
  is built, not pinned. T1388 (#550) filed: explore proving the full build on GitHub.
- Step 6 refetch, done in the new clone and compared with the old checkout's files (scripts and results in the chat's
  scratchpad, gone after a reboot; the summary is here):
  - Same content: the FWA layers (streams 4.9 M rows; `watershed_groups` gained 4 columns AREA_HA, FEATURE_CODE,
    GEOMETRY_Area, GEOMETRY_Length), coast, tidal_boundary, fishways, fwa_obstructions. Not refetched (byte-equal,
    copied): HYDAT (the owner's run), weller thermalscapes.
  - Same data, new bytes: the WFS layers' per-request `id`/OBJECTID and coordinate rounding (every geometry within
    1 cm): fishery_management_areas, national_parks, wildlife_management_units, fiss_obstacles, pscis_crossings,
    lake_surveys, lake_depth_slices, bathymetry_sheet_footprints.
  - Real upstream changes, small: dams 2490 -> 2485; historic_sites 5696 -> 5708 (UTM_NORTHING REAL -> MEDIUMINT);
    wildlife_management_areas 35 -> 36; fish_observations ~16k ids renumbered, 120 life stages; a few edits in
    provincial_parks, rec_sites, bc/parks.json; OSM waterfalls +28, access points +11/-4, 21 aboriginal_lands and 12
    restricted_access_areas outlines; parcels_by_owner_type outlines; `bc.pmtiles` a newer Protomaps build.
  - habitat_access, a real model update: barriers salmon 172066 -> 172049, steelhead 143210 -> 143151; crossings
    525540 -> 525645 (~22k edited); model_access 4272395 -> 4272444 (~83k of 4.27 M edited); 386 observations edited.
  - Depth zips: the Province's FIDQ server (a100.gov.bc.ca/pub/fidq) timed out all day; the 510 zips were copied from
    the old checkout (owner 12-03: "move over the depth map then check fetch later"), every hash equal. Still owed:
    `fetch_data.py --layers bathymetry_vectors` when it answers, compared with these copies.

- Step 6 build (12-03 night): basemap built twice = same bytes (`basemap-bde434178b47`; T1383 holds); live reach run
  copied to `data/generated/release/baseline/`. The full build STOPPED at the atlas: park-outline rounding moved closed
  water where an edge is drawn on a river; cause, proof, fix: `tickets/T1392-water-on-a-closure-edge-is-edge-water.md`
  (worktree `~/dev/personal/wt-T1392`). Old sources + main's code = live atlas exactly: the new clone's code is good.
- T1392 (12-03 late): the side atlas found a second bug (one point sided a whole line; fixed 2df23c424); side atlas B
  (fix + new sources + both edge rows out, `wt-T1392/data/generated/atlas/t1392b`) passes the gate; the owner accepted
  the closure moves and both rows' removal from pictures. `wt-T1392` has the new clone's untracked `data/source` files
  linked in and 27 refetched `*.source.json` copied over (restore with `git checkout -- data/source` before before_pr).
- Found by B, for step 3 below: non-closure areas (regions, indigenous lands, parks, WMAs) move by km against live with
  the new sources; cause not found yet (T1392 ticket, Findings). Read it before the binding diff goes to the owner.
- Scratch, ask before deleting: worktrees `~/dev/personal/wt-T1333-x1`, `-x2` (x2's curated edit is scratch), the
  failed `full_next`, `wt-T1392`'s side atlases `t1392` (failed) and `t1392b`. The refetch's `*.source.json` stay uncommitted until the pins. FIDQ still down (12-03 17:19).
  Long jobs: Mac on power, lid open (the side atlases slept 2 h).

## Next, in `~/dev/personal/canifishthis`
1. T1392: restore the copied sidecars in `wt-T1392`; an independent read-only review; `before_pr.sh`; PR; merge.
2. The FULL build in the new clone after T1392 merges (basemap B is released): `python -m pipeline build --atlas
   --promote --hold-latest`, `env PYTHONPATH=.`, through `scripts/heavy.sh`.
3. Compare with the live release (`data/release/LATEST`): `pipeline/tools/audit/build_parity.py`; the binding diff and
   `--accept-diff` list from `python -m pipeline release --staging --dry-run` (baseline is on disk) go to the owner.
4. After he reads it: pin the refetched files (`source_pins pin`, uploads to the build bucket; commit the sidecars with
   the pins), `bc.pmtiles` hash-keyed (drop its `URL_NOT_BY_SHA` exception and the bootstrap caveat); the full gate
   (`scripts/before_pr.sh`). Staging only; production is his.
5. Retry `fetch_data.py --layers bathymetry_vectors` into scratch and compare with the copied zips.
6. Ask him about deleting the old checkout (and the scratch worktrees). Update `docs/repo-move/OUTSIDE-GIT.md`,
   `docs/runbooks/fresh-machine.md`, this page.
7. T1382: the loose `data/source/` files into publisher folders, ONE PR, after step 6 (owner 12-03).
8. Claude memory lives under `~/.claude/projects/<path with dashes>/memory/`; a note written under one checkout's
   path is copied to the other's by hand.
