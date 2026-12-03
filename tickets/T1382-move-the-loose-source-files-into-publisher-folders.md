# T1382 — Move the loose `data/source/` files into their publisher folders (one PR)

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1382 | Move the loose `data/source/` files into their publisher folders (one PR) | OPEN | — | after T1333 step 6 and the swap to ~/dev/personal/canifishthis; a new chat, one PR |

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

## Acceptance
A side build after the move: `build_parity.py` 0 changed items and 0 boundaries lost against live, identical per-rule
bindings (AGENTS 63), tile feature counts and hashes equal. A fresh clone fetches every file by its pin and builds.

Depends: T1333 step 6. Size: M. Owner: no. Default: the homes above.
