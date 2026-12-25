# T1932 — No "Normal" for the days after a flood forecast ends

Status: IN PROGRESS — built 2026-12-25 for the live feed (`fix/T1864-on-v1.0.0`) and for main

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1932 | No "Normal" for the days after a flood forecast ends | IN PROGRESS | fix(T1932) | the owner's feeds worker deploy, with T1864 and T1904 |

Release: this release
Affects: both apps

Source: bug hunt r47-map-1 (high, live). COFFEE's flood forecast ended on Monday; Tuesday came from ELF, a low-water model that knows no rain. A creek
in a storm was "far higher than normal" on Monday and "normal" on Tuesday. Nobody forecast that.

## Owner

- [x] 2026-12-25 — "Stop saying 'Normal' on Tuesday when the flood forecast ends Monday?" → **"Yes, say 'no estimate' for those days"** (a decision card).
  The card said: it goes into the same feed worker deploy as his two other yeses, and about 49 waters lose their answer from Tuesday on.
- [x] 2026-12-25 — q-words-105, "The River Forecast Centre’s file can be late, or its list of rivers can be empty. [...] Say “no estimate” then
  too?" → **"Yes, say “no estimate”"** (the findings page).
- [x] 2026-12-25 — isbug-r57-eve-1, under Change the page said "NO ESTIMATE" and then ELF's rise → **"Yes, fix it"** (the findings page): PR 1349.

## What changed
- `afterFlood` in the feeds worker (`change.ts`): where COFFEE or CLEVER has a current run at a gauge, ELF gives no day there. The app then says
  "NO ESTIMATE", as it does for every day without a forecast. The map leaves the river grey on that day.
- Asked of the run, not of an earlier day in the list (bug hunt r48-deploy-1): on the flood forecast's own last day the list, which starts
  tomorrow, holds none of its days, and "Normal" came back. The same when the gauge has no reading to scale COFFEE by.
- A flood forecast that is late, or has no file: no answer for any of the ten days, and no "change" sentence. A list of rivers that comes back
  empty: the last rows are kept (`keepFlood`), as for a list that fails.
- ELF's own change goes too on such a gauge (bug hunt r57-eve-1). It stood under "NO ESTIMATE" as "ELF: rises to about 100% more than today's
  flow", without its warning. Only on main: the copy for the live feed (32c51ad91) does not have this one.
- After 14 days without a new run the flood season is over and ELF speaks again. 14 is Claude's number.
- The tenth day stays: no flood model reaches it, so ELF alone was always meant to give it (T177).
- A gauge that no flood model forecasts keeps all its ELF days.
- It only works together with T1904 (no level from ELF): without it, Tuesday would be "Lower than normal", by water level.

## Checked
- Worker gauge tests on both branches; on the live branch also the test that compares the worker with the Python program. The tried fix on the feed of
  2026-12-24: 27 gauges lose the days after the flood forecast, 58 of 3,788 stretches have no answer for that Tuesday
  (`bug-hunt/checked/r47-map.md` in the project files).

## Test on the Mac
None.
