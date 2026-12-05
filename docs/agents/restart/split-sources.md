# Restart: the source-split and repo-move chat (T1333, then T1382)

Plan, answers, rows: `tickets/T1333-split-the-big-gpkg-by-source-and-licence.md` (## Owner holds every answer).
Heavy jobs only through `scripts/heavy.sh`; a read-only review agent before each merge.

## Where things are (2026-12-04)
- THE NEW CHECKOUT is `~/dev/personal/canifishthis`: a fresh clone (owner 12-03: "A. Re-clone, same repo"), on main,
  hooks, its own `.venv`, app installed. Run it in a clean env: `env -u VIRTUAL_ENV` and a PATH without the old
  checkout's `.venv` (the old one leaks in from a shell started there).
- The OLD checkout `~/dev/personal/BC-freshwater-fishing-regulations` is no longer needed for T1333 (proven 12-04), but
  14 worktrees of other chats hang off it, 3 with unsaved work. Owner 12-04: "I will let other chats finish then we can
  make sure everythign is good before deleting": keep it; delete only after that check WITH him.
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
- My scratch (the five worktrees, the superseded branch, `bc.pmtiles.prev`) deleted 12-04 (owner: "A. Delete all").
  FIDQ still down, and it no longer matters. Long jobs: Mac on power, lid open.

## Next, in `~/dev/personal/canifishthis`
1-6. Done 12-04: T1392 (#572), T1399 (#573), T1405 (#578: the Morice). The full build: its binding diff = what he read
   minus the Morice; DFO dry-run: no change; he accepted it (T1333 ## Owner). The pins: #587 (27 re-pins, `bc.pmtiles`
   hash-keyed); the 26 old keys deleted; all 539 pins answer. The depth zips were pinned already: no FIDQ retry owed.
   NO staging release from the new clone until he says (cut as 0.12.0, `release --cut`, his process).
7. Before any release: the 7 stale taps fixtures (Fraser x15, West Road x27; `app/tools/regs-recut/taps.py` on the
   candidate, rehearsal log in the chat). The old checkout: see above. OUTSIDE-GIT names the in-season and DFO
   trees a clone beside an old checkout copies.
8. T1382: the loose `data/source/` files into publisher folders, ONE PR (owner 12-03; step 6 is settled).
9. Claude memory lives under `~/.claude/projects/<path with dashes>/memory/`; a note written under one checkout's
   path is copied to the other's by hand.
