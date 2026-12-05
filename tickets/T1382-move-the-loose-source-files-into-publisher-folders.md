# T1382 — Move the loose `data/source/` files into their publisher folders (one PR)

Status: IN REVIEW — PR open 2026-12-05: side build matches live (0 changed items, 0 boundaries lost, bindings and tiles identical); left (Claude): independent review, then enqueue; then the old-location data files in the main checkout go.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1382 | Move the loose `data/source/` files into their publisher folders (one PR) | IN REVIEW — left (Claude): independent review, then enqueue | — |  then delete the old-location data files in the main checkout (the PR description lists them) |

Source: owner 2026-12-03, asked how far the remaining T1333 layout moves go: "move them after but as one pr. also a new
chat will do that we should try to start a nerw chat here soon".

## Work
T1333 left 25 items at the top of `data/source/` instead of in a publisher folder (`data/README.md` "The layout of
`source/`"): `bc_hydrometric_stations.json`, `bc_station_waterbody_type.json`, `hydat.sqlite3` + `hydat.release`,
`bc_places.json`, `bc_bathymetry_sheets.json`, `wsa_bathymetry_maps.csv`, `bathymetry_pdfs/`, `fishing_synopsis*.pdf`,
`dfo_tidal_areas/`, `runtiming/`, `municipal/`, `bc_boundary.geojson`, `bc_outside.geojson`, `bc.pmtiles`, each with
its `.source.json`. Proposed homes (a proposal: check each publisher and licence in `pipeline/common/sources.py`):
`bc/` (sheets, PDF list, PDFs, synopsis, outline), `dfo/` (tidal pages, run-timing), `eccc/` (stations, HYDAT, station
types), `osm/` (places); `municipal/` stays its own folder. ONE PR (owner): every reader through `SOURCE` (AGENTS 36),
no old-then-new fallback (W46), pins re-keyed (no re-upload if the bytes are the same), the T1333 orphan guard green,
`check_data_paths` refusing the old names.

The homes (2026-12-04, checked against `pipeline/common/sources.py`): each dataset's `where` there is its home, one
publisher and one licence per folder. Four differ from the proposal above: the synopsis PDFs go to `bc_copyright/`
(BC-Copyright, not OGL-BC), `runtiming/` to `psf/run_timing/` (PSF permission, not DFO), `municipal/` splits per city
(`abbotsford/`, `burnaby/`, `port_moody/`, `squamish/`, OSM's to `osm/`), `bc.pmtiles` to `protomaps/basemap.pmtiles`.
Not sources, so not in a publisher folder ("industry standard ... very clean", 2026-11-30): the hand-drawn
`manual_streams.geojson` goes to `data/curated/`; the BC outline files (`bc_boundary.*`, `bc_outside.geojson`, built
from the WMU outlines) to `data/generated/`, made by the build.

## Owner
- [x] 2026-12-04 — A stray 215 MB `data/source/basemap.pmtiles` (nothing reads it; the build's basemap is
  `data/generated/tiles/basemap.pmtiles`; not in git, not pinned): delete it? → "A. Delete it (Recommended)"; done by the T1382 lane (owner 11-28: "i allow ledgers for subagents too").

## Acceptance
A side build after the move: `build_parity.py` 0 changed items and 0 boundaries lost against live, identical per-rule
bindings (AGENTS 63), tile feature counts and hashes equal. A fresh clone fetches every file by its pin and builds.

Depends: T1333 step 6. Size: M. Owner: no. Default: the homes above.
