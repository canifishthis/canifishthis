# T2174 — RIFFLE, our own river forecast, can run every morning

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2174 | RIFFLE, our own river forecast, can run every morning | IN PROGRESS | | The merge of its pull request; the owner's four steps to turn it on for staging; then the worker's part that writes its forecasts beside the gauges (T2169's `models.json`) |

Release: this release
Affects: repo only

Nothing an angler sees changes: a feeds worker start and a GitHub job, both off.

Source: the owner, 2026-12-31: "We will need to have a way to run our model even if it is a gha or something that pushes to r2." On the plan of four steps, the last to
run it hidden every day after 1.1.0: "Yes you can do all those steps".

## Owner
- [ ] 2027-01-01 — Turn it on for staging: the four steps in `docs/runbooks/riffle.md`

## What changed
- `pipeline/gauges/riffle/`: one run from open data to `riffle.json`, nine days of flow and of the chance of high water for each of 387 gauges. About 15 seconds.
- `.github/workflows/feeds-riffle.yml`: runs it and keeps the result on staging's private R2. Started by the feeds worker, never by a GitHub schedule. Staging only.
- The feeds worker looks each hour from 12:12 to 18:12 UTC (`src/riffle.ts`): while yesterday has no result it starts the run, once more after two hours, then tells the owner.
  **`RIFFLE_RUN` is "off" in both configs**: no request, no file.
- The run leaves the weather it read in the job's folder (`shared.npz`) for the clarity step that will follow it.
- What the model learned is not in this public repository: a 9 MB bundle in `private/feeds/riffle/`.

## Why it is done so
- A missing input stops the run: no forecast is better than a guess. Three inputs have a stand-in the model was tested with (Canada's 2.5 km forecast, the final rain
  analysis, a U.S. temperature analysis). The file names each use and the worker tells the owner, once a month for each.
- Last night's rain analysis is an early version. The state is kept two days back, and those days are read again each morning with the final one.
- A state says which bundle made it; the run refuses another.
- The state is saved last. A run that stops earlier is simply made again.

## Checked
- The same inputs give the numbers the tests of the model were scored on. Autumn 2026, 45 days, 352 rivers: the same error as the tested model, a little less with hourly readings.
- A run on the live sources, 2027-01-01: 333 of 387 gauges in 14 seconds. From a state 88 days old: 2 minutes, and a forecast within 3 % of it on 95 of 100 rivers.
- Not checked: the GitHub job itself. It needs the keys and the two files on R2, so its first run is the owner's step 2.

## Test
`pipeline/tests/test_riffle.py`, `app/workers/feeds/test/riffle.test.ts`. Nothing for a phone.
