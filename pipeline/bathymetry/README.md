# pipeline/bathymetry: PREPARED; its depth lines are FED to the tiles (T1268)

Owner 2026-10-22: kept on purpose; no build stage runs it, nothing feeds it yet (it returns with the depth charts). Do not delete it as dead
code. It maps a sheet's waterbody id to its lake: the CODE picks the lake (FWA's `WATERBODY_KEY_GROUP_CODE_50K`); names, position and size only confirm or refuse; a name never picks a lake.

| file | does |
|---|---|
| `propose.py` | chart id to lake PROPOSALS under the owner's rules, to `GENERATED.bathymetry/proposals.json` (`scripts/heavy.sh ... -- python -m pipeline.bathymetry.propose`) |
| `accept.py` | the ONLY writer of the frozen `data/curated/bathymetry/matches.json`; owner-only; never rewrites an accepted row |
| `fetch_vectors.py` (`python -m pipeline.bathymetry.fetch_vectors [--check]`) | fetches the 2001 vector depth zips into `SOURCE.bathymetry_vectors` (git-ignored; sequential, resumable), then checks each against the committed `bathymetry_vectors.sha256.json` |
| `vectors.py` | T1267: the ONE way to open a zip (`zip_path`): raises on a missing folder or zip or a different hash, naming the file and the command |
| `placings.py` (`python -m pipeline.bathymetry.placings --freeze ...`) | T1267: the ONLY writer of the frozen `data/curated/bathymetry/placings.json` (the run of record's high / high_stretched plus the owner's right marks, his adjustment composed; T1295 `--freeze --placed EXPORT`: the review page's absolute placings (`placed-export/1`: affine, warp, check points) validated and applied); held-out sheets by reason in `GENERATED.bathymetry/placings_report.json` |
| `e00.py`, `place.py`, `place_more.py` (`python -m pipeline.bathymetry.place_more`) | the zips' reader, the shore (a gap over 300 m completed with the sheet's own stream-coded arcs where they run between its ends, else a flagged straight join: T1188 v5), the rigid fit onto our lake outline, every zip placed by program and graded |
| `refit.py`, `refit_all.py` (`python -m pipeline.bathymetry.refit_all`, zips from `SOURCE.bathymetry_vectors`) | T1188: the wider fitter on every loose or poor placing (every turn and the mirror, a two-lake union, a wrong-lake code by shape, a stretch of 5 % or less as its own flagged class; a bigger stretch only listed; a found lake must be free; then, only under the safe rule, the first or second depth line as the outline, always `review`), then on every placed sheet the best neighbouring lake, the shape's complexity, the share of depth lines on land (`depth_on_land_pct`, a warning over 10 %) and a `confidence` (high / high_stretched / review: `high` is the repo's own strict placing on its coded lake, unstretched, that nothing flags: no rival turn, mirror or neighbour, not a simple shore, no straight shore join over 300 m, no depth lines outside its shore or on land), to `GENERATED.bathymetry/refit.json`, `.csv`, `_shapes.json`; `--resummarise` redoes the counts from refit.json |
| `placed_contours.py` (`scripts/heavy.sh placed 40 -- python -m pipeline.bathymetry.placed_contours`) | T1268: the ONE producer of the depth lines the tiles draw (`depth_contour`) and of the per-lake depth facts, from the frozen placings only, to `GENERATED.bathymetry/placed/`; T1289: every line drawn whole (no shoreline clip), each on one lake of its sheet, and beside them the depth colour bands (`depth_bands.py`: the chart's own water cut between its lines on a triangulated depth field, `bands.geojsonl`, a sheet it cannot band listed by reason); `--check` says whether they are current |
| `contours.py`, `compress.py` | the placed contours (prototype), chart PDFs to 200 dpi 1-bit (outside git) |

- Reads: `data/source/bc_bathymetry_sheets.json`, `data/source/wsa_bathymetry_maps.csv`. Writes proposals under `data/generated/`; chart zips and PDFs outside git.
- Licence: only the open table (the chart PDFs) is Open Government Licence; the sheet layer, placed contours and vector zips are "Access Only". The owner
  said build on them (2026-11-11) and owes the licence link: every artefact carries the unconfirmed-licence flag; nothing ships until confirmed.
- To be fed it needs the owner's accepts, `CURATED.bathymetry.matches` written, a bundle writer for the waiting `chart` table
  (`pipeline/deliver/bundle/schema.sql`; keep it, `app/tools/bundle-schema.test.ts` requires it) and lake values in `lakes/2` (`deliver/lake_facts.py`).
- Tests: `pipeline/tests/test_bathymetry_t634.py`, `test_bathymetry_t1188.py` (synthetic inputs only); `test_doc_drift.py` keeps any `generate/<file>.py` row listed here real.
