# T1589 — Province map: drop z12, the phone enlarges z11

Status: POSTPONED — owner 2026-12-15, verbatim: "C: Park it" (leave open for a later release; maybe retry after T1588's compression lands)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1589 | Province map: drop z12, the phone enlarges z11 | POSTPONED | — | owner parked 12-15; retry after T1588 |

Release: future
Affects: data, mobile app

Owner 2026-12-14 (dialog, three questions), verbatim: savings "C: B + big changes"; on his idea "Could maybe drop the
province map streams and lakes?": "Drop basemap's copy (Recommended)"; when: "All data changes in rc6 but it isn't a rush
doesn't need to be done tonight". Measurements: [T1576-files/savings.md](T1576-files/savings.md).

## Work
1. Built from today's z12 (children merged into z11), 4096 grid (the same 3.1 m as today): ~-33 MB (est, buffer not
   added back); 2048 grid ~-42 MB (~3 m more at z14-16).
2. Cost: z11 tiles ~5x heavier to draw at the z11 view: time it on both phones first (speed report, 10 % margin or the
   owner decides). Needs a new z12 marker in the style like `lt` (`ladder.MAX_ZOOM`, tippe maxzoom).
3. Combine with T1585/T1587 sizes only after measuring together.

Speed report (2026-12-14): [T1589-files/speed.md](T1589-files/speed.md).
