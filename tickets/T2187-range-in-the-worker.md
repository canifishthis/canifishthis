# T2187 — The worker passes on how low and how high RIFFLE's days may come out

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2187 | The worker passes on how low and how high RIFFLE's days may come out | IN PROGRESS | | The merge of its pull request |

Release: this release
Affects: repo only

Nothing an angler sees changes: `RIFFLE_SHOW` stays off in both configs.

Source: the owner, 2027-01-01, on a card about the range around the forecast on normal rivers: "Yes, line with a range".

## What changed (`app/workers/feeds/src/gauges/models.ts`)
- RIFFLE's `from` and `to` (T2185) go into the gauge's own file as the run's low and high, of flow or of level. The app's chart reader takes both already (`data/src/feed/http.ts`).
- Below a dam only the dam's own range counts. Where that could not be worked out there is none.
- A file with half a range, or one that leaves out its own forecast, is refused whole.

- RIFFLE's job keeps each end on its own side of the rounded forecast (`run.py`): one level gauge a millimetre off would have cost the whole file.

## Checked
The run of January 1, 2027, made again on a cloud machine with main's code: the worker takes the file whole, 281 flow gauges with a range. Not seen on a chart.

## Test
`pipeline/tests/test_riffle.py`,
`app/workers/feeds/test/gauges.models.test.ts`. Nothing for a phone.
