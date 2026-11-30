# T1298 — Boat ramps, docks and campsites from OpenStreetMap
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1298 | Boat ramps, docks and campsites from OpenStreetMap | OPEN | — | after 0.10.0: data into the tiles, shown on the Info map and card (T1297); stocking records with it |

Owner 2026-11-29: "we could add a bunch of data from openstreetmap? It could be added to the tile maybe like max depth, boat ramps etc etc etc all the stuff we wanted. We could also get the agent to add a map with the chart and boat ramps/docks etc into the info card?" The map and depth facts are T1297; this is the OpenStreetMap part. Self-hosted, with the ODbL credit.
2026-11-29 (T1328 inventory): the OSM points are already fetched, FWA gpkg layer `water_access_points` (742 boat launch, 208 marina, 42 fishing platform, 15,712 pier); campsites are not; the open Recreation Sites subset (OGL-BC) adds launches, docks and campsites. Data work is T1328's.
