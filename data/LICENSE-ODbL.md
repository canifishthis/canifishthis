# OpenStreetMap-derived data in this repository: ODbL 1.0

Some data in this repository was taken from **OpenStreetMap**: © OpenStreetMap contributors. It is available under the
**Open Database License (ODbL) 1.0**: <https://opendatacommons.org/licenses/odbl/1-0/>
(about OSM's licence: <https://www.openstreetmap.org/copyright>).

The repository is public. The OpenStreetMap-derived data listed below is **offered under the ODbL 1.0**. You may copy,
share and adapt it, but you must credit "© OpenStreetMap contributors", and anything you publish that is derived from it
must also be under the ODbL. This was the owner's decision on 2026-10-28: a record of it, not legal advice.

**Only the files and entries listed here are under the ODbL.** Everything else in the repository has its own terms:
the code, the curation, and data from other publishers (Province of British Columbia under the OGL-BC, the Government
of Canada under the OGL-Canada, the four cities' stream layers under their own open government licences, and so on;
see `NOTICE`). The app's About → Sources and licences page lists those sources and their licences. Taking an ODbL
entry out of a file does not put the rest of that file under the ODbL.

Each file below holds its own licence record in a top-level `_licence` key (a fetched file: in the `<stem>.source.json`
beside it): `spdx`, `attribution`, `applies_to` (which entries or fields), `url`, `publisher`. Loaders skip it
(`pipeline/common/licensed_file.py`, with tests in `pipeline/tests/test_licence_records.py`).

## Committed files

| file | what is OpenStreetMap data | how it was taken |
|---|---|---|
| `data/source/osm/places.json` | the whole list under `places` (name, alternative names, place kind, population, position). `rank` is this repo's own ordering. | Overpass, `data/fetch_data.py` `fetch_osm_places` |
| `data/source/osm/streams.geojson` | every feature (Northrop Channel, Ruskin Channel) | Overpass, by hand (T222); the OpenStreetMap API, by hand (T1800) |
| `data/curated/waters/added_streams.json` | entries in `streams[]` and `name_variants[]` with `source: "osm"` (Northrop Channel, blk -2300000000; Ruskin Channel, blk 355993381). The other entries come from city layers. | built from `streams.geojson` |
| `data/curated/waters/added_lakes.geojson` | features with `properties.source: "osm"`: ids 2 Marsh Pond, 3 Children's Fishing Pond, 4 Cheam Lake, 5 Minnekhada Marsh, 6 Cahilty Lake, 26 Surrey Lake, 27 Salish Pond, 30 to 35 Okanagan River Oxbows (their polygons) | Overpass, reviewed by hand 2026-09-03 (26 and 27: 2026-12-22); 30 to 35 the OpenStreetMap API, by hand (T1806) |
| `data/curated/waters/found_names.json` | each `entries[].names[]` record with `source: "osm"` (182 names). The `municipal` and `gauge` records are not OSM data. | mined from the Protomaps basemap, which is OSM (T224) |
| `data/curated/waters/name_variants.json` | each `names[]` record with `source_label: "OpenStreetMap"` (12 lake names). The file is a plain list, so each record says it itself, and there is no `_licence` key. The other records are not OSM data. | OpenStreetMap, by hand (T200); each record's `source_ref` is the way it was read from |
| `data/curated/waters/cuts.json` | the anchor `coord` of the 55 splits listed in `_licence.ids`. Each was placed on an OSM bridge, dam, weir, falls, rail line or road crossing. | OSM way/node named in the split's `_note`, or an `[osm-candidate]` road × river intersection |
| `data/curated/waters/fwa_corrections.json` | the points of every `draw` piece (Weaver Creek, way 102443571). | the OpenStreetMap API, by hand (T1807) |
| `app/packages/map/src/river-places.json` | the entries under `osm` (16 named fishing places). The entries under `bcfj` and `bcgn` are not OSM data. | the OpenStreetMap API, by hand (T1796); each entry's last value is its element |
| `data/generated/review/tidal/tidal-osm-landmarks.json` | every way in `ways` (curation working file, not shipped) | Overpass, `pipeline/tools/audit/tidal_words.py osm` |

## Built from OpenStreetMap but not committed

Each fetched layer is a file of its own under `data/source/osm/` (gitignored; its licence record in the
`<stem>.source.json` beside it) and goes from there into the published map tiles and the app's data bundle, offered
under the ODbL in the same way. Anyone can rebuild them with `data/fetch_data.py`, or read them from the tiles.

| built layer | shipped as | source |
|---|---|---|
| `restricted_access_areas` (restricted and permit-only land: Coquitlam and other municipal watersheds, DND land, private nature reserves, and the Malcolm Knapp Research Forest, pinned by its OSM element) | tile layer `no_access`; bundle tables `access_area` / `section_access` | Overpass + OSM Nominatim (`fetch_overpass_land_access`) |
| `aboriginal_lands` (only its treaty and nation lands that are no reserve, picked by `osm_id` in area_closures.json; the reserves are federal data, T1647) | tile layer `indigenous_land`; bundle `access_area` (tier `reserve`) | Overpass (`fetch_overpass_aboriginal_lands`) |
| `waterfalls` | not shipped: read by the DFO salmon review suggestions only | Overpass (`fetch_overpass_waterfalls`) |
| `osm/places.json` (above) | bundle `place` table (search) and the `near` place-to-water table | — |
| `found_names.json`, `added_*` (above) | names and shapes in the atlas tiles and the bundle | — |
| `data/source/osm/access_points.json` (T1332: public slipways, marinas, piers, fishing platforms, waterfalls) | release file `water-facts`, its tables `access_osm`, `falls_osm` and `access_points` (its rows whose `source` is `osm`) only (the rest of the file is CC-BY-NC-SA-4.0 / CC0-1.0 / OGL-BC) | Overpass (`data/fetch_data.py --layers access_points`) |

In the app: Roads, towns and land on the basemap. Town names in search. Two side channels (Northrop Channel, Ruskin Channel). Boat launches, marinas and docks. Thirteen lake and pond outlines. Some local water names. Some bridges, dams and falls where a rule starts or ends. A short stretch of Weaver Creek. Some river place names. Land you may not enter, or may enter only with a permit (such as city watersheds and military land). Treaty land and other Indigenous land. Snapshot bundles kept for development under `app/packages/data/dev/*-release/` contain these same tables. The
**basemap** (`protomaps/basemap.pmtiles`, Protomaps) is made from OpenStreetMap. It is a Produced Work that needs attribution: "© OpenStreetMap contributors" appears on the map and on the Sources and licences page; it is not stored here.
Generated by `python -m pipeline.tools.emit.notice` from `pipeline/common/sources.py` (`ODBL_COMMITTED`, `ODBL_BUILT`): add a file or table there.
