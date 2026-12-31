# T1912 — where each depth chart lies on the map

Status: IN PROGRESS — left: a look on a real phone, on the release candidate (T1910).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1912 | where each depth chart lies on the map | IN PROGRESS | — | left: a look on a real phone, on the release candidate (T1910) |

Release: this release
Affects: data

Source: owner 2026-12-24 (T1910): "geolocate them too (matched the pdf onto the lake they match …)".

`data/curated/bathymetry/charts.json` (`depth-chart-list/1`): per sheet its year, unit, the fishing regions of its lakes (as the release has them; a test compares), and per lake the four corners of the sheet
(lon, lat) of the page as a viewer shows it, or null. Every place was made by a program (the drawn shore laid on our lake's shore) and the 702 that did not pass the
measure were each looked at. A place that looked wrong was made again by a second program and looked at again; what was still wrong is null.
The proof pictures and scripts: project files `depth-charts/`.

In it (T2094 left out six more, 2026-12-29): 2,652 charts on 2,343 lakes, 2,710 places on the map, 126 opened as a file only (Babine Lake placed 2026-12-31, T1910),
24 charts left out by name and reason (19 surveyed
before a dam changed the lake, one drawn while the reservoir was nearly empty, 4 whose lake is not sure).

`chart_files` refuses a place whose proportions are not the page's, and a sheet where two lakes lie on one drawing.
On 11 sheets of several lakes the small lake had been laid on its neighbour's drawing (Deer Lake on Trout Lake's: the wrong depths). Each was
fitted again to its own drawing, 2026-12-26. Upper Wolverine Lake is not drawn on 00321001 and was taken off it. Ryder Lake (00203701) was
7 times too large: laid by its north arrow and our shore (its printed volume and depth fit our 5.9 acres, not the printed 26.4).
The Surveyors Lakes sheet (00319001) says itself that a reservoir flooded these lakes: left out, as the others from before a dam.
Twenty survey years were wrong, put right 2026-12-26: 19 were another number on the sheet (most the air photo its shore was drawn from; Lillooet
Lake, 00331701, said 2000 for 1951), Hawk Lake (00355401) had none and prints 1996. All read by eye on the PDF. The year is the DATE of the title block, or the survey the sheet names.

A re-run never overwrites a row: edit by hand through `pipeline.common.curated_write`.
