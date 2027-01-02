# T2176 — The gauge page carries the River Forecast Centre's own words, folded

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2176 | The gauge page carries the River Forecast Centre's own words, folded | IN PROGRESS | | The merge of its pull request |

Release: this release
Affects: both apps

Found while T2169 was built: a gauge's own page drew CLEVER, COFFEE and ELF with none of the Centre's words beside them, which a river's page has under "Sources and notes".

## Owner
- [x] 2027-01-01 — Fix the gauge page's missing credit for the Province's forecasts in 1.1.0? → "Yes, fix it in 1.1.0" (2027-01-01); "Credit should be collapsed though" (2027-01-01)

## What changed
- Under the gauge page's chart the fold "Sources and notes" holds the Centre's disclaimer, whole, while one of its forecasts is drawn. No new words.
- The fold is a file of its own (`Fold.tsx`), so the website's gauge page does not load the river page's panel for it.

## Test
`ui-native/src/GaugeReading.test.tsx`. Release pass, on a phone: open a gauge's page with a forecast, open "Sources and notes" under its chart.
