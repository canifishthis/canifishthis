# T1333 — Split the big GeoPackage: every source and licence in its own file, handled on its own

Status: OPEN — plan written 2026-11-30 (inventory tables in the PR that added this file); next: step 0; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1333 | Split the big GeoPackage: every source and licence in its own file, handled on its own | OPEN | — | step 0 (the layout contract, before T1332's fetch lane), then steps 1-5; owner: see ## Owner |

Source: owner 2026-11-30: "maybe all data should be split by license instead?", then "it would be nice for all dat aof
different licnese/sources to be seperate and handled". `data/source/bc_fisheries_data.gpkg` (9.7 GB, `SOURCE.fwa_gpkg`)
holds 22 layers from FWA, DataBC WFS, OpenStreetMap, ParcelMap BC and a repo-built DFO boundary.

## Findings (2026-11-30; per-layer source, licence quote, size, rows, readers: the PR description)
1. **Five layers are "Access Only" on their catalogue record, not OGL-BC:** `parks_nat` (CLAB_NATIONAL_PARKS),
   `historic_sites` (Chilkoot only), `bathymetry_polygons` (BATH_SURVEY_MAP_SHEETS_SVW), `pfma_areas`
   (DFO_PFMA_STAT_AREA_BDRY_SP, published by GeoBC, not DFO), `forest_service_roads`. NOTICE §3 credits the first two as
   OGL-BC and §4 credits the PFMA as OGL-Canada from DFO's pages; the layer the registry reads is the GeoBC one.
2. **ParcelMap BC is clear:** the open view (`parcelmap-bc-parcel-fabric`, the bulk zip we fetch) is OGL-BC. LTSA's
   stricter Appendix B covers LTSA's own service, not this view. The "fully attributed" record (Protected A) is never used.
3. **Four layers have no reader:** `forest_service_roads`, `water_access_points` (T1332 replaces it), `land_parcels_private`
   (1.29 M rows), `osm_admin_boundaries` (fetch retired; still listed in `marks.py` `AREA_LAYERS`). Dead fetcher entries:
   `obstacles`, `dams`, `bathymetry_contours`. `fish_obstacles/` has no `*.source.json`.
4. **The atlas key hashes the whole 10.2 GB file** (`inputs.py` `source:fwa_gpkg`): a refresh of any OSM layer moves every atlas.
5. The release `sources` block dates only FWA among these sources.

## Target (default B, ## Owner)
One file per dataset under a folder per publisher and licence, each with its own `<stem>.source.json` (date, basis,
rows, and a `_licence` record in the T235 shape: spdx/name, attribution, url, publisher), pin, credit and refetch:
`fwa/fwa.gpkg` (the six FWA layers, one file: same zip, date and licence; `fwa_coast.gpkg` moves in as `fwa/coast.gpkg`),
`bc/<layer>.gpkg` (parks_bc, wma, wmu: OGL-BC), `osm/<layer>.gpkg` (aboriginal_lands, land_access, waterfalls, and
T1332's fresh access snapshot: ODbL), `parcelmap/owner_type.gpkg`, `dfo/tidal_boundary.gpkg`, and the Access Only layers
re-sourced (## Owner). The four dead layers and dead entries go.
"Handled" for each file: fetched alone by `data/fetch_data.py`; dated in its source.json; pinned alone in `pins.json`;
credited in NOTICE and `licences.ts` (a test fails a source.json whose publisher has no row); one entry in the release
`sources` block; an ODbL file feeds only ODbL-marked outputs (its own tile layer or release file, listed in
`data/LICENSE-ODbL.md`), never merged into an OGL file.

## Work (each step a PR; parity proved at each reader step)
0. Contract (before T1332's FETCH lane): `curated.Source` gains one field per file and one table `SOURCE_LAYERS` (layer →
   file); `SOURCE.layer("wmu")` raises on an unknown name. DATASETS entries gain `dest` + `licence`. Verify the open copies.
1. Fetcher writes the new files. First run copies each layer from the old gpkg (same features, source days carried
   over) so parity can hold; a refresh is the normal fetch afterwards.
2. Readers move, one stage per PR, to `SOURCE.layer(...)`: no literal path (AGENTS 36), no new-then-old fallback (W46).
   (a) atlas (build, fwa, area_splits, pfma_drainage, blk_chains, bc_boundary, border; `ATLAS_INPUTS` one key per file
   read); (b) tiles (export, basins, tidal, obstacles); (c) bathymetry, gauges, runtiming; (d) review backend, regs and
   audit tools; (e) `mini_release` and the tests.
3. Credits: NOTICE, `licences.ts`, the manifest `sources` block, `data/LICENSE-ODbL.md`; the publisher-row test.
4. Pins: upload each file, pin it; `scripts/bootstrap.sh` fetches them all; a fresh clone builds (T1172's proof).
5. Remove `fwa_gpkg` (config, Source, its pin, `check_data_paths` `NAMED`) and the old file last.

## Acceptance
Each reader step: a side build (never live, AGENTS 17) and `build_parity.py` against live shows 0 changed items and 0
boundaries lost, the reach run's per-rule bindings are identical (AGENTS 63), and the tile layers' feature counts and
hashes match. A fresh clone fetches every file by its pin and builds. No reader names the old gpkg.
Depends: goes with T1332 (step 0 first; T1332 owns the new OSM access file), T1172. Size: L.

## Owner
- [ ] 2026-11-30 — How finely to split (whole options in the PR): A one file per source group (7); B one file per
  dataset in a folder per publisher/licence (about 14); C B with FWA streams apart from its polygons; D one file per
  licence (3). Default: B.
- [ ] 2026-11-30 — The five Access Only layers: A re-source each from an open copy where one exists (NRCan national
  parks and National Historic Site records are OGL-Canada; no open PFMA geometry found yet), drop the roads, keep the
  rest as a recorded risk as PSCIS was (Q165); B ask the Province in writing; C keep all as they are. Default: A.
