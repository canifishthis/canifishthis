# T1930 — The shallow part of a lake is measured from its depth lines

Status: IN PROGRESS — built 2026-12-25, waits for the 1.1.0 data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1930 | The shallow part of a lake is measured from its depth lines | IN PROGRESS | feat(T1930) | the data build and its checks (below) |

Release: this release
Affects: data

Source: r38-tabs-4 of the bug hunt: on Facts, "Shallow shoal" was the deep part, or another lake's number, on some lakes (T1648).

## Owner

- [x] 2026-12-24 — r38-tabs-4, wrong "Shallow shoal" numbers → **yes, "Could we calculate the shallow shoal ourself?"** (his findings page).
- [x] 2026-12-25 — q-words-95, "measure the shallow part of a lake ourselves, now or later?" → **"Yes, in 1.1.0"** (his findings page). The card said: 105 more
  lakes show it, the data build waits for this step, and a lake with no line near 6 m shows nothing.

## How it works
- The share is the water inside the lake's own line at 6 m or 20 ft (6.096 m), over all its charted water. It is measured on the colour bands the map draws
  (`placed_contours.shoal`), cut to the lake's outline, because the bands are drawn 2 m past the shore.
- No number is measured when no line lies within 0.5 m of 6 m, or when the chart covers under 90 % or over 125 % of the lake (Campbell Lake's covers 5 %).
- `deliver water_facts` puts the measured share in place of the Province's. A chart prints the year it was drawn, most often one or two years after
  the survey, so the year we say is the lake's own survey year when it fits the chart (0 to 3 years before it), else no year. A lake we cannot measure keeps the Province's
  number, if it has one. The measured share also wins over a share written by hand in `lake_surveys.json` (T1648).
- The app does not change: "Shallow shoal", "N% of the lake" and the survey year read the same field.

## Checked in the cloud, on the tiles of staging release r-82fc4a03690c
- About 430 lakes get a measured share; about 65 of them show none today. The card's 105 did not yet leave out charts that cover only a part of a lake.
- Lakes under 150 ha: half are within 1 point of the Province's number. About 27 lakes, large ones too, differ by more than 10 points. There our bands' mean
  depth agrees with the Province's own mean depth, and many of its shares are the deep part (Humamilt 71 %, ours 31 %; Quatse 17 %, ours 49 %).
- The producer itself ran on test lakes only: the placed set needs the Mac's sources.

## Checks after the data build
- `report.json` of the placed set, `shoal.said`: about 430. Under 350 or over 500, stop.
- The `water_facts` step prints `shoal_new` (about 65) and `shoal_over_10_from_the_survey`. Over 80 lakes there, stop. It counts from the corrected
  T1648 numbers, so fewer than 27 is right.
- Facts of Quatse Lake say about 49 %, Humamilt Lake about 31 %.
- Tests: `test_bathymetry_t1289_bands.py`, `test_water_facts.py`, `test_lake_facts_t1269.py`.
