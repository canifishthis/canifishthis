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
Built: a gauge tap looks up the gauge's own water (`gauge.item_id`, serves trust "own"; `ui` `gaugeWaterSections`), lights every
section of it through the tap's one cue (`pressCueStore.lightWater`, the same store and `highlight` a water tap uses) and then opens
the gauge page; the Shell puts the cue out when the page closes. A gauge with no own water lights nothing. Open for the owner: the
gauge page covers the whole screen (web 1280 too), so the lit water shows only for the frames before the page opens, and the map is
back unlit on Back, as after a water tap (T717). Options: A as built; B a short hold before the page opens (as a water tap's ~0.3 s);
C keep it lit until the next tap and show it on Back.

## Owner

- [ ] 2026-12-13 — How long should the gauge's water stay lit before its page covers the map? Built: 0.35 s, then the page opens (the page hides the whole map, so lit-while-open is not possible). A: 0.35 s as built / B: page opens at once, the water lit for no visible time / C: stay lit and show it on Back.
