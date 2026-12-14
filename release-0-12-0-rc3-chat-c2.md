# 0.12.0-rc.3 — chat C2 restart page (takes over from chat C; see release-0-12-0-rc3-chat-c.md)

## State (2026-12-13 ~18:15 MST)
- #891 T1561 used-only list: MERGED 2026-12-14 01:03 UTC. Step 1 done.
- T1545 merged (#887), so T1549 started. Two Sonnet lanes, disjoint files:
  - lane U (`ui` agent): worktree via `make lane NAME=t1549-window`, branch feat/T1549-download-window. Save window
    stays + progress bar, free-space bar with selection, 750-pack cap (core), iPhone line, bell inbox progress.
    Phase 1 = 34d proposals (Q1 bar look, Q2 free-space bar), then STOP for owner picks; phase 2 builds the picks.
  - lane N (`claude` agent): branch feat/T1549-download-service. Android foreground service (dataSync) in
    apps/mobile/modules/bg-download + saver.ts hookup; writes tickets/T1549-files/play-fgs-declaration.md.
  - Neither enqueues; C2 runs one Sonnet review round then before_pr.sh --enqueue.
- Added 18:25 (owner via chat C: C2 holds ALL remaining rc.3 work; NO cut until done):
  - T1386 leftovers: (a) step-3 PausedMap proof on n1_pixel_b lock 4, staging switch then back to 0 — Sonnet lane
    DONE: PR #893 enqueued (staging step back at 0, confirmed). Found: paused card clipped on the Facts
    map → T1565 (claimed), Sonnet ui lane fix/T1565-paused-card-clipped, n1_pixel_b: PR #895 ENQUEUED (useFactsWindowSlot gives no window while held; test mutation-proved). PHONE PROOF OWED
    after merge: TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs install paused-map (staging step resets to 0 in finally; check after). (b) owner dialog: sign privacy "Counting map users" + store
    data-safety purpose (T1386 ## Owner open line) — batch with the T1549 picture questions.
  - T1564 (download rail covers credits "i", Water Map tab, named+unnamed): ticket PR #892 ENQUEUED by C2. Fix touches
    the T1549 rail: ask owner (34d options after T1549, or wait for 0.12.2) — settle before the cut.
- Next: owner picks on Q1/Q2 → lane U phase 2 → proofs (n1_pixel_mapbox, n1_iphone_mapbox) → review → merge →
  cut rc.3 (staging incl. T1478 deploy + smoke-staging, Play internal, TestFlight internal) → release notes + phone list.

## Owner phone-check list for rc.3 (draft)
T1373 T1423 T1485 T1486 T1487 T1494 T1495 T1496 T1499 T1512 T1513 T1514 T1536 T1548 T1553 T1554 T1558 T1516 T1560
T1561 T1549 T1506 (Facts window, #878) T1545 (pick on a named AND an unnamed stream, #887).
Non-phone: T1467 Play verdict, T1518 prod feeds deploy, T1386 privacy page signing, T1477 Search Console
after prod, Play FGS declaration (T1549).

## Update 2026-12-13 ~20:45 MST
- Owner picks recorded (PR #896 enqueued): T1549 Q1 A thin bar, Q2 A whole storage, notification words as lane N wrote;
  T1386 privacy page + data-safety SIGNED (data-safety.md: install id required; owner clicks Play form before prod);
  T1564 in rc.3, 34d options after T1549 merges.
- #892 #893 merged; #895 (T1565) queued, phone proof owed.
- Lane U phase 2 running (A/A, bell inbox; Corridor.failure line in saver.failed AFTER #894 merges). Lane N: PR #894
  (FGS) code+tests done, proof re-queued. Both told: n1_pixel_mapbox runs only on lock 1 (~/.claude/heavy-job.lock).
- Then: one Sonnet review round over #894 + U's PR (W69: store answers / large) → enqueue → T1564 options → cut.

## Update 2026-12-13 late
- Lane U phase 2 BUILT on feat/T1549-download-window (A/A, window stays, bell Downloads rows, 750 warning, iPhone line);
  not pushed; iOS proof running, Android proof queued on lock 1; then full check, PR (no enqueue). saver.failed
  line waits for #894.
- Lane N #894: swipe-from-recents still kills the process (service7 FAILED, after the startForeground fix). service8
  with diag queued on lock 1. Asked for root cause (FGS must start while app is in front; check isForeground before swipe).

## Update 2026-12-13 ~22:40 MST
- PR #899 (lane U, feat/T1549-download-window): built A/A, full check green; iOS pictures in wt-t1549-t1549-window/out/ios/.
  OWED: Android proof (scenario t1549-proof.mjs, lock 1), saver.failed line after #894. Sonnet review of #899 running.
- #894 (lane N): service13 on lock 1 testing the Wi-Fi-wait cause; not ready.
- Emulator rule agreed with the T1563 chat: 5580 (n1_pixel_mapbox) = lock 1 only; 5584 (n1_pixel_b) = lock 4 only.
