# T1333 — Split the big GeoPackage: every source and licence in its own file, handled on its own

Status: IN PROGRESS — lane worktree `~/dev/personal/wt-T1333`; step 0 merged (#458), step 1 merged (#461); step 2a in review (atlas parity IDENTICAL, bindings unchanged); 2b-2e next

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1333 | Split the big GeoPackage: every source and licence in its own file, handled on its own | IN PROGRESS | aba3f8fbd, eeaddb5c2, 08ab37871, 044efdfbd, 5af0017c9, b6d64a971 | step 2a in review; 2b-2e (tiles, bathymetry/gauges, tools, release) next; then 3 credits, 4 pins, 5 removal, 6 the refetch (T1336 split off) |

Source: owner 2026-11-30: "maybe all data should be split by license instead?", then "it would be nice for all dat aof
different licnese/sources to be seperate and handled". `data/source/bc_fisheries_data.gpkg` (9.7 GB, `SOURCE.fwa_gpkg`)
holds 22 layers from FWA, DataBC WFS, OpenStreetMap, ParcelMap BC and a repo-built DFO boundary.

## Findings (2026-11-30): per layer in #452. Five layers are "Access Only" on their record (OGL-BC by the owner's
answer below); four have no reader and go (step 5); the atlas key hashed the whole 10.2 GB file.

## Target (B, decided 2026-11-30: the industry-standard raw layout, one immutable file per upstream dataset)
One file per dataset under a folder per publisher and licence, each with its own `<stem>.source.json` (date, basis,
rows, and a `_licence` record in the T235 shape: spdx/name, attribution, url, publisher), pin, credit and refetch:
`fwa/fwa.gpkg` (the six FWA layers, one file: same zip, date and licence; `fwa_coast.gpkg` moves in as `fwa/coast.gpkg`),
`bc/<layer>.gpkg` (parks_bc, parks_nat, historic_sites, wma, wmu, bathymetry_polygons, pfma_areas: OGL-BC),
`osm/<layer>.gpkg` (aboriginal_lands, land_access, waterfalls, and T1332's fresh access snapshot: ODbL),
`parcelmap/owner_type.gpkg`, `dfo/tidal_boundary.gpkg`. Deleted, not moved (owner: "remove all the stale data"):
`forest_service_roads`, `water_access_points`, `land_parcels_private`, `osm_admin_boundaries` (1.19 GB) and the dead
fetcher entries. A guard test fails any file under `data/source/` that no `Source` field, pin or fetch entry names.
"Handled" for each file: fetched alone by `data/fetch_data.py`; dated in its source.json; pinned alone in `pins.json`;
credited in NOTICE and `licences.ts` (a test fails a source.json whose publisher has no row); one entry in the release
`sources` block. Release and tile OUTPUTS are not split by licence (owner via T1332, 2026-11-30: "all other data for
fetching is not split by license so it feels weird for this one to be. instead we watn consistency"): an
OSM-derived table or layer is listed by entry in `data/LICENSE-ODbL.md`, as core's `place` table is.

## Work (each step a PR; parity proved at each reader step)
0. Contract (before T1332's FETCH lane): `curated.Source` gains one field per file and one table `SOURCE_LAYERS` (layer →
   file); `SOURCE.layer("wmu")` raises on an unknown name. DATASETS entries gain `dest` + `licence`.
1. Fetcher writes the new files. First run copies each layer from the old gpkg (same features, source days carried
   over) so parity can hold; a refresh is the normal fetch afterwards.
2. Readers move, one stage per PR, to `SOURCE.layer(...)`: no literal path (AGENTS 36), no new-then-old fallback (W46).
   (a) atlas (build, fwa, area_splits, pfma_drainage, blk_chains, bc_boundary, border; `ATLAS_INPUTS` one key per file
   read); (b) tiles (export, basins, tidal, obstacles); (c) bathymetry, gauges, runtiming; (d) review backend, regs and
   audit tools; (e) `mini_release` and the tests.
3. Credits: NOTICE, `licences.ts`, the manifest `sources` block, `data/LICENSE-ODbL.md`; the publisher-row test.
4. Pins: upload each file, pin it; `scripts/bootstrap.sh` fetches them all; a fresh clone builds (T1172's proof).
5. Remove `fwa_gpkg` (config, Source, its pin, `check_data_paths` `NAMED`), the four dead layers' code paths
   (`AREA_LAYERS` `osm_admin_boundaries`, the dead DATASETS entries) and the old file; the orphan-file guard goes in.
6. The clean fresh state: refetch every source from upstream (new days in each source.json, new pins). This is a data
   change, not a refactor: a side build, the binding diff against live (AGENTS 63) and the release's `--accept-diff`
   list go to the owner before it ships.

## Layer names (owner 2026-11-30: "you could make layer names consistnet while tou are at it too. so they are easier to read etc.")
snake_case, a plural noun for one feature, no publisher or licence (the folder says it); a one-dataset file is named for
its layer. Old -> new: `pipeline/tools/split_source_gpkg.py` `RENAMES` (and #458).

## Acceptance
Each reader step: a side build (never live, AGENTS 17) and `build_parity.py` against live shows 0 changed items and 0
boundaries lost, the reach run's per-rule bindings are identical (AGENTS 63), and the tile layers' feature counts and
hashes match. A fresh clone fetches every file by its pin and builds. No reader names the old gpkg.
Depends: goes with T1332 (step 0 first; T1332 owns the new OSM access file), T1172. Size: L.

## Owner
- [x] 2026-11-30 — How finely to split (whole options in #452): A one file per source group (7); B one file per
  dataset in a folder per publisher/licence (about 14); C B with FWA streams apart from its polygons; D one file per
  licence (3). Default: B. → "please do what ever would be industry standard just make it very clean please."
  (2026-11-30): B.
- [x] 2026-11-30 — The five Access Only layers: A re-source from open copies; B ask the Province; C keep as they are.
  Default: A. → "all of the access only layers when I asked the government they said they are under the OGL too just
  labelled wrong. so yes they are acceptable risk. this is the survery charts too for bathy map stuff and stocking."
  (2026-11-30): kept, credited OGL-BC. Also: "remove all the stale data. we want a clean fresh state." (steps 5-6)
- [ ] 2026-11-30 — T1332's schema reads `land_parcels_private` (1.29 M parcels) for its access rule; you said delete it.
  A: T1332 uses the Private polygon of `parcelmap/parcels_by_owner_type` (every private parcel, dissolved: the same
  ground); B: keep the parcel-level layer as its own `parcelmap/` file. Default: A.
