# 0.12.0-rc.3 — chat C3 restart page (took over from C2: `release-0-12-0-rc3-chat-c2.md` HANDOVER; history in git log)

## NOW (2026-12-13 23:33 MST)
- #899 T1549 window: lane U fixes PUSHED f876b989e ((a) honest download line, (b) tokens where one exists — left
  literal: DownloadPanel bar 10, DownloadRows bar 6, Meter 6 / MarkBar minWidth 6, (c) spaceCardLines one refusal
  line); check RC 0. Android proof t1549-proof2 (--build) queued on lock 1 → wt-t1549-t1549-window/out/p2c3.log,
  out/p2c3/. Then before_pr.sh --enqueue (no pictures).
- Proof pictures: owner 23:35 "we dont need proof pictures" → none committed (T1549 iOS ones stay local); runs
  still gate, results cited in words. T1564 options.png goes to him in chat only.
- #894 T1549 service: service14 FOUND the cause = the TEST: Mamquam's tiles cached from 13 earlier runs → 152 MB
  "saved" in 0.27 s, service ended correctly before Home; a stale "is saved" notice passed step 3. Scenario now saves
  Cheakamus (allowed) + Seymour (refused), checks only that water's notice, stops on an instant save (ee50c6527).
  Wi-Fi only OFF during the run (8b6949224). service15 queued on lock 1 → wt-t1549-t1549-service/out/s15.log.
  service14's put-back failed (More tab flake): device may hold a Mamquam corridor + Wi-Fi only off; s15 puts back.
- #895 T1565 MERGED 23:20. Proof t1565-proof on lock 4 from ~/dev/personal/wt-t1565-proof → out/p.log, out/p/;
  after: staging step must read 0.
- T1564 options DONE (lane): ~/dev/personal/wt-t1564/tickets/T1564-files/options.png (copy ~/dev/personal/t1564-pictures/),
  Today/A/B/C × named (Mamquam) / unnamed (Region 2). Branch feat/T1564-rail-clear-of-credits (stacked on #899), switch
  testbed flag railPlace. Recommend A (rail above the credits row, smallKeyBottom; only WaterMapView.tsx). B: "i" tap box
  overlaps rail ~8 dp + changes the shared credits row; C: rail off its usual corner. Ask owner in the MORNING.
- Morning questions (dialog + push, picture in chat first): Q1 T1564 A/B/C (only question so far).

## 2026-12-13 23:47 — staging cross-talk (lesson)
paused-map (T1565 proof) sets the STAGING map guard to step 3 for ~12 min: EVERY device reading staging shows "The map
is paused", on every lock. It broke t1549-proof2 (setup: no Layers) and would have broken service16 (stopped by C3).
Another chat's ios-proof-b2 (lock 2, from 23:36) ran under it too: its map steps 23:41-~23:53 are not evidence.
Rule for this chat: run paused-map ALONE (no other staging device run at the same time).
Chained: scratchpad/after-t1565.sh waits for t1565-proof2, checks step 0, then t1549-proof3 (#899, out/p3c3) and
t1549-service17 (#894, Coquitlam + Seymour, out/s17) on lock 1. T1564 option D (lane, t1564d) queued on lock 4.
service15 PROVED the hold (process alive + FGS "Downloading Cheakamus 35%" after swipe, "is saved" with app closed);
s16/s17 scenario: bar OR this water's done notice after the swipe, coldStart to reopen (f61c1c12c).
Owner 23:40 on T1564 A/B/C: "maybe under layer button instead?" → D being built; show Today/A/D, then build the pick.

## 2026-12-14 00:08 — T1564 PICKED D
Owner picked D (download rail under the Layers button) from Today/A/D (options-AD.png, ~/dev/personal/t1564-pictures/). Lane builds D only on feat/T1564-rail-clear-of-credits (stacked on #899): switch removed, no-overlap test, Pixel lock 4 + iPhone proofs (no pictures). PR after #899 merges.
T1565 proof PASSED 6/6 (t1565-proof2, staging read 0 after; T1563 chat told 23:54). Ticket to mark DONE in the next docs batch.

## 2026-12-14 00:29 — tile cache + 5580 clash
proof3 (#899): 5/6 PASS; step 2 saw "Mamquam River is saved 100% · 22.6 MB" at once = CACHED tiles (window itself right). service17 void: T1563 chat installed its APK on 5580 at 00:24:45 (it used lock 3; now lock 1 only). Waters already saved on 5580 (never reuse there): Mamquam (Std + Close-up), Cheakamus, Cowichan. Chain2: t1549-proof4 (T1549_Q=Seymour, out/p4c3) then t1549-service18 (Capilano + Alouette, out/s18) on lock 1.

## 2026-12-14 00:55 — the slowed link was never slow
`adb emu network speed` shapes the emulated MOBILE radio only, not Wi-Fi: all service runs downloaded at full speed (service18 Capilano 60.8 MB < 4 s: not cache). corridor-service now downloads on cellular (hsdpa) and stays there to the put-back (486917208). service18 step 4: "refused: no foreground service" — likely the same speed issue, UNPROVEN. #899 t1549-proof stays on Wi-Fi (its saves obey Wi-Fi only); proof4 = Maestro flake at step 1; proof5 stopped (load wait) for this change; proof6 (Seymour, out/p6c3) then service19 (Pitt + Chilliwack, out/s19) on lock 1. Saved on 5580 now: Mamquam, Cheakamus, Capilano (part), Alouette (maybe), Cowichan.

## 2026-12-14 01:11 — rc.3 cut coordination (relayed by the T1563 chat, owner picks 12-14 01:1x)
(1) T1566 trout drift does NOT block the internal rc. (2) `make rc` (staging + Play internal + TestFlight internal; prod his) once #900, #898, #899, #894 and T1564 have ALL merged; whichever chat sees the last merge runs it and TELLS the other chat first (never twice). (3) #900 waits for a passing iPhone run. Matches the owner's own C3 prompt step 4. C3 cleaned: wt-t1565-proof, wt-t1565-t1565, wt-t1386-t1386-proof removed (all in main).
