# Where the lists come from

Made 2026-12-22. Nothing here was uploaded to OpenStreetMap.

## names-to-add.csv
One row per official stream that has a line on OpenStreetMap (OSM) and no name on it.

| Column | Source |
|---|---|
| `name`, `fwa_blue_line_key`, `gnis_id` | BC Freshwater Atlas, `WHSE_BASEMAPPING.FWA_STREAM_NETWORKS_SP`, read live from openmaps.gov.bc.ca. Licence: Open Government Licence, British Columbia |
| `name_record`, `name_decided`, `older_names` | BC Geographical Names, apps.gov.bc.ca/pub/bcgnws: the Province's own record of the name, for checking |
| `osm_line`, `osm_line_version`, `osm_line_source_tag`, `name_found_on` | OSM, read live from its API. © OpenStreetMap contributors, ODbL |
| `lon`, `lat` | a point on our line about half way along the unnamed part |

- `gnis_id` is a **feature** id. Its page is `/bcgnws/features/<id>`. The same number under `/names/` is another place.
- `osm_line` is one line of the stream, not all of them. Follow the stream both ways before you name it.
- "Name already near by": an OSM line, water area or river relation near the point has the name (`name_found_on`).
- "No name record matched": the live Atlas layer or the name record did not give one clear match. Look it up first.
- `older_names` are names the Province has withdrawn. OSM may still have one.
- The name itself comes from the Atlas. The licence of the BC Geographical Names web service was not checked, so use it
  to check a name, not as the source of one.

## blank-squares.csv
Federal 1:50,000 map squares with 20 km or more of our streams and over half of them more than 100 m from any OSM line and
not in an OSM water area. Our side: Freshwater Atlas streams as the staging map draws them, without guessed connecting
lines (edge types 1400, 1410, 1425, 1475). Our map leaves out some of the smallest creeks, so the true gap is larger.
OSM side: the Protomaps build of 2026-12-21. A second checker compared 22 spots with live OSM and got nearly the same share, before the final counts were fixed.

## Licences
That OSM accepts the BC licence was read in search results only, not on the page itself. Open that page before any upload.
