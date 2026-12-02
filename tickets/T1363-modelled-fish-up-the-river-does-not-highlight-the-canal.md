# T1363 — Info's "modelled fish up the river" highlights both, but not the canal properly (Vedder River)

Status: OPEN — owner report 2026-12-02 (staging, 0.11.0 build 47); data or map? not yet known

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1363 | Info's modelled fish-up-the-river highlight does not cover the canal (Vedder) | OPEN | — | find whether the reach data or the highlight drops the canal; fix; show the owner |

Source: staging report e2a54f2f15563318 (2026-12-02 16:19 UTC, Vedder River `gnis:3062`, zoom 10.8 at 49.106, -122.033, Android 37):
"Modelled fish up the river in info has highlight for both but doesn't properly highlight the canal". Read: on the Info tab, the "modelled fish up the
river" card draws a highlight for both the river and its canal, but the canal's line is not drawn along its whole length (or not at all in places).

## Work
1. Reproduce on staging data at the report's view; compare the highlighted geometry with the canal's lines in the atlas (the Vedder Canal is the
   river's lower, channelled part; the Sumas side may be another water). Say which lines are drawn and which are missing.
2. Find the cause: the modelled reach's own parts (data: the reach step skipped the canal's lines or a braid/slough the finder knows), or the card's
   highlight layer (app: a filter on the part index, a line style for canals). Fix at the cause; a data fix is a pipeline change, so name the
   release it needs.
## Acceptance
The Vedder's modelled fish-up card draws the river and the whole canal in the highlight; the same check on one other river with a canal.
