# `data/` — the pipeline's inputs and outputs

Three kinds of data, kept in sibling folders because confusing them is the recurring bug in this repo (`AGENTS.md` 35):

| folder | holds | losing it costs |
|---|---|---|
| `source/` | fetched inputs: the FWA GeoPackage, HYDAT, the synopsis PDF, stations, municipal layers, … | a download |
| `curated/` | the owner's decisions and hand-made data (authored and reviewed): [`curated/README.md`](curated/README.md) | human hours |
| `generated/` | everything a program writes: [`generated/README.md`](generated/README.md) | CPU |

Code names these paths through `pipeline.common.curated` (`CURATED` / `GENERATED` / `SOURCE`, keyed in the root
`config.yaml`), never as literals (AGENTS 36, 41).

## Getting the source data

On a fresh clone, `bash scripts/bootstrap.sh` fetches the exact bytes the live release was built from, checked against
`source/pins.json` (runbook: `docs/runbooks/fresh-machine.md`). Refreshing from upstream is a separate choice:

```bash
python data/fetch_data.py --help     # the BC Freshwater Atlas layers and the other upstream sources
```

then re-pin what changed with `python -m pipeline.tools.source_pins pin PATH` (it uploads the bytes, compressed when that
saves room; the owner's step). The whole path, how often, and what to rebuild: `docs/runbooks/refresh-sources.md`.

## The layout of `source/` (T1333)

One file per upstream dataset, in a folder per publisher and licence: `fwa/` the Freshwater Atlas and `bc/` the
Province's other layers (OGL-BC), `nrcan/` Natural Resources Canada (the federal map of the reserves, OGL-Canada),
`osm/` OpenStreetMap (ODbL), `parcelmap/` ParcelMap BC (OGL-BC), `dfo/` DFO
(OGL-Canada), `cwf/` the Canadian Wildlife Federation (CC BY-NC-SA 4.0), `weller/` Weller et al. (CC0). Beside each
file, `<stem>.source.json` holds each layer's upstream day, basis and rows, and the file's `_licence`. A layer name is
snake_case, a plural noun for one feature, with no publisher or licence in it; a one-dataset file is named for its
layer (one exception: `bc/habitat_access.gpkg` keeps the Province's layer name `model_access`, since renaming it would
mean writing into the file); a file of no layer (a JSON, a zip) is named for its content. Code reads a layer as
`SOURCE.require("lakes")` (the table is `pipeline.common.curated.SOURCE_LAYERS`); `fetch_data.py --layers lakes`
refreshes one. A new source is one `Dataset` in `pipeline/common/sources.py` (licence, credit, NOTICE), one
`datasets()` entry and one `Source` field. The one-file `bc_fisheries_data.gpkg` (and `fwa_coast.gpkg`,
`fish_obstacles/`) it replaced is retired (T1333 step 5): no code names it, and `pins.json` pins only the layout's
files (`pipeline/tests/test_source_pins_match_the_files.py` ties each pin to its file and sidecar).

## Notes on `source/`

The book is `source/bc_copyright/fishing_synopsis.pdf`; validate against nothing else (`python -m pipeline.tools.one_book` fails on a second full book anywhere under `source/`, even renamed: by name, or by size and pages; CI holds the tracked files only, so there it checks those, and a machine with `source/official/` filled is checked on the whole folder). The region PDFs (gov.bc.ca's per-region chapters) are not kept: nothing reads them and there is no fetch (T1156). `source/bc_copyright/fishing_synopsis.2026-08.pdf` is the Province's revision of the book (edited 2026-08-25), kept beside it for the extraction checks (T1190) and the by-hand adoption (T1179); nothing builds from it; `fishing_synopsis.2026-08.source.json` says where and when it was fetched.


`source/dfo/tidal_area_pages/` is 380 saved DFO web pages in dated folders (snapshots of the tidal-area descriptions the tidal boundary was read
from, read by `pipeline/tools/audit/tidal_pass2.py`): keep them, they are the evidence. `source/pins.json` pins the big files that are not in git. `generated/review/tidal/pass2/entries.json` is an in-between file of that tool, not committed: run `extract` before `propose`.

## The scripts here

- `fetch_data.py` — the upstream fetcher (above).
- `build_tidal_boundary.py` — the DFO tidal polygon, processed once and stored on R2 (its docstring has the steps).

Licences: third-party material and its terms are listed in the root `NOTICE`; the OpenStreetMap-derived data is ODbL,
`LICENSE-ODbL.md`. Both are generated from `pipeline/common/sources.py` (`python -m pipeline.tools.emit.notice`).
