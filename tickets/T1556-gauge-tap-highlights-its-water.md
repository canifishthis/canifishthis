# T1556 — Tapping a gauge highlights its river the way tapping the water does

Status: IN REVIEW — 0.12.1 · owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1556 | A gauge tap on the map highlights the gauge's water (the same selection look a water tap gives) as its page opens | IN REVIEW | feat/T1553-T1556-T1548-map d5950e792 | owner decides how long the lit water shows (see Notes) |

Source: owner 2026-12-13 (rc.2, internal), verbatim: "Also when users click on a gauge like a river it should highlight as it
opens the same way."

What is wrong: a water tap draws the selection look on that water (`map/src/web/useHighlight.ts`, phone feature-state,
`map/src/selection-look.test.ts`) while its card opens. A gauge tap opens the gauge page (`ui-native/src/shell/BrowseHost.tsx`,
`ui/src/gaugePage.ts`) with no highlight, so the angler does not see which river the gauge reads.

Want: a gauge tap highlights the gauge's own water (its stream, by item_id/PLACE, never section_id: AGENTS 5) with the same look
and the same path a water tap uses (one selection path); clearing works the same (back / close). A gauge with no matched water
highlights nothing and says nothing new.

Proof: web 1280 and phone 360 (n1_pixel_mapbox, n1_iphone_mapbox), tap a river gauge: picture of the highlight with the gauge
page open; a unit test that a gauge selection feeds the same highlight state as a water selection.

## Notes
Owner ruling 2026-12-13 on the first build (the river lit): "It opens gauge not river. It should highlight the gauge dot not a river line".
Rebuilt: a gauge tap opens the gauge page as before and rings the TAPPED DOT, not its river. The ring is the layer `gauge-dot-lit`
(`map/src/gaugeDots.ts`), one feature carrying `lit` (`ui` `litGaugeJSON`, `gaugeLitStore`), in `color.highlight`, the ring a tapped water wears:
the map has no "selected" look for a gauge dot, and this is the closest shared one (the spot pin's selected look is also a ring round
the mark after a gap). The dot stays ringed 0.35 s before the page covers the map (`GAUGE_LIT_MS`), and till the page closes
(Back shows it); a water tapped in that beat wins (`LatestTap`). The river-light path (`pressCueStore.lightWater`,
`gaugeWaterSections`) is removed. Both engines draw it (one runtime layer).

## Owner

- [x] 2026-12-13 — Gauge tap highlight? → "It opens gauge not river. It should highlight the gauge dot not a river line" (2026-12-13)
- [ ] 2026-12-13 — The look of the lit dot (a ring, 2 px gap, 3 px wide, in the tapped-water ink) and how long it shows before the page covers the map (0.35 s as built; or the page opens at once and the ring shows on Back): shots to follow.
