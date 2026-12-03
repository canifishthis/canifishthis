# T1383 — One rule for how source files arrive: upstream by one command, our own small files in git

Status: IN PROGRESS.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1383 | One rule for how source files arrive: upstream by one command, our own small files in git | IN PROGRESS | the fix/T1383-one-source-rule branch | its PR (review, merge); then T1333 step 6 pins the refetched bc.pmtiles and drops its `URL_NOT_BY_SHA` exception |

Source: owner 2026-12-03. Asked "change fetch to get the new one using pmtile fetch directly with samer bbox?",
"some stuff can live in repo too. live the parsed data etc?", "this seems to be a little janky?"; then picked
"One rule (Recommended)" from: A one rule / B one rule, extraction stays in the bucket / C only fix bc.pmtiles now.

Before this, a source file reached a fresh machine four ways: `data/fetch_data.py` for most datasets, a second command
for the depth-chart zips (`pipeline.bathymetry.fetch_vectors`), a dead bucket link for `bc.pmtiles`
(`https://data.canifishthis.ca/bc.pmtiles`, T1120), and bucket-only pins of files we make ourselves (the synopsis
extraction 520 KB and row boxes 313 KB: `pdfplumber` over the synopsis PDF, no LLM; the released `basemap.pmtiles`).

## Work
1. `fetch_data.py`'s `basemap` layer fetches `bc.pmtiles` straight from the Protomaps daily build through
   `pipeline.deliver.tiles.basemap_source.fetch` (range requests, the same box -148,45,-108,63.5 to z15). The dead
   bucket url and the `R2_FILE` type go.
2. The depth-chart zips are a `fetch_data.py` layer (it calls `pipeline.bathymetry.fetch_vectors`); one command fetches
   every upstream source. HYDAT stays the owner's run (AGENTS 64).
3. The synopsis extraction and row boxes are checked into git beside the parsed synopsis entries; their pins and the
   `--add-parsing-data` restore go.
4. `basemap.pmtiles` (our build output) is not pinned: the build makes it from `bc.pmtiles`.
5. The bucket pins remain only frozen copies of upstream bytes, so an old build can be repeated exactly. The pins
   guard's exceptions shrink to match.

Done on the branch: the extraction and row boxes are `data/curated/regulations/{synopsis_raw_data,row_boxes}.json`
(`CURATED.regulations.*`, the bytes of their old pins); `fetch_data.py` has `basemap` (Protomaps latest) and
`bathymetry_vectors` layers; bootstrap builds the basemap; the `bc.pmtiles` pin has no bucket copy (`url` null) until
step 6, and `source_pins fetch` names its upstream fetch.

Found by the step 6 refetch (2026-12-03), fixed here: pub.data.gov.bc.ca answers HEAD with 404 while serving the file,
so dating `parcels_by_owner_type` failed after a good download (`_http_day` now asks a one-byte GET); `habitat_access`
named no zip `member` after the T1333 rename (the zip holds `freshwater_fish_habitat_accessibility_MODEL.gpkg`).

## Owner
- [x] 2026-12-03 — AGENTS 36a says machine output lives in generated/. → "Reword but also they were generated then human
  curated on top of generated content" (2026-12-03): 36a says a file a machine made once and people curated on top is
  curated.
- [x] 2026-12-03 — The rebuilt basemap may name a new basemap version in the next release. → "Yes it is fine but we
  don't want that for every release" (2026-12-03): the basemap version changes only when `bc.pmtiles` is refreshed on
  purpose. Step 6 builds the basemap twice from the same `bc.pmtiles` and compares; if the builds differ, the build is
  made repeatable (or the released basemap is pinned per `bc.pmtiles`) before this closes.
- [x] 2026-12-03 — A fresh machine's bootstrap stops at `bc.pmtiles` until step 6 re-pins it. → "Leave the caveat
  (Recommended)" (2026-12-03).

## Acceptance
On a fresh clone, `fetch_data.py` (all layers) plus the owner's HYDAT run brings every input the build needs; no build
input comes from a bucket-only copy of something we made; `source_pins check` and the orphan guard pass.

Related: T1333 (step 6 pins the refetched files), T1120 (fresh clone proves everything), T1382 (layout moves).
Severity: medium. Size: M. Owner: no (decided 2026-12-03).
