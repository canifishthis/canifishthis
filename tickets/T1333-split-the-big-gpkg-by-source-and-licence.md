# T1333 — Split the big GeoPackage: every source and licence in its own file, handled on its own

Status: IN PROGRESS — steps 0-5 merged (5: #543); the fresh clone ~/dev/personal/canifishthis is set up (owner 12-03, re-clone); step 6's refetch done and compared (restart page); the full build stopped at the atlas (park-edge rounding): T1392 first, then the full build there, the binding diff to the owner, then T1382

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1333 | Split the big GeoPackage: every source and licence in its own file, handled on its own | IN PROGRESS | aba3f8fbd, eeaddb5c2, 08ab37871, 044efdfbd, 5af0017c9, b6d64a971, 8dc53521f, 4e2623c2b, d2310e93f, e64b858d0, 09cb943e4, 884c07e3c, 965f3fbe8, 650314ad5, b9b7ac996, bd0dee5ba, d69f7ac55, 0350113d9, 7a5ac9f4e, bffcc3706, 754596053, 1bb179161 | step 6 (T1392 the edge-water fix first; then the full build in ~/dev/personal/canifishthis, binding diff + --accept-diff to the owner); then T1382 (layout moves, one PR) |

Source: owner 2026-11-30: "maybe all data should be split by license instead?", then "it would be nice for all dat aof
different licnese/sources to be seperate and handled". `data/source/bc_fisheries_data.gpkg` (9.7 GB, `SOURCE.fwa_gpkg`)
holds 22 layers from FWA, DataBC WFS, OpenStreetMap, ParcelMap BC and a repo-built DFO boundary.

## Findings (2026-11-30): per layer in #452 (five "Access Only" = OGL-BC, below; four with no reader go)

## Target (B, decided 2026-11-30: one immutable file per upstream dataset, a folder per publisher and licence)
The layout is `data/README.md` "The layout of `source/`"; old -> new names `split_source_gpkg.RENAMES` (git history). Deleted, not moved
(owner: "remove all the stale data"): `forest_service_roads`, `water_access_points`, `land_parcels_private`,
`osm_admin_boundaries` and the dead fetcher entries. "Handled": fetched alone, dated and licensed in its source.json,
pinned alone, credited in NOTICE and `licences.ts`, one entry in the release `sources` block. Release and tile OUTPUTS
are not split by licence (owner via T1332, 2026-11-30: "all other data for fetching is not split by license so it feels
weird for this one to be. instead we watn consistency"): an OSM-derived table is listed in `data/LICENSE-ODbL.md`.

## Work (each step a PR; parity proved at each reader step)
0-1. Done (#458, #461): the contract (`SOURCE_LAYERS`, `SOURCE.require`, `datasets()` dest + licence) and the copy.
2. Readers move, one stage per PR, to `SOURCE.layer(...)`: no literal path (AGENTS 36), no new-then-old fallback (W46).
   (a) atlas (build, fwa, area_splits, pfma_drainage, blk_chains, bc_boundary, border; `ATLAS_INPUTS` one key per file
   read); (b) tiles (export, basins, tidal, obstacles); (c) bathymetry, gauges, runtiming; (d) review backend, regs and
   audit tools; (e) `mini_release` and the tests.
3. EVERY source one way (owner 11-30: "make sure all sources are formatted the same way and used all the way into the
   front end in the same way"): one Python registry -> generated TS: NOTICE, `licences.ts`, map credits, manifest `sources`.
   Left after 3b (its review): two map-source credits still typed in their own words, not the registry's:
   `data/src/spots/weather.ts` `OPEN_METEO_ATTRIBUTION` and `map/src/gaugeDots.ts` `gaugeSource` attribution.
4. Pins: upload each file, pin it; `scripts/bootstrap.sh` fetches them all; a fresh clone builds (T1172's proof).
5. Remove `fwa_gpkg` (config, Source, its pin, `check_data_paths` `NAMED`), the four dead layers' code paths
   (`AREA_LAYERS` `osm_admin_boundaries`, the dead DATASETS entries) and the old file; the orphan-file guard goes in.
   Before removing `data/source/bathymetry_vectors/`, message the T1296 chat (its worktrees link the old folder).
   The guard also ties `pins.json` to the files (no test does today: the pins review's five pin mutations survived):
   every FILE dataset is in git or pinned, each pin's `layer_dates` equals its sidecar and its url is its sha's
   (`bc.pmtiles` and `hydat.sqlite3` break the last two today), no hashing.
6. The clean fresh state: refetch every source from upstream (new days in each source.json, new pins). This is a data
   change, not a refactor: a side build, the binding diff against live (AGENTS 63) and the release's `--accept-diff`
   list go to the owner before it ships.

## Layer names (owner 2026-11-30: "you could make layer names consistnet while tou are at it too. so they are easier to read etc.")
snake_case, a plural noun for one feature, no publisher or licence (the folder says it); a one-dataset file is named for
its layer. Old -> new: `pipeline/tools/split_source_gpkg.py` `RENAMES` (in git history since step 5; and #458).

## Before the release (12-04: what still fails after T1399, outside the taps fix)
- The re-cut rehearsal on 7e7afeb30 passed all 6 steps; 2 golden pages change (page-oracle.json, edge_unnamed.json).
- On the re-cut fixtures: `app/tools/stretch-names.test.ts` (T517: the Fraser's lowest part reads [true,false]; the
  Fort Nelson eco-reserve end is km 158.1), `app/tools/seo/site.test.ts` (no lettered-region water in several regions,
  likely the West Road), `app/conformance/src/regs/twoRegions.fixture.test.ts` (gnis:26104: 0 parts 5 -> 7A).
- The data tier on the full build: test_part_runs broken-run (gnis:39325 part 4 from confluence:gnis:14225),
  test_region_homes straddlers (Fraser piece 356364114:418405 gone), test_dfo_salmon continuation rows,
  test_review_closed_areas ERROR, test_source_registry (`bathymetry_pdfs` absent in the new clone), test_steelhead_waters
  (`steelhead_waters.json` not built in the new clone).

## Acceptance
Each reader step: a side build (never live, AGENTS 17) and `build_parity.py` against live shows 0 changed items and 0
boundaries lost, the reach run's per-rule bindings are identical (AGENTS 63), and the tile layers' feature counts and
hashes match. A fresh clone fetches every file by its pin and builds. No reader names the old gpkg.
Depends: goes with T1332 (step 0 first; T1332 owns the new OSM access file), T1172. Size: L.

## Owner
- [x] 2026-11-30 — How finely to split (whole options in #452): A one file per source group (7); B one file per
  dataset in a folder per publisher/licence (about 14); C B with FWA streams apart from its polygons; D one file per
  licence (3). Default: B. → "please do what ever would be industry standard just make it very clean please.": B.
- [x] 2026-11-30 — The five Access Only layers: A re-source from open copies; B ask the Province; C keep as they are.
  Default: A. → "all of the access only layers when I asked the government they said they are under the OGL too just
  labelled wrong. so yes they are acceptable risk. this is the survery charts too for bathy map stuff and stocking."
  (2026-11-30): kept, credited OGL-BC. Also: "remove all the stale data. we want a clean fresh state." (steps 5-6)
- [ ] 2026-11-30 — T1332's schema reads `land_parcels_private` (1.29 M parcels) for its access rule; you said delete it.
  A: T1332 uses the Private polygon of `parcelmap/parcels_by_owner_type` (every private parcel, dissolved: the same
  ground); B: keep the parcel-level layer as its own `parcelmap/` file. Default: A. A built in #473: every facts table identical row for row (no angler-visible change).
- [x] 2026-11-30 — 3b: the Sources page and map credits now come from the registry. What you would see change:
  Lake depth "used with the Province's written permission" -> "(OGL-BC)"; "Freshwater Fishing Synopsis" -> "Freshwater
  Fishing Regulations Synopsis"; river forecasts "used with permission" -> "under the Province of British Columbia
  copyright terms"; each row's "Shows" is composed from its datasets (the OSM row is one 367-character sentence; long
  for an English-second-language reader). Also: the OGL-BC link goes to the Province's current page; the ODbL link opens
  the licence text, not OSM's copyright page; the DFO and run-timing rows gain a "Licence: Open Government Licence –
  Canada" line; the OSM row links fetch_data.py. A: ship as composed; B: shorter per-dataset phrases first (your words).
  The PR waits for this. → "B: shorter phrases first" (2026-11-30): shorter plain phrases proposed for his OK before 3b merges
- [x] 2026-11-30 — How a row's shorter phrases are joined: A one sentence / B one short sentence each / C a list. → "B: one
  short sentence each" (2026-11-30), with the phrases shown to him ('shoal share' -> 'shallow area', 'modelled' -> '(a model)')
- [x] 2026-11-30 — Sources page with one registry: A same page generated / B one merged list. → "A. Same page, generated" (2026-11-30)
- [x] 2026-11-30 — Settle 4 licence conflicts as the app says, credit the Terrarium DEM. → "Yes, settle as listed" (2026-11-30)
- [x] 2026-11-30 — Step 4: upload the 17 new source files (about 9.2 GB) and pin them. → "Yes, upload all 17" (2026-11-30)
- [x] 2026-11-30 — The water-facts inputs have no pins (a fresh clone stops at `facts`). → "this chat can pin them", "make sure it has proper format too" (2026-11-30): moved into the layout, then pinned
- [x] 2026-11-30 — Credit words. → "we should have credits all combine and generate the credits page from the licenses under rthe hood so they never diverge" (2026-11-30): each dataset says what it shows; a credit row is composed from its datasets
- [x] 2026-11-30 — The lake depth vector charts' licence. → "fopr license change the vector charts from written permission to access only is acceptable risk and we assume nder simialr ogl bcbc data catalogue" (2026-11-30): OGL-BC, as the other Access Only layers
- [x] 2026-11-30 — The fresh-clone proof becomes the new main checkout? → "Planned cutover later" (2026-11-30): keep `~/dev/personal/fresh-T1333` current; after step 5 and the 0.11.0 data release, with no chat in flight, carry over only what `docs/repo-move/OUTSIDE-GIT.md` needs, swap it in at the same path, re-add worktrees
- [x] 2026-11-30 — The fresh-clone proof: the depth vector zips (510, 187 MB) are unpinned and bootstrap does not fetch
  them, so a fresh clone cannot build tiles. A pin them / B bootstrap fetches from the Province / C pin vectors and PDFs.
  → "A: pin them like the rest" (2026-11-30): moved into the layout and pinned; the PDFs (not read by the build) stay unpinned.
  Found by the same proof: deliver reads the tiles' `atlas.meta.json`, so `build --no-tiles` cannot finish a first build
- [x] 2026-12-01 — Steps 5-6 and the cutover, when? → "all of these plus a fresh clone repo start over (just fresh clone
  reset rerpo state with new repo name and no bloat etc etc) after 0.11" (2026-12-01): after 0.11.0 ships, steps 5 and 6,
  then the fresh clone swapped in; the folder name and what "no bloat" covers are asked before the swap
- [x] 2026-12-03 — The fresh repo (steps 5-6, then the fresh clone), when? → "After ticket closing (Recommended)" (2026-12-03):
  this lifts the 2026-12-01 hold; steps 5 and 6, then the fresh clone, start once T1373 (ticket close-out) merged.
- [x] 2026-12-03 — Steps 5-6 and the cutover were put on hold (12-01) until the next credit cycle: when now? → "After ticket
  closing" (2026-12-03): after the ticket close-out (#539, merged). The 0.11.0 patch is in production (2026-12-03).
- [x] 2026-12-03 — The fresh repo: A re-clone the same GitHub repo / B same repo, history cleaned (ids change) / C new repo, no
  history. The folder name? → "i jsut want default name on clonse canifishthis/ should be in same folder as current repo"
  and "A. Re-clone, same repo" (2026-12-03): `~/dev/personal/canifishthis`, a fresh clone of canifishthis/canifishthis;
  "no bloat" = no old branches, worktrees, stale data or caches carried over; history and commit ids kept.
- [x] 2026-12-03 — The old source files on disk (`bc_fisheries_data.gpkg`, `fwa_coast.gpkg`, the old `fish_obstacles/` and
  `bathymetry_vectors/`, leftovers) → "delete the old data files after it merges" (2026-12-03): after step 5's PR merges.
- [x] 2026-12-03 — Step 6 (refetch) runs in the new clone, not the old checkout (one 25 GB download, not two).
- [x] 2026-12-03 — The 25 loose source files (the rest of step 5's layout moves): A all first / B the easy ones / C ticket
  them. → "move them after but as one pr. also a new chat will do that we should try to start a nerw chat here soon"
  (2026-12-03): T1382, one PR, after step 6, by a new chat.
- [x] 2026-12-03 — Step 6's refetch: keep the copied pins or refetch? → "delete then refetch upstream then compare byte
  for byte with the ones in this old repo folder" (2026-12-03).
- [x] 2026-12-03 — How source files reach a fresh machine: A one rule / B one rule, extraction stays in the bucket / C
  only fix bc.pmtiles now. → "One rule (Recommended)" (2026-12-03): T1383 (bc.pmtiles from Protomaps by fetch_data, the
  depth zips in fetch_data, the extraction and row boxes in git, basemap.pmtiles rebuilt, not pinned).
- [x] 2026-12-03 — Old folders: `~/dev/personal/fresh-T1333` (36 GB) and the old checkout. → "Delete fresh-T1333 now,
  old checkout after step 6 (Recommended)" (2026-12-03): fresh-T1333 deleted 12-03 (its one change, a test edit of
  pins.json, superseded); the old checkout is asked about again after step 6. Owner: "We want to make sure new one is
  good before deleting old one too" (2026-12-03): the old checkout goes only after the new clone is proven: every
  source compared with the old copy, a full build there with its binding diff read by him, the full gate passing there.
- [x] 2026-12-03 — Step 6's full build stopped at the atlas: the refetched park outlines are rounded 4 mm differently, and
  where a park edge is drawn on a river (the Beaverfoot along Yoho, 12.5 km within 1 cm; 301 crossings old, 73 new) the
  closure cutter moves closed water (Yoho -2.5 km, Nitinat -78 m, Bowser -46 m, 5 others 1-5 m) and the Klanawa call
  (area_edge_calls, 318-370 m) goes stale. Proved by two side atlases: old sources = live atlas exactly; old sources +
  new parks = every change. A fix the cutter / B accept / C old park outlines for now / D C then A. → "assuming the water
  gets cut on the area boundary maybe during the cut it should be marked so that it is deterministic? i think we already
  mark it but maybe we could use that to see if it should get it or not?" (2026-12-03): mark water lying on the edge
  during the cut and decide from that mark; how the mark decides is asked next.
- [x] 2026-12-03 — The mark (water within 1 m of the edge) decides how? A on edge = closed / B its neighbours / C a stop
  only. → "if only the ends are on the edge then it should make the whole item in the area (like when cut on end is
  always on the edge that doe not make it becoem in area)" (2026-12-03): ends alone do not put a piece in the area.
- [x] 2026-12-03 — Confirm: A ends alone never put a piece in; water running ALONG the edge (>= 5 m within 1 m) is marked
  and closed / B both ends on the edge = in whole. → "A. Ends alone: not in (Recommended)": T1392 (#572).
- [x] 2026-12-04 — Step 6: non-closure areas move with the new downloads by rounding (outlines equal to 4 mm): Region
  7A -18 km on the West Road River, which is drawn as the 7A/5 line; about 12k pieces change MU, mostly by a touch at
  their end; Kluskoil Park -23 km by a 4 m touch. Real edits: Meteor Lake WMA new, Whispering Pines halved. Pictures
  sent. A one edge rule / B touch still counts both / C ship as downloaded / D old outlines. → "so if i understand
  right A is correct so items like west road straddling get bioth but one end touching like kluskoil or mu touch only
  get one ?" (2026-12-04): A, confirmed as read: T1399, before the full build.
- [x] 2026-12-04 — Step 4's DFO data (the new clone had none; live's copied in): A snapshot now, fresh later / B DFO's
  changes now / C fetch now. → "A. Snapshot now, fresh later (Recommended)": the diff is T1333 only; dry-run, then the real fetch.
- [x] 2026-12-04 — The commits compute 0.12.0, not 0.11.0 → "yes 0.12 makes sense": cut as 0.12.0 (`release --cut`).
- [x] 2026-12-04 — Binding diff (rehearsal, candidate r-e22b659c4c63, LATEST held): 375 rules; 12,258 of 13,343 (rule,
  stream) pairs move <= 25 m (re-cut pieces), the rest T1399's along-the-line gains; DFO outcomes and Campbell tidal
  unchanged. One loss, picture sent: 141 m of the Morice River Ecological Reserve closure open (said 1-2.1 m off the
  line, measured at vertices: up to 9.5 m, T1405). A staging, fix before prod / B fix first / C as built / D hold. →
  "we dont want to do a staging release from this repo yet. but yes please fix morice": T1405; no staging release yet.
- [x] 2026-12-04 — Full build again (T1405 in): diff = the one above minus the Morice loss (picture sent); DFO dry-run:
  no change. Accept? Pins a release? → "A. Accept, still no staging", "A. Pins are fine now". Then: "we can pin the
  charts vectors too and then the fact it is down is okay": the depth zips were pinned already; no FIDQ retry.
- [x] 2026-12-04 — The 27 re-pins add ~22 GB beside the old objects: delete them? → "yes delete old objects": the 26
  old keys (16.9 GB) deleted after #587 merged; all 539 pins on main answer at their size.
- [x] 2026-12-04 — Step 7: my scratch (5 worktrees, the T1402 branch, bc.pmtiles.prev)? → "A. Delete all": done. The old
  checkout (14 worktrees of other chats hang off it, 3 with unsaved work)? → "I will let other chats finish then we can
  make sure everythign is good before deleting": kept; delete only after that check with him.
- [x] 2026-12-04 — Staging now? It needs the cut first (release/0.12.0; the preflight has no override). → "we could
  release this to staging now ? then cut 0.12 later i guess to unblock you", then "wait we have a lot more stuff to go
  in 0.12.... so this will need to wait": no cut and no staging until 0.12 is complete; the taps fixtures merge meanwhile.
