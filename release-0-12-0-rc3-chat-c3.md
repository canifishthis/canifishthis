# 0.12.0-rc.3 — chat C3 restart page (took over from C2: `release-0-12-0-rc3-chat-c2.md` HANDOVER; history in git log)

## NOW (2026-12-13 23:25 MST)
- #899 T1549 window: C2's p1 proof run HUNG in emulator boot (26 min, no boot_completed) → stopped by C3. ui lane
  (Sonnet) doing review fixes (a)(b)(c) + committing iOS pictures to tickets/T1549-files/. Then: ONE Android proof
  with --build on lock 1 (t1549-proof scenario), push T1549-proof-*.png, before_pr.sh --enqueue.
- #894 T1549 service: cause found in code: save() → waits() (Wi-Fi only on + metered) → pause → waiting-wifi →
  followService stop(). Scenario now turns Wi-Fi only OFF (testID offline-wifi), back ON at put-back (8b6949224).
  Run t1549-service14 queued on lock 1 (out/s14.log in wt-t1549-t1549-service), logging APK --allow-stale.
- #895 T1565: one CI shard failed on a timing test (salmon-paint.test.ts 16.19 ms vs 16) → rerun asked; auto-merge on.
  Phone proof after merge: lock 4 (command in C2 HANDOVER).
- T1564: ui lane (Sonnet) building A/B/C placements on wt-t1564 (branch feat/T1564-rail-clear-of-credits, stacked on
  #899), shots on n1_pixel_b lock 4 → tickets/T1564-files/options.png. Ask owner IN THE MORNING.
