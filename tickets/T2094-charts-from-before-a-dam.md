# T2094 — Six more depth charts from before a dam are left out

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2094 | Six more depth charts from before a dam are left out | IN PROGRESS — built, in its pull request | — | the merge; then the chart files made again and uploaded (Mac, owner) |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-old-charts on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
  Only the six named sheets. Tahtsa, Tetachuck and Seton wait for pictures from the Mac.

## What was wrong
- Depth charts from before a dam are still shown on the Arrow Lakes, Whitesail and Clowhom. You said yes to hiding depths that were measured
  before a dam, and 13 charts were left out. Six more sheets were missed: Upper and Lower Arrow Lake (1949), Whitesail Lake (1951) and
  Clowhom Lake (1950). The Keenleyside Dam opened in 1968 and raised Lower Arrow by about 12 m.

## Work
- Leave out the six sheets, with the reason, as was done for the other 13. The Mac’s pictures decide about the other three lakes.

## What it does now
The six sheets are in `left_out` of `data/curated/bathymetry/charts.json`, each with its reason. No other sheet changed.
The four lakes have no other chart, so they offer none. 2,656 charts on 2,344 lakes are left, 24 are left out.

| sheet | lake | surveyed | the dam | proof of the dam |
|---|---|---|---|---|
| 00295001, 00295002 | Lower Arrow | 1949 | Keenleyside, 1968 | 1, 2 |
| 00323701, 00323702 | Upper Arrow | 1949 | Keenleyside, 1968 | 1, 2 |
| 00173101 | Whitesail | 1951 | Kenney, water held from 1952 | 3, 4 |
| 00098101 | Clowhom | 1950 | Clowhom, 1952 (or 1954) | 5 |

The survey years are those the chart list held, read off the sheets for T1912. The dams, looked up on the web 2026-12-29:
1. BC Hydro, https://www.bchydro.com/community/recreation_areas/hugh_keenleyside_dam.html: "declared operational on October 10, 1968";
   the reservoir reaches 232 km north to Revelstoke, so both lakes are in it.
2. https://en.wikipedia.org/wiki/Arrow_Lakes: two lakes became one, the water rose 12 m "above natural levels".
3. B.C. Geographical Names, https://apps.gov.bc.ca/pub/bcgnws/names/9151.html: Kenney Dam "begun in 1951, pondage beginning 1952,
   construction completed 1954".
4. https://en.wikipedia.org/wiki/Nechako_Reservoir: the reservoir includes Whitesail Lake. How far that lake rose was not found.
5. https://a100.gov.bc.ca/pub/acat/documents/r40679/Clowhon_05.CL.01_1388415872312_8414187995.pdf, page 1: the dam, 21 m high, "initially
   constructed in 1952, impounds Lower Clowhom Lake"; its Appendix III says "BUILT IN 1954". Both are after the survey.
   https://en.wikipedia.org/wiki/Clowhom_Lake: the reservoir "was formerly two lakes".

## On the Mac, after the merge
From a checkout that holds this change (`main`, or `release/1.1.0` once it is there). Nothing of this was run in the cloud.
The two lines that delete are needed: the maker deletes nothing, and the check refuses a file of a chart left out.
```
S=~/data-offgit/bc-depth-charts
for s in 00295001 00295002 00323701 00323702 00173101 00098101; do find "$S"/{pdf,map,far,thumb} -name "$s*" -delete; done
rm -f "$S"/lake/{328961720,328961689,329645532,329197060}.webp
scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files
.venv/bin/python -m pipeline.bathymetry.chart_files --check
deploy/staging/charts.sh --dry-run
deploy/staging/charts.sh
```
Then, before 1.1.0 goes to the stores, **the owner** (it may already be on his list; once is enough, after staging):
`CONFIRM_PROD=canifishthis.ca deploy/prod/charts.sh --dry-run`, then the same without `--dry-run`.
- `--check` must say "2656 charts, whole". Regions 2, 4 and 6 get new packs.
- The upload deletes nothing: the old files stay on staging and go along to production, but no index names them, so the app never shows them.
- No data build is needed. The next one sees the changed list and runs its last stage (deliver) again; no answer changes by it.

## Acceptance
- `test_a_lake_a_dam_raised_offers_no_chart_of_the_old_smaller_lake` (`test_bathymetry_charts.py`): failed on the old list with the six sheets,
  passes now.
- Not checked: the printed sheets themselves (the cloud cannot open them), the chart files, the app.
- [x] A test that fails today and pins this: A lake that a dam raised does not offer a chart of the old, smaller lake.

Size: S.
