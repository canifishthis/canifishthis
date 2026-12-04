# Restart: the source-split and repo-move chat (T1333, then T1382)

Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md` (## Owner holds every answer).
Heavy jobs only through `scripts/heavy.sh`; a read-only review agent before each merge.

## Where things are (2026-12-04)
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
- Step 6 build (12-03): basemap twice = same bytes (`basemap-bde434178b47`); live reach run in
  `data/generated/release/baseline/`; old sources + main's code = live atlas. New downloads move areas by rounding:
  closures fixed by T1392, membership by T1399 (its Findings: numbers, real upstream edits).
- Scratch, ask before deleting: worktrees `~/dev/personal/wt-T1333-x1`, `-x2` (x2's curated edit is scratch), the
  failed `full_next`, `wt-T1392`'s side atlases `t1392` (failed) and `t1392b`. The refetch's `*.source.json` stay uncommitted until the pins.
  FIDQ still down (12-03 17:19). Long jobs: Mac on power, lid open (the side atlases slept 2 h).

## Next, in `~/dev/personal/canifishthis`
1-2. T1392 (#572) and T1399 (#573, owner 12-04: "A. Go, as built"; RULINGS Z17) merged. T1399's side atlas `t1399` vs
   live: nothing unexplained; a run along a line at a piece's end counts (Z4). Scratch, ask before deleting:
   `wt-T1399` (on `docs/T1399-done`) and its side atlas `t1399`; `wt-T1405` (side atlases `t1402`, `t1402b`) and the
   unpushed local branch `fix/T1402-mark-seeds-with-inside-water` (superseded by T1405).
3. The FULL build (`python -m pipeline build --atlas --promote --hold-latest` via `scripts/heavy.sh`). A new clone
   lacks `data/generated/inseason/resolved.json`, `inseason/feed/`, `regs/dfo_salmon/`: copied (OUTSIDE-GIT, step 7).
4. Binding diff read 12-04 (T1333 ## Owner): DFO snapshot kept, 0.12.0, the Morice loss fixed by T1405 (#578). Full
   build again = `t1402b`; its diff = his minus the Morice; DFO dry-run: no change. He accepted it; NO staging release
   until he says. Left for the release: the 7 stale taps fixtures (Fraser x15, West Road x27; `taps.py`).
5. He said go (12-04: pins are not a release): pin the refetched files AND the copied depth zips (`source_pins pin`,
   uploads to the build bucket; commit the sidecars with the pins), `bc.pmtiles` hash-keyed (drop its `URL_NOT_BY_SHA`
   exception and the bootstrap caveat); the full gate (`scripts/before_pr.sh`). Staging only; production is his.
   After it merges, delete the 26 old keys those pins replaced (owner 12-04: "yes delete old objects").
6. Dropped (owner 12-04: "pin the charts vectors too and then the fact it is down is okay"): no FIDQ retry owed.
7. Ask him about deleting the old checkout (and the scratch worktrees). Update `docs/repo-move/OUTSIDE-GIT.md`,
   `docs/runbooks/fresh-machine.md`, this page.
8. T1382: the loose `data/source/` files into publisher folders, ONE PR, after step 6 (owner 12-03).
9. Claude memory lives under `~/.claude/projects/<path with dashes>/memory/`; a note written under one checkout's
   path is copied to the other's by hand.
