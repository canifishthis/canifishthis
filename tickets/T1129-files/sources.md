# Where the lists come from

Made 2026-12-22. Nothing here was uploaded to OpenStreetMap.

## names-to-add.csv
One row per line on OpenStreetMap (OSM) that has no name and lies on an official stream. A stream is often many lines.

| Column | Source |
|---|---|
| `name`, `fwa_blue_line_key`, `gnis_id` | BC Freshwater Atlas, `WHSE_BASEMAPPING.FWA_STREAM_NETWORKS_SP`, read live from openmaps.gov.bc.ca. Licence: Open Government Licence, British Columbia |
| `name_record`, `name_decided`, `older_names` | BC Geographical Names, apps.gov.bc.ca/pub/bcgnws: the Province's own record of the name, for checking |
| `osm_line` (put https://www.openstreetmap.org/ in front), `osm_line_version`, `osm_line_km`, `osm_line_source_tag` | OSM, read live from its API. © OpenStreetMap contributors, ODbL |
| `metres_from_atlas_line`, `share_on_named_stream`, `share_of_stream_covered` | measured: middle distance, share of the line within 60 m, share of the stream it covers |

- `gnis_id` is a **feature** id. Its page is `/bcgnws/features/<id>`. The same number under `/names/` is another place.
- "Ready": 90% of the line or more is on the named stream, it runs along it, and its middle distance is 20 m or less.
- Checked a second way: of 60 ready lines picked at random, 59 have the named stream as their nearest Atlas line for 90% or more.
- `older_names` are names the Province has withdrawn. OSM may still have one.
- The name itself comes from the Atlas. The licence of the BC Geographical Names web service was not checked, so use it
  to check a name, not as the source of one.

## names-that-differ.csv
Official streams with another name on OSM. The verdicts are proposals. Each row has the name record and the OSM objects.

## lake-names.csv
Three sources count, all Open Government Licence, British Columbia, in the B.C. data catalogue on 2026-12-24: "Bathymetric Maps - Open" (chart
titles, with the PDF link), "Lake Inventory Surveys" (`WHSE_FISH.FISS_LAKE_SURVEYS_SVW`, the title of the survey, only where its lake
shape is at least 30% the same as ours) and "Recreation Polygons" (sites within 50 m of the lake). Not used, because the catalogue
says "Access Only": stocking records, the labels of the depth contour layer (`BATH_LAKE_BATHYMETRIC_SP`) and BC Geographical Names.
A person still has to look: a survey can be filed under the wrong lake.

## blank-squares.csv
Federal 1:50,000 map squares with 20 km or more of our streams and over half of them more than 100 m from any OSM line and
not in an OSM water area. Our side: Freshwater Atlas streams as the staging map draws them, without guessed connecting
lines (edge types 1400, 1410, 1425, 1475). Our map leaves out some of the smallest creeks, so the true gap is larger.
OSM side: the Protomaps build of 2026-12-21. A second checker compared 22 spots with live OSM and got nearly the same share, before the final counts were fixed.

## Licences
That OSM accepts the BC licence was read in search results only, not on the page itself. Open that page before any upload.
