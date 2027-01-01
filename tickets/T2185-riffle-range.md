# T2185 — RIFFLE says how low and how high each day may come out

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2185 | RIFFLE says how low and how high each day may come out | IN PROGRESS | | The merge of its pull request; then the owner picks how the range looks in the chart, and the worker passes it on |

Release: this release
Affects: repo only

Nothing an angler sees changes: the job is still off, and the worker does not pass the range on yet.

Source: the owner, 2027-01-01: "Also on normal rivers the forecast could have uncertainty bands instead maybe?"

## What changed
- `from` and `to` beside `flow` or `level`, one number per day: between them lie 8 of 10 days (`ranges.py`). Not at a gauge marked `unsure`, nor at one whose last day is missing.
- New `bundle.zip` and `state.npz` (the two go up together).

## Checked
Learned on 2023 and 2024, checked on 2025 and 2026: 78, 76, 78 and 79 of 100 days inside for today and the next three, 78 to 79 for the days after. Under 300 km2 and when a
big rise is told about the same. Of the days that became high water only 65 in 100 were inside a day ahead and 49 three days ahead; the rest came out above. Level gauges, on the
finished code: 82 to 91.
Not checked: the GitHub job itself. The widening of days 6 to 9 (`WIDER`) was chosen on the 35 past days it is scored on.

## Test
`pipeline/tests/test_riffle.py`. Nothing for a phone.
