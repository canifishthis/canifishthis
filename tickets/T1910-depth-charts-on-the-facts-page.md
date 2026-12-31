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
- A lake with a chart has a small scroll icon under the Layers button of its Facts map (jasij 2026-12-31: "Looks bad above mapbox"). It opens "Depth charts" at the foot of the map:
  small pictures of the charts, "Map only" first. Phones: one row that moves sideways. Wide screens: a grid, nothing to scroll.
- A chosen chart lies on the map at its place, whole sheet, north up. "White paper" turns its white ground on or off.
- "Open the chart" shows the whole chart full screen: the phone's own PDF viewer, a browser tab on the web.
- A chart with no sure place on the map opens as a file only. An unknown year or unit is not said.
- A lake cut into parts (Babine, Shannon) shows the whole lake's charts on every part. 45 lakes in charts.json are not waters in the app, so
  their charts are made but nothing opens them.
- The lake's outline lies over the chart, thin and see-through, in the pink of an opened water (`SHORE_PX`, `scan.ts`). On a lake cut into parts it is the opened part's.
- A lake with a chart but no depth lines in the app gets a Facts map too (its outline and the chart).
- Babine Lake's 1964 drawing is uneven, so its map picture is bent to the real shore by 80 pins, 66 of them on the shore (`bend` in charts.json; jasij 2026-12-31: "Sure you can bend it if it needs it"): the drawn shore
  is 68 m from the real one at the median, 326 m at 95 % (four corners: about 200 and 590). Nilkitkwa Lake, on the same sheet, shows that entire chart at the same place
  (jasij 2026-12-31: "It doesn't need to be cut out. Could just be entire chart too?"): its small outline lies on the lake, 62 m at the median, and its depths are in the bigger drawing beside it.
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
1. `scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files --fresh` (without `--fresh` a picture made before is kept, also an unbent one)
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
- [x] 2026-12-31 — what is wrong in rc 4 on an Android phone? "Numbers overflow in depth / The chart on map looks way blurier the pdf. Also the chart pdf should be more zoomable also babine
  lake chart doesn't go on map." and "On depth I keep getting weak signal indicating on screen when I go to the tab when I don't have weak signal". All five fixes: "Yes, all five",
  with the words "Weak GPS signal. You were here at 10:05 a.m. PT." and "look at compression without loss and maybe ways to sharpen?" The boxes round the numbers, shown beside
  today's (`number-boxes-today-and-fixed.png`): "Yes, use these".
- [x] 2026-12-31 — the button: "A: under Layers", of three pictured places.
- [x] 2026-12-31 — "can we have the lake outline go over top of the chart maybe thinly? So we can see the edge easier." Of three pictured outlines: "C: wide, see-through pink", then
  "No thin see through" (2 px, half seen; `outline-thin.png`).

## The second round (rc 4, 2026-12-31)
- **Sharper.** The map's picture is 3,600 dots long, as the PDF, and was 2,000. Without loss, on 12 charts: 54 KB before, 115 with the edge as it was, 74 with the edge in squares of 4
  dots. The edge shows only with the white paper off; its steps show only zoomed far in.
- **Smaller PDFs.** JBIG2's lossless coder in place of G4: 572 KB to 370 on the same 12, each page read back and compared dot for dot at every making. It needs `brew install jbig2enc`.
- **Charts made again** have another address (`?v=`, from the index), so a phone and a server on the way fetch them again.
- **Babine Lake** (00329001): one sheet 60 inches wide. Only the lake's part of it is laid down (`cut`), fitted to our shore as the map draws it: middle miss 81 m, 95 of 100 within
  335 m; its scale is within 1 % of the printed bar. The sheet prints "Depth contours in metres"; the row said feet. The small lake drawn beside it (Nilkitkwa) lies on the land.
- **Boxes round numbers** (Depth and Stocked) are as wide as their digits need; Android drew them at half their size. The single marks keep their size on a phone.
- **The place is lost** only once rough readings have come for 30 seconds with no good one between.
- Not checked: a phone (JBIG2 in both phones' PDF viewers above all), and the originals, which are only on the Mac.
