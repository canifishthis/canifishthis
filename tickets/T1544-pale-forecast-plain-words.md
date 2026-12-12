# T1544 — Conditions forecast row: plain words for a pale day

Status: IN PROGRESS — left (Claude): merge, then ship in the next rc

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1544 | Pale forecast tiles say "forecast unsure", in plain words | IN PROGRESS | 7b0c26a97 | merge |

Source: the owner's phone picture of the Conditions tab on Harrison River (2026-12-12). The row said "Harrison River:
high now, forecast from few gauges" and "Pale days are forecast from few gauges".

## Owner
- [x] 2026-12-12 — "Words here are confusing make it ESL friendly. Like pale means forecast is unsure"

## Change
- `FORECAST_PALE_WORD` (core `standing.ts`) is now "forecast unsure". The sentence reads "Harrison River: high now,
  forecast unsure", and a pale tile reads aloud "Sun: low, forecast unsure".
- The line under the row is the new `FORECAST_PALE_KEY`: "Pale days mean the forecast is unsure".
- What makes a day pale is unchanged: the gauges that forecast it carry under `FORECAST_SURE_COVER` of the water's
  weight (T1189, T1283). Only the words change. Web and phone draw the same row from the same core words.
- Whole-string tests updated: core and data `forecastRow.test.ts`, ui-native `ForecastRow.test.tsx`.
