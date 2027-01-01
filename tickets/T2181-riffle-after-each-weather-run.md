# T2181 — RIFFLE runs after each new weather forecast, and covers gauges with a level alone

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2181 | RIFFLE runs after each new weather forecast, and covers gauges with a level alone | IN PROGRESS | | The merge of its pull request |

Release: this release
Affects: repo only

Nothing an angler sees changes: `RIFFLE_RUN` and `RIFFLE_SHOW` stay off in both configs.

Source: the owner, 2027-01-01: "Okay could we run forecasts more often then? Like every 3 hours or something?", then "Maybe only run it when a new weather forecast is released?";
on its reach: "We want it on every gauge." and "Level should use same forecast but there will be a cross sectional area function from level for flow?"

## What changed
- **The start** (`app/workers/feeds/src/riffle.ts`): the worker looks every hour. Where the last file of a newer U.S. weather run is out, it starts one RIFFLE run for it, and once more
  after two hours without a result. Canada's forecast is there an hour earlier, and a run goes on without it.
- **What the owner is told:** a start that GitHub refuses, at once. Weather that is late, or runs that bring nothing, once two runs are missed within three days, for the next run makes one good.
- **The score:** only the run with the weather of 06 UTC is kept for it. A later one knows water that CLEVER and COFFEE did not.
- **The file's new parts** (`gauges/models.ts`): `weather`, which must be there; `level` for a gauge that measures no flow, ranked against its own level record and drawn on its chart. It has no rank
  where the gauge has been silent for over a week, or where the forecast starts further from the reading than the usual width of its record (a judgement, not measured);
  `unsure`, which the app shows as "The app is not sure of this forecast."
- **SILT** stays at once a day, with the first run after a whole day.

## Checked
- Measured by the model's own tests, not here: the forecast a reader sees over 24 hours is 16 % less wrong with four runs a day than with one.
- Not checked: that a level on a moved zero gets no rank (no such gauge in the recording); a run on GitHub or Cloudflare, and a phone.

## Test
`app/workers/feeds/test/riffle.test.ts`, `test/gauges.models.test.ts`. Nothing for a phone.
