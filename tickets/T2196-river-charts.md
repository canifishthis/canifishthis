# T2196 — The river, creek and gauge pages: what the water does, in one look

Status: IN PROGRESS — the pages are built and drawn; a look on real phones is left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2196 | The river, creek and gauge pages: what the water does, in one look | IN PROGRESS | | A look on real phones |

Release: this release
Affects: both apps

## Owner
- [x] 2027-01-02 — Picked on cards, 2027-01-01 and 2027-01-02, with real screenshots: chart "Chart 3: filled with the water's clarity"; past year "I think we need normal band plus edge
  bands."; creek days "Days 1: rows"; gauge page "Keep it, page 2: numbers first"; dams "B: warning and a wide range"; range "Yes, line with a range"; style "D: square, hard
  shadow" (in place of "B: a step closer"); clear water "A: empty drop, dash for not known"; the forecast's choice "C: compare the days"; map beside the page "New: flow colours". Words: "Yes, use them all", and "Yes, use that line" for "COFFEE has no forecast here."

## What changes
- **One head** on the river, the creek and the gauge page: the word, its numbers, the clarity's drop, a bar from low to high, what is coming, and the dam.
- **Next days**: five equal rows, very low to very high, each day against its own normal. Measured is solid, the forecast striped and dashed, our own with its range; the
  water is filled with its clarity. Chart or table.
- **Past year**: the river over its normal band, with low and high at the edges, moving with the seasons.
- **A creek with no gauge**: a word and the next days as rows with no numbers (three at least, and up to seven where the map colours them, T2207), the best gauge to check, and what the estimate is based on.
- **Below a dam**: a warning, and a range in place of a line; a dam that can't be told ahead gets no forecast.
- **Gauges in search**, and each gauge's page from the map, the search and the river page.
- **The forecast's choice** (T2169) on the river and gauge pages, and a line where the picked one has none here.
- What is coming follows the map's own rule (`rowAhead`, `changeAhead`, T2198), so page and map agree.
- **On a computer** the map beside a river's Conditions tab shows the flow of every river, the gauges, arrows and drops, with the open part edged in pink (`usePaneFlow.ts`).
- **In a web page built ahead** (`isPrerendering`) the tab says only what stays true: the gauge and how far, whether its flow is controlled upstream, its normal flow by
  month (`lastingConditions.ts`, `LastingConditions.tsx`). Its words wait for the owner's yes; nothing mounts it yet.
- **The Google picture** of a gauge page (`workers/feeds/src/gauges/card/`): the same five steps, measured solid, forecast striped. Its water is grey: the worker has no clarity
  per gauge. It changes on the site once the feeds worker is deployed.

## Where
`core/outlookWords.ts` (words), `ui/outlook.ts`, `ui/standingChart.ts`, `ui/creekDays.ts`, `ui/clarity.ts`, `ui/forecastModel.ts`, `ui/gaugeSearch.ts` (what is said);
`ui-native/GaugeOutlookCards.tsx`, `RiverCards.tsx`, `StandingCharts.tsx`, `GaugeBody.tsx`, `Soft.tsx` (how it is drawn).

## Limits
- A gauge with no normal range (new, in ice, or a level on another zero) keeps today's card and chart.
- A big change whose height is not known shows on the map, but not on the page: the page's line names the height.
- Both clear steps of the clarity estimate read "Clear"; "Fair" is gone.
- The line about the regulations' day and the day chips are off the Conditions page: the days are all shown.

## Test
`ui/standingChart.test.ts`, `ui/gaugeSearch.test.ts`, `core/outlookWords.test.ts`, `ui/outlook.test.ts`, `ui-native/GaugeOutlookCards.test.tsx`, `ui-native/GaugeBody.test.tsx`, `ui-native/RiverPage.test.tsx`.
