# 0.12.0-rc.3 — chat C2 restart page (took over from chat C; history in this file's git log on `notes`)
Done in C2: #891 T1561, #892 T1564 ticket, #893 T1386 step-3 proof, #896 owner answers (T1549 Q1 A / Q2 A; T1386 privacy +
data-safety SIGNED; T1564 in rc.3, options first) all MERGED. Owner phone-check list for rc.3: T1373 T1423 T1485 T1486
T1487 T1494 T1495 T1496 T1499 T1512 T1513 T1514 T1536 T1548 T1553 T1554 T1558 T1516 T1560 T1561 T1549 T1506 (Facts window)
T1545 (pick on a named AND an unnamed stream) T1565 T1564.

## HANDOVER (chat C2 → chat C3), 2026-12-13 ~23:15 MST — the current state; earlier sections are history
Owner: "new prompt sounds good. to work over night". rc.3 target: midday 2026-12-14 (T1564 needs his pick in the morning).
Open PRs (C3 owns all; worktrees ~/dev/personal/wt-t1549-t1549-window, wt-t1549-t1549-service, wt-t1565-t1565):
- #899 T1549 window (lane U): A/A built, full check green, iOS pictures in wt-t1549-t1549-window/out/ios/, Sonnet review
  DONE (no blockers). Left: (1) Android proof on n1_pixel_mapbox, scenario app/tools/testbed/scenarios/t1549-proof.mjs
  (FINAL: run p1 hit its 30-min cap ~23:08 with NO pictures; emulator off cleanly; rerun twice on lock 1 with
  session.sh --allow-stale "only the test-bed scenario changed since the build" run.mjs t1549-proof, T1549_T13=0 then 1.
  Earlier note: run p1 light+dark started 22:41 on lock 1, capped 30 min: read wt-t1549-t1549-window/out/p1.log + out/p1/ — older
  pictures there are from failed runs; if clean, push T1549-proof-*.png to #899; else rerun on lock 1; text 1.3 pass: T1549_T13=1;
  airplane mode unproven; iOS pictures in out/ios/ are NOT committed — commit them); (2) review fixes: (a) corridorDownloadVM no
  "0%" when progress null but bytes>0, no "43 of 43 MB" at 60% (use the so-far/about form), whole-string tests;
  (b) literal sizes → tokens where one exists (DownloadPanel 10, DownloadRows 6 + border 4, SpaceCard 12, Meter 6/+8);
  (c) SpaceCard over-limit shows one refusal line, not fit.line + SW.past. Open point (not a fix): ended bell rows stay
  until restart. Then before_pr.sh --enqueue (review already done = the one round).
- #894 T1549 Android foreground service (lane N): code + 7 saver tests + Play words (tickets/T1549-files/play-fgs-
  declaration.md) done, check green. PROOF NOT PASSED: scenario corridor-service.mjs; the service starts (FGS allowed,
  app TOP) but stops ~1 s later with no notice. C2's reading: save() → waits() → pause → "waiting-wifi" (Wi-Fi-only on,
  emulator network metered) → followService calls stop(). Fix the SCENARIO (Wi-Fi-only off / unmetered) and prove:
  Home, swipe from recents, shade shows bar, finishes, Offline maps; then notifications refused. After #899 merges:
  rebase, saver.failed() stores `failure: message` (Corridor.failure from #899) + saver test (create rejects "DISK_FULL").
  State at handover: #894 head abc963acc has Kotlin CorridorDL logging + scenario diag (Close-up, metered flag); service13
  died on a Maestro flake, cause still UNPROVEN. Next: one corridor-service run on lock 1 (--allow-stale reuses the logging APK),
  read the CorridorDL lines + metered flag in diag 1-started; Maestro flakes at steps 1-2 are common, retry.
  Then ONE Sonnet review (W69: store answers + large), enqueue. Open point for owner: a "Waiting for Wi-Fi" shade notice
  would need new words; today the service stops quietly during a Wi-Fi wait.
- #895 T1565 (paused card cut on Facts): rebased by C2 23:05 (conflict in paused-map.mjs, kept T1565's), re-enqueued.
  Phone proof owed after merge: TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 HEAVY_LOCK=~/.claude/heavy-job-4.lock scripts/heavy.sh
  testbed 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs install paused-map (staging step
  back to 0 in finally; read it back after).
Then, in order: T1564 (download rail covers the "i", Water Map tab, named+unnamed): 2-4 placements built in the app
(ui lane, Sonnet, 34d), one labelled PNG, ask the owner in the MORNING (dialog + push), build the pick, enqueue.
Then cut rc.3 (rules: docs/runbooks/release-by-hand.md; `make rc` for Play internal + TestFlight internal; staging incl.
T1478 deploy + smoke-staging; prod is the owner's). Release notes + owner phone-check list (section above, add T1565,
T1564) + non-phone owner steps (T1467 Play verdict, T1518 prod feeds deploy, T1477 Search Console after prod, T1386 Play
Data safety click "Device or other IDs: required", Play FGS dataSync declaration from play-fgs-declaration.md).
Emulator rule (agreed with the T1563 chat): 5580 n1_pixel_mapbox = HEAVY_LOCK=~/.claude/heavy-job.lock (lock 1) only;
5584 n1_pixel_b = lock 4 only; one iOS job machine-wide; Mapbox devices reinstall only. Many runs tonight died on Maestro
flakes under load: check `scripts/heavy.sh --status` before blaming code.
Scratch to remove when done: /private/tmp/claude-502/s/147864140481/scratchpad/{t1561,t1564,ans} worktrees (git worktree
remove), plus chat C's list (t1549own, t1560, t1562, ~/dev/personal/wt-t1474).
