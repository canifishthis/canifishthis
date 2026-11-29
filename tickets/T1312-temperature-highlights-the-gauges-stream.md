# T1312 — Conditions Temp colours the gauge's own stream, at least near the gauge
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1312 | Conditions Temp colours the gauge's own stream, at least near the gauge | OPEN | — | next release: the distance rule to the owner, then build |

Owner 2026-11-29 (Play Internal build 45): "we need to make temperature highlight stream it is on at least or within a distance of gauge."
Today, as he reports it (not yet checked by an agent): on Conditions > Temp a gauge with a water temperature colours no stream, so the reading is a dot only. Work: 1. a temperature gauge colours the stream it sits on (the frozen gauge match gives the water), for a set distance up and down from the gauge; the owner picks the rule from 2 to 4 options with pictures (whole water, N km each way, to the next confluence). 2. one water with two gauges, a lake gauge, and a gauge with no matched water are each decided and pinned. 3. the key says what the coloured length means; an old reading is shown as old, as Level and Flow do.
Acceptance: a temperature gauge's stream is coloured by the picked rule on web and native; no stream is coloured from a gauge on another water.
Depends: none (goes with T1287's colours). Size: M. Owner: picks the distance rule. Default: n/a.
