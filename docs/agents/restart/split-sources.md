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
  - Depth zips: copied from the old checkout (FIDQ down), every hash equal; pinned, no refetch owed (owner 12-04).
- Step 6 build (12-03): basemap twice = same bytes (`basemap-bde434178b47`); live reach run in
  `data/generated/release/baseline/`; old sources + main's code = live atlas. New downloads move areas by rounding:
  closures fixed by T1392, membership by T1399 (its Findings: numbers, real upstream edits).
- My scratch deleted 12-04 (owner: "A. Delete all"). Long jobs: Mac on power, lid open.

## Next, in `~/dev/personal/canifishthis`
1-6. Done 12-04: T1392 (#572), T1399 (#573), T1405 (#578: the Morice). The full build: its binding diff = what he read
   minus the Morice; DFO dry-run: no change; he accepted it (T1333 ## Owner). The pins: #587 (27 re-pins, `bc.pmtiles`
   hash-keyed); the 26 old keys deleted; all 539 pins answer. The depth zips were pinned already: no FIDQ retry owed.
   NO staging release (owner 12-04: "wait we have a lot more stuff to go in 0.12"): no cut, no staging until 0.12 is
   complete; the cut (`release --cut`, 0.12.0) comes first, then staging. Production is his.
7. The taps fixtures: branch `fix/T1333-taps-trout` (this PR): `taps.py` follows T1399 (Fraser: only ends and numbers
   moved; West Road x27p2 GONE), the count tests take 115 + 17 + 2, `test_trout_table.py` finds the Fraser part by its
   upper end (Chilcotin mouth: 19 live, 21 candidate). `pytest --with-data test_trout_table.py` on the full build: 83
   passed (12-04). The old chat's rehearsal (`--rehearse-follows`, on 7e7afeb30) passed all 6 re-cut steps; 2 golden
   pages change (page-oracle.json, edge_unnamed.json; token c365c4f02a21). STILL FAILING before a release (not taps):
   - on the re-cut fixtures: `app/tools/stretch-names.test.ts` (T517: Fraser lowest part [true,false]; Fort Nelson
     eco-reserve end km 158.1), `app/tools/seo/site.test.ts` (no lettered-region water in several regions, likely the
     West Road after T1399), `app/conformance/src/regs/twoRegions.fixture.test.ts` (gnis:26104 0 parts 5 -> 7A).
   - the data tier, also on this tree: test_part_runs broken-run (gnis:39325 part 4 from confluence:gnis:14225),
     test_region_homes straddlers (Fraser piece 356364114:418405 gone), test_dfo_salmon continuation rows,
     test_review_closed_areas ERROR, test_source_registry (`bathymetry_pdfs` not on disk in the new clone),
     test_steelhead_waters (`data/generated/steelhead/steelhead_waters.json` not built in the new clone).
   Speedups (owner "File both, do easy now"): T1409 #591; T1410 design look, then his pick.
8. T1382, branch `feat/T1382-source-publisher-folders` (pushed: the homes + his answer in the ticket). The homes are
   `pipeline/common/sources.py`'s `where` (drop each `now=`), NOT the ticket's first guess: synopsis -> `bc_copyright/`,
   runtiming -> `psf/run_timing/`, municipal per city, `bc.pmtiles` -> `protomaps/basemap.pmtiles`; `manual_streams` ->
   `data/curated/`; `bc_boundary.*`/`bc_outside.geojson` -> `data/generated/` (built). Delete the stray
   `data/source/basemap.pmtiles` (owner: "A. Delete it"). Watch: readers that skip `SOURCE` (`bundle/build.py`,
   `bundle_tables.py`, `release/manifest.py`, `hydat_daily.py`, `mini_release.py`, scripts, workflows, app tools, the
   feeds worker's `ROSTER_PATH`); `check_data_paths` `RETIRED` (renamed files only); `data/.gitignore`; NOTICE and
   `sources.generated.ts` regenerated; `found_names.json` ~40 `source_ref` strings; pins re-keyed (no re-upload).
9. Claude memory lives under `~/.claude/projects/<path with dashes>/memory/`; a note written under one checkout's
   path is copied to the other's by hand.
