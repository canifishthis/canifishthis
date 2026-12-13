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

## Built (rc.3 fix) and proposal
- Cause: two rules. The card's gauge is the lead (flow-ranked over the panel's gauges, or the reader's pick / a link's `gauge=`);
  the connection section is `section_gauge`, the one gauge the release matched to the reach. Both are members of the panel, so
  both showed. Fix: `traceAbout` (core `trace.ts`) says "This is about another gauge: <name>." under the title where they differ
  (words are a proposal); nothing where the card is on the connection's gauge (a link or the picker). Tests in
  `conditions.render.test.tsx`.
- Proposal (owner's gauge-card question): `?gaugeCard=a|b` dev switch (`gaugeCard.ts`, default today) builds A (a tapped gauge on a
  water opens that water's Conditions card with the gauge chosen; a gauge on no water keeps its page) and B (the gauge page is a
  short header whose water rows open the card on the gauge). Pictures with the PR. Nothing ships until he picks.

## Owner
- [x] 2026-12-13 — Fix in rc.3, or after? → "Fix in 0.12 rc3 but  this is on the river card not the gauge card? River card should have all applicable gauges and you could switch between forecasts on a gauge? Maybe in the app we should remove the gauge cards themselves? And only have the river conditions card? Idk they feel disconnected" (2026-12-13). Build: the fix below in rc.3; the gauge-card question comes back as a proposal (AGENTS 34d).
- [x] 2026-12-13 — Which gauge-card option (Today / A / B)? → "I think in the app opens river card is probably best. What do you think about web app because gauge pages help with SEO?" (2026-12-13). Leans A in the app; the web (SEO gauge pages) is open, answered by chat.
- [x] 2026-12-13 — Is the connection's new line (words) right? → "I thought the map should how the overall river prediction happened? Which is seperate from the charts? You can view charts of different gauges without changing the headline river prediction? Then the map is about how the headline was predicted" (2026-12-13). Read: the connection map is about the headline estimate, not the chart's gauge; the chart's gauge pick leaves the headline alone. The "another gauge" line is not what he asked for; rework before building.
