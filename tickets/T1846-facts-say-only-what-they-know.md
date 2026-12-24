# T1846 — Facts repeat odd records: a cloudy Quesnel Lake, "recent" counts of 1994, fish last seen in 1901

Status: IN PROGRESS — built, in its pull request; the data parts show after the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1846 | Facts repeat odd records | IN PROGRESS | — | the pull request, then the next data build |

Release: this release
Affects: data, both apps

Source: the bug hunt (r19-outliers-3, -4 and -6), confirmed by the owner on the findings page.

## What was wrong
- Quesnel Lake: "See down to 1.2 m, cloudy". It was read four times on 1973-07-09 (8.5, 6.7, 5.5 and 1.2 m); the last by its number won.
- Nanaimo River chinook: "Recent counts are lower than the years before", about counts of 1992 to 1994.
- 36 salmon runs on 24 waters have a peak outside their own dates (Keith River coho: Sep 21 to Oct 27, peak Oct 31). The peak came from fewer years.
- Fleming and Cheztainya lakes: fish "last seen 1901". The source writes 1901-01-01 for "no date".
- Goldstream River near Revelstoke lists chinook, coho and chum, where no salmon can go.

## What changes
- `pick_latest` takes the middle clarity reading of the latest day (of an even count, the clearer of the two in the middle): Quesnel Lake 6.7 m, clear.
- `runCounts` says "recent" only when the last three counted years are of the last ten years. The count and its year stay.
- `dfo_records`: a peak outside the dates takes dates and peak from the years that have both, when there are three or more; else no peak is said.
- `NO_DATE`: a record of 1901-01-01 stays, without a year.
- `WRONG_WATER`: the Province's survey 281410 is left out. It is named "Goldstream River adult counting fence improvements" and lists the four fish of
  the Goldstream near Victoria. No paper states the mix-up; the grounds are the name, the fish and Grand Coulee Dam.

## Not changed
Other single records above the dams (Upper Arrow Lake chum 1949, Columbia River chinook 1981 and steelhead 1984) and Hanna Creek's sockeye dated 2026:
nothing shows what the right record is.

## Owner
- [x] 2026-12-23 — Is it a bug that Quesnel Lake is called cloudy from the odd one of four readings? (r19-outliers-3) yes
- [x] 2026-12-23 — Is it a bug that a run's peak is outside its dates and that counts of 1994 are "recent"? (r19-outliers-4) yes
- [x] 2026-12-23 — Is it a bug that fish were "last seen 1901" and that salmon are listed near Revelstoke? (r19-outliers-6) yes
