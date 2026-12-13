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
- Open (dev switch `?traceMap=x|y`, default today, removed once he picks): the connection map follows the HEADLINE's gauge
  (`headTrace`, `sheetLead` with no pick). X: facts table only where that gauge is the matched one. Y: no facts table.
- DATA TICKET DRAFT (post-rc.3 rebuild, no number yet): the release carries distance, side, magnitudes, share and trust for
  `section_gauge` only. Add them per panel member (a `panel_member` facts table), so the connection facts return for every headline
  gauge; then X's hidden table comes back for all.

## Owner
- [x] 2026-12-13 — Fix in rc.3, or after? → "Fix in 0.12 rc3 but  this is on the river card not the gauge card? River card should have all applicable gauges and you could switch between forecasts on a gauge? Maybe in the app we should remove the gauge cards themselves? And only have the river conditions card? Idk they feel disconnected" (2026-12-13). Build: the fix below in rc.3; the gauge-card question comes back as a proposal (AGENTS 34d).
- [x] 2026-12-13 — Which gauge-card option (Today / A / B)? → "I think in the app opens river card is probably best. What do you think about web app because gauge pages help with SEO?" (2026-12-13). Leans A in the app; the web (SEO gauge pages) is open, answered by chat.
- [x] 2026-12-13 — Is the connection's new line (words) right? → "I thought the map should how the overall river prediction happened? Which is seperate from the charts? You can view charts of different gauges without changing the headline river prediction? Then the map is about how the headline was predicted" (2026-12-13). Read: the connection map is about the headline estimate, not the chart's gauge; the chart's gauge pick leaves the headline alone. The "another gauge" line is not what he asked for; rework before building.
