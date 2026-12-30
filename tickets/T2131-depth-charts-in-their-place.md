# T2131 — Depth charts lie in their right place and size, and lake depths fit each other

Status: IN PROGRESS — built, in its pull request; the Mac makes the chart files and the depth lines again.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2131 | Depth charts lie in their right place and size, and lake depths fit each other | IN PROGRESS | — | the Mac's chart files, depth lines and data build; merge |

Release: this release
Affects: data

Source: the second bug hunt of 1.1.0 (h6-1 to h6-4, r4-4 to r4-6, y4-3). Owner 2026-12-29, on the findings page: yes.

## What changes
| lake | sheets | was | now |
|---|---|---|---|
| Haslam | 00292801, 00292802 | upside down | laid again |
| Weaver | 00334802 | on the wrong end, turned | laid again |
| Bonaparte | 00135203 | in the middle, upside down | laid again |
| Tatla | 00211601 | upside down | laid again |
| Telhiqox Biny (Tatlayoko) | 00220701 | in the middle | laid again |
| Trout (Kootenays) | 00150501, 00150503 | in the middle; 1.3 times too large | laid again |
| Takla | 00334503 | on the wrong arm | laid again |
| Tutshi | 00223001 | 1.7 times too large | laid again |
| Chehalis | 00255001, 00255002 | 1.5 times too large | laid again |
| Treston | 00319601 | Redsand Lake's drawing over it | laid again on its own drawing |
| Rose Valley | 00205301 | 1.5 times too large | opens as a file only, until the owner chose its place (T1352) |
| Anzac, Euchiniko | 00285402, 00289805 | the same sheet twice | one of the two is left out |
| Sooke | 00214301, 00214302 | measured in 1959, the dam is of 1971 | no chart, depth lines or depths |
| Knot Lakes | 00258401 | every depth line went to the north lake | each lake has its own |

- A lake 6 m deep or less shows no shallow share of a survey under 95 % (a share measured from drawn lines, T1930, is not judged), and no lake over 6 m shows its deepest depth as its average, also when the two
  numbers come from two surveys. Isobel Lake's average (0.3 m) is taken off by hand.
- Left as they are: Sharpe Lake's average (2 of 41 m) and Tobin Lake's (2.7 of 36 m) are odd, not proven wrong.

## How the places were found
The drawn shore was fitted to the lake's outline and looked at on the lake; pictures and numbers in the hunt's files. Treston fits at 0.995 of
its printed scale with its north arrow 3 degrees off north, in one place only. Sheets drawn on staging's files of 2026-12-29.

## For the Mac
1. Make the depth lines and colours again (`placed_contours`, `depth_bands`): Knot Lakes and Sooke change, nothing else.
   `wbk:329504245` (Sooke) must not stand under `digitised.drawn` in `placed/report.json`: the Province's own depth layer would bring the old depths back.
2. Make the chart files again (`python -m pipeline.bathymetry.chart_files`) and look at the 14 sheets above on their lakes.
3. After the data build: Upper Ketcham, Roselle and Nancy show no shallow share; Sooke Lake shows no depth.
