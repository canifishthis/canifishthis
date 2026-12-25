# T1952 — Change says when the flood forecast is late or missing

Status: DONE — merged 2026-12-25 (bbf6792bd, PR 1358)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1952 | Change says when the flood forecast is late or missing | DONE | bbf6792bd | — |

Release: this release
Affects: both apps

Source: bug hunt r57-eve-1, the words. Under Change the page said "The gauges here have no forecast running. The River Forecast Centre makes forecasts
only in some months." on a day when a flood forecast was due and had not come.

## Owner

- [x] 2026-12-25 — q-words-117, "The new words", on the findings page → **a**: "The app cannot show an expected change now. The flood forecast is late or missing."
  In the other months the words of today stay.

## What changed
- The feed worker marks a gauge `floodLate` in the index: a flood model (COFFEE, CLEVER) forecast it in the last 14 days (T1932), and none has a run to use now.
- Under Change, with no answer, the page says the new words where a gauge here is marked. An answer from another gauge stands as before.

## Not changed
- A flood forecast that is there and can't be used, for the gauge itself has sent no flow: the words of today. No words are agreed for it.
- The coming days say "no forecast that far ahead", as before. The page shows the new words once the new feed worker runs; app 1.0.0 passes over the mark.

## Checked
- Tests of the rule in the worker and of the words in the app. Not on the live feed: on the day it was built no flood forecast was late.

## Test on the Mac
None: words only.
