# T1556 — Tapping a gauge highlights its river the way tapping the water does

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1556 | A gauge tap on the map highlights the gauge's water (the same selection look a water tap gives) as its page opens | OPEN | — | build, both engines, pictures |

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
