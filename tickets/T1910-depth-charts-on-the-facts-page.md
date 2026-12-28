# T1910 — the Province's depth charts on a lake's Facts page

Status: IN PROGRESS — left: a look on a real phone, on the release candidate.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1910 | the Province's depth charts on a lake's Facts page | IN PROGRESS | — | left: a look on a real phone, on the release candidate |

Release: this release
Affects: both apps, data

Source: owner 2026-12-24 (findings page q-charts-1). 2,680 scanned charts are matched to their lakes (T1648 work, project
files `depth-charts/`). Offline by region is T1911; where each chart lies on the map is T1912.

## What it does
- A lake with a chart has a small scroll icon at the bottom left of its Facts map. It opens "Depth charts" at the foot of the map:
  small pictures of the charts, "Map only" first. Phones: one row that moves sideways. Wide screens: a grid, nothing to scroll.
- A chosen chart lies on the map at its place, whole sheet, north up. "White paper" turns its white ground on or off.
- "Open the chart" shows the whole chart full screen: the phone's own PDF viewer, a browser tab on the web.
- A chart with no sure place on the map opens as a file only. An unknown year or unit is not said.
- A lake cut into parts (Babine, Shannon) shows the whole lake's charts on every part. 45 lakes in charts.json are not waters in the app, so
  their charts are made but nothing opens them.
- A lake with a chart but no depth lines in the app gets a Facts map too (its outline and the chart).
- "Chart dated" is the year the lake was surveyed, as in the menu; it was the year the sheet was drawn (Heffley: 1950 and 1979 on one page). The data build puts it right.
  The shallow share and the depths read off a chart in `lake_surveys.json` say the survey's year too. A chart that prints none (Kitwanga, Rainbow, Diana) gives none; Rainbow's two depths
  keep 1972, the year of the survey table.
- Diana Lake (00302001) is drawn in feet as its chart prints: its vector file says metres, and it was drawn 3.3 times too deep (`placings.UNITS_RULED`).

## Files
`pipeline/bathymetry/chart_files.py` makes them from `data/curated/bathymetry/charts.json` and the chart PDFs, outside git:
`index.json` (`depth-charts/1`), `pdf/<sheet>.pdf` (1-bit, about 48 KB), `map/<sheet>.webp` (black ink with a white edge, about 50 KB),
`far/<sheet>.webp` (the same small and bold, about 20 KB, for the whole sheet on a small map),
`thumb/<sheet>-<wbk>.webp`, `lake/<wbk>.webp`, and `region/<r>.pack` for T1911. They live in the data bucket under `charts/`, beside the
release and never part of it. Both upload scripts leave `charts/` alone.

## The Mac makes and uploads the files (once, and again when charts.json changes)
About 330 MB in all, 15 minutes with 4 workers. A chart that fails is named and then no index is written, so nothing can go up.
1. `scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files`
2. `deploy/staging/charts.sh` puts them on staging. Production is the owner's: `deploy/prod/charts.sh` copies staging's.

The files are on staging since 2026-12-26: 2,662 charts, made from cb03e5ec5, which holds the last change to charts.json. After the 1.1.0 data build is
promoted, `test_the_committed_list_has_the_releases_regions` (`--with-data`) says whether a lake changed its region. It fails: mend `regions` in charts.json, make and upload again.

## Owner
- [x] 2026-12-24 — add the charts? "Yes we want to add them. Also we want to add the PDFs to the fact page. Basically any lake that has one should be able
  to switch the the pdf. In general this works when online but users should have to download the bathy maps maybe by region. Also we really
  need to compress the PDFs as much as possible they should compress really well. Also make sure depth is correct obviously. It would be cool to
  geolocate them too (matched the pdf onto the lake they match so users could click a button the see the pdf on the map in the facts page."
- [x] 2026-12-24 — which release? "Both in 1.1.0".
- [x] 2026-12-24 — the look: "It would be nice to be able to see entire document with white background in the location or turn off white background. Also need
  the contrast better. The buttons on the map were invasive and makes map hard to use. The tabs below I think are just hard space wise on smaller
  phones. Maybe a small icon on map opens a menu to show the scans."
- [x] 2026-12-24 — turn the map to the chart? "Not this design we want north to stay up. If people want to read it we have a way to open the file somehow"
- [x] 2026-12-24 — the menu: "A: a row of small pictures"; on wide screens "Or actually a grid for desktop instead ofr more just to avoid having to scroll",
  "So only A then", "Only need a grid if there is enough" (one row while the pictures fit the width).
- [x] 2026-12-25 — the 86 charts the Province has not marked open: "Keep everything as it is" (they are in the app).
- [x] 2026-12-25 — the words, shown with the pictures of the built screens? "Yes they look good." (Depth charts, Map only, no scan, White paper, Open the chart, Remove the chart, Done, file only, opening)
