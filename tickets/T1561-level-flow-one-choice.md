# T1561 — Conditions: Flow and Level are chosen on the chart, so it is hard to tell which one the card is showing

Status: OPEN — 0.12.0 rc.3 (owner 2026-12-13 picked A, one control; built on #889, waiting for his look at the pictures)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1561 | the card makes clear whether it shows Flow or Level: headline, map and chart together | OPEN | #889 | owner approved; queued |

Source: the owner's last paragraph on T1560's panel-map picture (below). Today the Flow | Level choice sits in the chart box, while the
headline ("the estimate"), the map and the forecast read as the same thing; the headline is ranked in Flow whatever the chart shows
(T971, "Flow leads, Level auxiliary", owner 2026-11-10; Level only where no gauge answers in Flow), so a reader who taps Level on the
chart may expect a Level headline and a Level map.

## Work
Whole options were built behind a temporary switch and shot from the real screen (AGENTS 34d); the owner picked A. Built (switch, B and C removed):
- ONE control, the card's `Flow | Level | Change` strip, drives everything. Where the strip is drawn the chart has no Flow | Level of its own (`StationChart oneControl`).
- Level asks the LEVEL estimate that already exists (`usePanelAsk ... "level"`; `leadOver(..., want)` returns `ranked`): the headline's words and rank, the route colours, the gauge pins and their shares, the donor rows and the chart are all level. Nothing new is computed. A level estimate exists only where the panel's gauges are ranked in level (66 of 426 stations on the 12-13 staging feed rank in level; 307 report a level but rank in flow).
- Where the water has no level estimate, Level keeps the headline in flow and the box says so with the words it already had, `(compared by flow)` (Ingenika River in the picture). Flow still leads the box's gauge (T971): the box opens on the matched gauge, whatever the strip shows.
- The box's gauge follows the strip: it opens on the matched (primary) gauge only where that gauge reports the chosen quantity; else on the heaviest member of that estimate that does (Fraser at Mission opens on Hope under Flow and Change, on Mission under Level). A link's gauge or a pick still wins.
- Under an estimate the route map pins only the members that VOTE in it (counted, weight above 0), so no "level only" / "flow only" / "no past years" pins on the Flow or Level map; they stay rows in the list.
- A gauge that reports only the other quantity draws its message and no chart (Ingenika under Level used to draw its older level record under "Reports flow only today").
- The gauge picker (`gaugeChoices`) hides gauges that report only the other quantity; the gauge the box shows is never hidden.
- A card with no strip (no horizon control) keeps the chart's own Flow | Level.

## Owner
- [x] 2026-12-13 — Which way should the card work? (Today / A / B / C; with a note that even with Level on, the headline compares by flow) → "I like one control driving it but need to make sure that the gauge map shows proper gauges for both options and the chart changes etc etc. it should drive all" (2026-12-13). A, built so the one control drives headline, map and chart.
- [x] 2026-12-13 — Ship it in rc.3? (Fraser at Mission and Ingenika, Flow / Level / Change; picture t1561-a2.png) → "Looks good except make sure the gauge drop down also filters on level and flow. If flow is selected then level only gauges should not be in drop down." (2026-12-13). Built: the box's gauge picker lists only gauges that report the chosen quantity (the shown gauge stays, so a link never breaks).
- [x] 2026-12-13 — The gauge list's heading: count what? → "Count only used ones (Recommended)" (2026-12-13). Built: "N gauges used for this estimate" counts the members that vote, the same set as the map pins. Then he picked the whole option, "\"5 GAUGES USED FOR THIS ESTIMATE\"; the list shows only those 5." (2026-12-13): the list and the count line show only the used gauges; gauges not reporting today keep their own "N not reporting" fold; a gauge that reports but is not in the estimate (no past years, the other quantity, a reserve) is no row.
- [x] 2026-12-13 — "One last thing, there is some tension currently between level and flow. They do both have different maps and different forecasts/headlines, yet they're selected on the chart, which makes it have a tension that is hard to know which one you're currently on. It would be nice to have some proposals in which we try to work this out a little bit and make it play nicer as an overall UI." (2026-12-13, on T1560's panel-map picture). Build: proposals first.
