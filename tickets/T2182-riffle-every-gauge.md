# T2182 — RIFFLE on nearly every gauge, at each new weather forecast

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2182 | RIFFLE on nearly every gauge, at each new weather forecast | IN PROGRESS | | The merge of its pull request; then the worker's side (T2181); the owner's steps in `docs/runbooks/riffle.md`, with the new files |

Release: this release
Affects: repo only

Nothing an angler sees changes: the job is still off.

Source: the owner, 2027-01-01: "We want it on every gauge." "Level should use same forecast but there will be a cross sectional area function from level for flow?" On
running every 3 hours: "Maybe only run it when a new weather forecast is released?"

## What changed
- **Level-only gauges** (`levels.py`): 47 that measure no flow, and the Fraser at Mission and at Port Mann (told by level even if their
  flow is sent again). The level becomes a flow through the gauge's
  own line, goes through the same forecast, and comes back in metres. The flow is never told: where none was ever measured the line is a guess.
- **Five new flow gauges**, with what like rivers nearby taught the model.
- **Missing readings** (`gaps.py`): today's flow is told from the last reading, like gauges, rain and melt, for up to 90 days. Past 3 days the forecast says `unsure`.
- **Four runs a day** (`moved.py`): each takes the newest U.S. weather run that is out and the readings so far, and moves the morning's forecast with them.
- The file says which weather it used (`weather`), to what hour the gauges were read (`readTo`), and `level` in metres in place of `flow` where that is all a gauge sends.
- The state keeps 98 days instead of 31, to fill the gaps from. New `bundle.zip` and `state.npz`: the two go up together.

## Reach
403 of the app's 425 gauges had a forecast in a run on the live sources on 2027-01-01, 333 before. The 22 without: the sea's tide (Fraser at Steveston and like), reservoirs,
no readings for over 90 days, or a level that the forecast told worse than "it stays".

## Checked
- The finished code on past days, August 2025 to December 2026 (104 days, known gauges). Right low, normal or high for today and the next three days: morning 94.6, 89.9, 86.5,
  83.7 in 100; with the evening's readings and weather 98.3, 92.8, 88.6, 85.3. Three days ahead after 1, 14 and 60 days without readings: 83, 77 and 69.
- Level-only gauges: 9.7 cm off three days ahead, 18.7 for "the level stays".
- A run on the live sources: 19 seconds.
- Not checked: the GitHub job itself, and the levels' half share (`SHARE`), which was chosen on the same past days it is scored on.

## Test
`pipeline/tests/test_riffle.py`. Nothing for a phone.
