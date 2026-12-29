# T2117 — No false jump of tomorrow's water, and an unsure forecast is said to be one

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2117 | No false jump of tomorrow's water, and an unsure forecast is said to be one | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: both apps

Source: bug hunt x6-2, y1-1, y1-2, n1-1 and n1-2, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on two cards of the findings page. The jumps, all three: "a gauge that sends no flow gives no forecast of flow",
  "say “The app is not sure of this forecast” there too", "keep it until the water is above 1 °C". The doubt: "Show the same sentence at the saved
  spot, and the words “forecast unsure” on the map."

## What was wrong
- The lower Fraser was "Normal" today and "Far higher than normal" tomorrow: the forecast at Mission says 3,240 m³/s where 1,100 comes in. T1903
  kept it as one that stands on its own.
- The Peace and 21 more of 264 gauges: a forecast that hardly moves puts tomorrow in another band than the reading, and no doubt was said (that began
  at 1.5 times the reading, T1841).
- The lower Nechako in ice was "Normal" as soon as its reading fell under the highest quarter: the ice mark went away with it.
- The river's page said that a forecast is not sure; the Conditions map and a saved spot used the same forecast and said nothing.

## What it does now
- A gauge that sent no flow for more than a week shows no flow for the days ahead, whatever the model says. Hope speaks for the lower Fraser.
- A forecast that moves by less than 15 % to tomorrow, and puts it in another band at least 15 of 100 away from the reading, carries the mark `far`;
  not where the reading is too old to compare with.
- A gauge marked for ice stays marked until its water is above 1 °C, from October to April. So more gauges give no answer in a long frost.
- The forecast row: a day is pale and "forecast unsure" where half or more of its vote is from marked forecasts, the half of the river's page.
- A saved spot's day says the river page's sentence under its flow (also where two flood forecasts stand apart), or at the top of the day when visits are rated. The score stays.

## Acceptance
- [x] `gauges.old-flow`, `gauges.far-start`, `gauges.ice` and `gauges.robust` tests; `forecastRow`, `likeVisit` and `visits` tests of the app.
- [x] On the saved feed of 2026-12-29 the row of 3 of the 9 recorded groups turns from a claim to "forecast unsure" (Harrison, Campbell River, Toba Inlet).
