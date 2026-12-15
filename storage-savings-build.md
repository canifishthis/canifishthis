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

## In flight (2026-12-15 ~11:20 MST)
- #966 atlas b+e: red fixed (4ffe6cf45), then a ticket conflict kept it out of the queue silently; resolved cc64138e5,
  re-enqueued. On merge: sha to C7, remove wt-t1587-atlas.
- T1590: #983 (step 1, test bed) and #984 (step 2, head 46f8f2fe6, stacked on #983) both enqueued. W69 second review
  MERGE AFTER FIXES: 7 items + my sweep finding fixed; C7 told the design, numbers, trade-offs and what is unverified
  (real phone, iOS, kill mid-claim on device, emulator run after fixes). On merge: sha to C7; remove wt-t1590,
  wt-t1590-peak.
- T1598 is C7's. #971 merged d2f11c413 (T1581 DONE).
- Watcher: background loop on #966/#983/#984 (merge, conflict, red).
- C7 holds rc.6 for T1590 (send it T1590's + #966's merge shas). C7 picks #947 (T1581) before #967 on
  release/0.12.0. #971 enqueued: T1581 DONE (merge ab346be56).

## Cleanup after merges
wt-t1587-atlas (#966), wt-t1590-peak (its PR); stale local branches perf/T1586-*, perf/T1587-*, ui/T1587-options;
scratchpad side files.
