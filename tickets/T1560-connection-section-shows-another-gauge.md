# T1560 — Conditions: "How this spot connects to the gauge" names a different gauge than the gauge card

Status: OPEN — 0.12.0 (found 2026-12-13 by chat C on T1516's shots; owner to say rc.3 or later)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1560 | Conditions: the connection section and the gauge card show two different gauges | OPEN | — | owner: in rc.3?; then cause + one gauge source + test |

Source: T1516's web shots (PR #883, `docs/app-integration/T1516-shots/`), Fraser River (CPR Bridge at Mission → Landstrom
Bar), offline dev data. With NO gauge in the link (main's behaviour), the gauge card opens on 08KA004 while "How this spot
connects to the gauge" draws and measures 08MF075 ("The gauge is on this water, under 500 m away"). The reader sees two
gauges on one card and cannot tell which the numbers belong to. Same when the reader picks a gauge in the card's picker.

Where: the section is `vm.trace` from `useGaugeTrace(source, section)` (the section's matched gauge); the card's gauge
comes from the lead-gauge pick (`stationChart.ts` / `panel/conditions.ts`). Two sources for "the gauge" (AGENTS rule 24:
one source; memory "Flow leads, Level auxiliary": one lead gauge per water + day).

## Work
Find why the matched gauge (trace) and the lead gauge (card) differ on this section; decide which is right per the
"flow leads" rule; make both read one source; a test on the Fraser section that the card and the trace name the same
gauge. If a reader picks another gauge, the section either follows it or says it is about the lead gauge (words are a
proposal). Size: S-M.

## Built, and open for the owner (2026-12-13, after his answers)
- Cause: two rules. The box's gauge is the lead (flow-ranked, or the reader's pick / a link's `gauge=`); the connection section is
  `section_gauge`, the one gauge the release matched to the reach. The headline is neither: it is the whole panel's estimate
  (`answerFrom`); picking a gauge moves the chart only.
- Shipped (his pick): in the app and on the web app, the in-app gauge page of a gauge on a water opens that river's Conditions card
  with the gauge chosen; a gauge on no water keeps `GaugeScreen`. The SEO gauge pages (`tools/seo/gauges.ts`) are unchanged.
- Built (owner 2026-12-13, last answers): the map shows how the headline was determined: where the panel cannot answer, EVERY panel
  gauge with its route to the spot and the spot's pin (`memberMap`, `MemberMap.tsx`; where it can answer, the donor map already draws
  every member with its share). The box (chart, reading, its gauge list) opens on the PRIMARY gauge, the matched `section_gauge`,
  when it is a panel member; a link's `gauge=` or a pick replaces it and never moves the map. Only the box reads that default
  (`vm.lead`): the headline, the map colours and the bell do not.
  Later the same day: the member map draws only the headline's core (`usualShares`: the first 4 members with a weight above 0),
  each sized by its usual share, its NAME shown from zoom 9.5 (`TRACE_NAME_MINZOOM`); title "How the estimate is made"; the
  facts table (distance, here, at the gauge, share, so it shows, the sentence) is gone from the card, listed in the PR for the owner. The donor map's highlighted route follows the box's gauge, as it
  did with a pick. No shares on the member map (a share exists only in an answer); no per-member distance or facts yet.
- DATA TICKET DRAFT (post-rc.3 rebuild, no number yet): the release carries distance, side, magnitudes, share and trust for
  `section_gauge` only. Add them per panel member (a `panel_member` facts table), so the connection facts return for every headline
  gauge; then X's hidden table comes back for all.

## Owner
- [x] 2026-12-13 — Fix in rc.3, or after? → "Fix in 0.12 rc3 but  this is on the river card not the gauge card? River card should have all applicable gauges and you could switch between forecasts on a gauge? Maybe in the app we should remove the gauge cards themselves? And only have the river conditions card? Idk they feel disconnected" (2026-12-13). Build: the fix below in rc.3; the gauge-card question comes back as a proposal (AGENTS 34d).
- [x] 2026-12-13 — Which gauge-card option (Today / A / B)? → "I think in the app opens river card is probably best. What do you think about web app because gauge pages help with SEO?" (2026-12-13). Leans A in the app; the web (SEO gauge pages) is open, answered by chat.
- [x] 2026-12-13 — Is the connection's new line (words) right? → "I thought the map should how the overall river prediction happened? Which is seperate from the charts? You can view charts of different gauges without changing the headline river prediction? Then the map is about how the headline was predicted" (2026-12-13). Read: the connection map is about the headline estimate, not the chart's gauge; the chart's gauge pick leaves the headline alone. The "another gauge" line is not what he asked for; rework before building.
- [x] 2026-12-13 — Connection map: Today, X or Y? → "This is wrong... Prediction on headline is based on multiple gauges if available? Not just one.... Basically you have that overall one and the map showing how the overall one was determined then the chart lets you see the gauges directly instead. (Typically defaulted to the primary gauge)?" (2026-12-13). Built as above; X and Y are gone.
- [x] 2026-12-13 — Mission's headline follows Hansard 08KA004, not 08MF075 at the spot; is that wrong? → "This applies to previous question answer too" (2026-12-13). The headline is the whole panel's; the box defaults to the primary (matched) gauge.
- [x] 2026-12-13 — Ship the panel map in rc.3? → "Gauge icons are supposed to be different sizes for different amounts of percentage that they apply to the stream. Additionally, streams that are not considered large enough to, gauges, not streams, that are not considered to apply a large enough percent of the flow should not be included on the map. For example, a gauge that's very far upstream, which does not have sufficient, or that is not used in the headline calculation in the feeds worker, should not show up on the map. Only the gauges that actually are used for the prediction should show up on the map. Additionally, gauge labels should only show up when zoomed in, so something like the phraser that shows the entire stream, which is very large. It should not have labels for every gauge until you zoom in a bit more, and the labels should be the names, not the IDs of the gauges, so that it's human readable. like it used to do a lot of this stuff and it somehow changed. I'm not sure why. Furthermore, we want to make sure that the extra information in today's page for it that has the magnitude and other details that most people wouldn't care about is hidden under either a drop down or off of the page if we think it is useless. We only want information that individuals actually care about. One last thing, there is some tension currently between level and flow. They do both have different maps and different forecasts/headlines, yet they're selected on the chart, which makes it have a tension that is hard to know which one you're currently on. It would be nice to have some proposals in which we try to work this out a little bit and make it play nicer as an overall UI." (2026-12-13). Built as above; the level/flow paragraph is T1561.
- [x] 2026-12-13 — Map title? → "How the estimate is made (Recommended)" (2026-12-13). Built.
- [x] 2026-12-13 — Ship this in rc.3? (picture t1560-panel-map2.png) → "Ship it (Recommended)" (2026-12-13). The old facts rows (distance, here, at the gauge, share, so it shows, sentence) are dropped as shown; approved. T1560 goes to the queue without waiting for T1561.
