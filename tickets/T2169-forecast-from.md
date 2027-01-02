# T2169 — The river forecast can be picked: B.C. blend, RIFFLE or one model, with each one's days side by side

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2169 | The river forecast can be picked: B.C. blend, RIFFLE or one model, with each one's days side by side | IN PROGRESS | | The merge of its pull request; a look on a phone in the next 1.1.0 build; the feed's side: writing `models.json` once RIFFLE runs every day |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "I think we might want to put the new model as an option in 1.1. be cool on streams without gauges too if we can make it work on those? We need a model name".

## Owner
- [x] 2027-01-01 — Which look? → "Mix of b and c. For b on the map it should be a drop down that opens then you select model like windy. So it doesn't get bigger" (2027-01-01)
- [x] 2027-01-01 — The pictures of it? → "Those proposals are good except show every model and make the menu better looking please." (2027-01-01)
- [x] 2027-01-01 — Which menu, with its words: a list, buttons, or the days compared? → "C: compare the days" (2027-01-01)
- [x] 2027-01-01 — The name of our own forecast? → "RIFFLE"; of today's mix? → "B.C. blend" (2027-01-01)

## What changed
- On the Conditions map the name of the forecast stands where "Tap a day" stood, so the foot keeps its height. A press opens a list over the days: a row for each forecast with its colours for
  the next seven days. On a river's page the same line stands under the days and opens in place. The pick is kept on the device.
- The pick counts everywhere the forecast is read: the map, creeks with no gauge, the days, Change, a saved spot, the line a gauge's chart opens with.
- **Hidden until the feed offers models.** `index.json` gets a list `models` (the names, in the order shown); without it there is no control and nothing more is asked for.
- `models.json` beside it: `{ format, fetchedAt, models: { <name>: { stations: { <station>: { ahead, aheadDays, change, changeUnknown, floodLate } } } } }`, each row in the index's own
  shape, flow only. `ahead` counts only with its dated `aheadDays`. Four models are 0.5 MB, 54 kB on the wire, read only once a model is picked or the list opened.
- **Streams with no gauge.** A model's entry may say `near: { days, plusMinus }`: for that many days ahead the release's gauges nearby (T2143) speak with that model's forecasts, each answer at least
  `plusMinus[day - 1]` points off. Without it they speak for today only, as before. The days count from the day the forecast
  was made. The same switch rules a list of the feed's own (T2165) under a picked model; one with model points says nothing of the coming days then. Tested by hiding whole areas (345 rivers, 2016 to 2024): in the right group 67, 66 and 65 times in 100 on days 1 to 3;
  today's value held, 63, 61 and 59. Change stays refused there.
- A station's file carries the app's own run in `ownForecasts: { RIFFLE: <run> }`, shaped as one of `forecasts`, never in `forecasts`: the 1.0.0 app draws every run there, under the Province's credit.
  It is read while the index offers the name, and drawn only once it is picked or switched on.
- The Province's credit and its disclaimer stand wherever one of its runs or changes is shown, also beside RIFFLE.
- A station's file says `changeBy: { <name>: change }`, its expected change by one model alone, whole as `change` is (with its `reach`). Under a picked model the gauge's own Change is that one or none, never the blend's.
- A forecast of a level stays the blend's: the models are of flow, and Level has nothing to pick. Only where a model's row gives a `level` itself (RIFFLE, at a gauge
  that measures nothing else) is that day the model's; the control is still not shown under Level.
- A row, run or change that is not whole is left out and reported, as if the model had none there (`feed/modelChecks.ts`). `change` in a `models.json` row counts only beside `aheadDays`.
- `RIFFLE` is the key the app knows as its own beta forecast. A later own model under another name is read and never credited to the Province, but the app would not mark it as beta.
- Below a dam (T2183): a row, and the run in `ownForecasts`, may say `dam: { kind: "dam" | "weir", warns: "well" | "roughly" | "no" }` and `warning: { by: <day> }`. At "no", or where
  `dam` can't be read, no days and no line are taken; a warning goes once its day is past. **Nothing draws the words yet: they must be in the app before RIFFLE is switched on.**
- A gauge the picked model does not forecast has no forecast days, never the blend's. Where the file is not here the blend stands in, under its own name.
- RIFFLE has its own colour (green) and dash on a gauge's chart, and under its answers a line that it is new.

Known limits: a saved spot's page follows the pick and does not name it. With no signal at the app's start the pick's file is not kept, so the blend shows.

## Test
`core/src/forecastFrom.test.ts`, `data/src/feed/models.test.ts`, `ui-native/src/ForecastFrom.test.tsx`, `tools/forecast-models-cvd.test.ts`. Release pass, on a phone: Conditions looks as
before, with "Tap a day" and no new line (the feed offers nothing yet).
