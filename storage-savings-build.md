# Storage savings build (T1584-T1591) — restart page

Owner picks 2026-12-14, verbatim: "C: B + big changes"; "Drop basemap's copy (Recommended)"; "All data changes in rc6 but
it isn't a rush doesn't need to be done tonight"; then, on building in the measuring chat: "Not in this chat".
Measurements: tickets/T1576-files/savings.md. Tickets: T1584-T1591 (each says its order, its W69 review, its speed tests).
rc.6 (release chat C6) waits for all of these; C6 wants each lane's main PR + merge sha, and what the rc.6 app carries.
Under a "release hold on": pause heavy jobs and emulators only.

## Done (all merge shas sent to C6)
#950 T1591 0f9277566; #955 speed (T1588 measured, T1589 POSTPONED by owner "C: Park it") 0425767f3; #961 T1585 80c709c8d;
#951 T1584 b91474299; #964 T1587 picks c411acd7c; #965 coho loader 045ce9f33; #962 basemap c+f+g c9ed723e7;
#967 T1584 step 2 32e452ccb; #968 map fonts 13 ranges a9daf607f; #969 T1586 water option C 78c94bae4.
T1587 picks are recorded verbatim in PR #964. Owner on T1591: "nae 8 rows dont need to report it" (GOTCHAS entry made).
Known: saved satellite does not draw offline (T1594, not T1584's doing).

## In flight (2026-12-15 10:08 MST)
- #966 T1587 atlas b+e (-7.57 MB): went red on stale tile tests (high.mbtiles; pass order); fixed 4ffe6cf45, re-enqueued.
  On merge send the release chat (now C7, "0.12.0 rc.6 release") its sha, then remove wt-t1587-atlas.
- #970 T1598 ticket (0-byte map font stubs on n1_pixel_mapbox: 768 glyph files 0 bytes since its 12-04 install, no
  labels drawn). Ticket only. C7 took T1598 over (12-15): not this chat's.
- T1590 step 1 lane (Sonnet, wt-t1590-peak, branch test/T1590-peak, n1_pixel_b lock 4): a new test-updates mode that
  really re-downloads atlas + basemap (`big` never did: same url = the file is kept, so T1576 saw only +50 MB), the peak
  sampled every ~2 s, results in tickets/T1590-files/peak.md, its own PR.
- Then T1590 step 2 (build: data files shared by content name, downloads read in place or moved by rename, the space
  check counts every copy; never touch spots/photos; W46 failures reported) by an Opus lane; W69 second review
  (install/delete paths) before enqueue. C6 needs its PR + sha: rc.6 app carries T1584 + T1590.

- C7 holds rc.6 for T1590 (send it T1590's + #966's merge shas). C7 picks #947 (T1581) before #967 on
  release/0.12.0. #971 enqueued: T1581 DONE (merge ab346be56).

## Cleanup after merges
wt-t1587-atlas (#966), wt-t1590-peak (its PR); stale local branches perf/T1586-*, perf/T1587-*, ui/T1587-options;
scratchpad side files.
