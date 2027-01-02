# T2196 — The river page's two new charts: the next days, and the past year

Status: IN PROGRESS — the two charts are built behind their own components; the river page does not draw them yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2196 | The river page's two new charts: the next days, and the past year | IN PROGRESS | | Put them on the river page and the gauge page; the clarity colours, once the map's are picked; the owner's look on a phone |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: picked "Chart 3: filled with the water's clarity"; of the past year: "Normal is a band different times of year have different normals?"
and "I think we need normal band plus edge bands."

## What changes
- `ui/src/standingChart.ts` works out both pictures; `ui-native/src/StandingCharts.tsx` draws them.
- **Next days**: five equal rows, very low to very high, each day against its own normal. Measured water is solid, the forecast striped and dashed.
  The water is filled with its clarity where an estimate is given, and with one plain colour where none is.
- **Past year**: the river as a line over its normal band, with low and high at the edges, all moving with the seasons. A tap reads a day.

## Limits
- A gauge with no normal range (new, ice, or a level on another zero) has neither chart; today's chart stays for it.

## Test
`ui/src/standingChart.test.ts`, `ui-native/src/StandingCharts.test.tsx`.
