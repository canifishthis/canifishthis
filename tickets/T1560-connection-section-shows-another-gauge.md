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

## Owner
- [ ] 2026-12-13 — Fix in rc.3 (before prod), or after?
