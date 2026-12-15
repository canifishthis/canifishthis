# Storage savings build (T1584-T1591) — restart page

Owner picks 2026-12-14, verbatim: "C: B + big changes"; "Drop basemap's copy (Recommended)"; "All data changes in rc6 but
it isn't a rush doesn't need to be done tonight"; then, on building in the measuring chat: "Not in this chat".
Measurements: tickets/T1576-files/savings.md. Tickets: T1584-T1591 (each says its order, its W69 review, its speed tests).

Order (mine): T1585 + T1586 map files first, measured ON TOP of T1443 forest option E (basemap 118.46 -> 89.72 MB, cut 8,
`basemap_grid.WOOD_CUT`); T1584 phone caches (Opus build + Opus review; step 2 waits on the T1581 lane's answer, via the
T1576 chat); T1587 looks as 34d options; speed tests before T1588/T1589/T1590 are built. T1591 is small, any time.
rc.6 (release chat C6) waits for all of these; C6 wants each lane's main PR + merge sha, and what the rc.6 app carries
(T1588 tile reader, T1589 style marker, T1584, T1590). Under a "release hold on": pause heavy jobs and emulators only.

## Build chat state (2026-12-14 23:15 MST)
Wave 1 running (worktrees from origin/main): T1584 steps 1,3-6 (Opus, wt-t1584, n1_pixel_b lock 4; stops before
enqueue for the Opus W69 review); T1585 items 1,3,4 (Sonnet, wt-t1585, lock 1; stops before enqueue for W69 review);
T1591 (Sonnet, wt-t1591); T1588/T1589 speed tests only (Sonnet, wt-t1588-speed, lock 1 + n1_iphone_mapbox).
Waiting: T1585 item 2 + T1586 + T1587 on #944 (forest E) merging; T1584 step 2 on T1581's answer; T1590 next wave
(measure the peak first); T1588/T1589 builds after the speed results.
