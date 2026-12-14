# 0.12.0-rc.3 — chat C4 restart page (took over from C3: `release-0-12-0-rc3-chat-c3.md` HANDOVER, 12-14 01:15)

Rules: no proof pictures in git; ui lanes `ui` type + model passed (Sonnet); heavy jobs only via scripts/heavy.sh
(5580 lock 1, 5584 lock 4, one iOS machine-wide); paused-map runs alone; prod is the owner's; W69 second review only
for sensitive changes. Peer: "T1563 and batch B proofs".

## Plan (owner's order)
1. heavy.sh status; requeue C3's gone runs.
2. #899 T1549 window: Seymour proof (t1549-proof6) → before_pr.sh --enqueue.
3. #894 T1549 service: service19 (incl. notifications refused); after #899 merges rebase, saver.failed failure line +
   test, CorridorDL logging decision, one Sonnet review, enqueue.
4. T1564 (pick D): Pixel + iPhone proofs, check; after #899 rebase, PR, enqueue.
5. T1565 DONE docs PR.
6. rc.3: all of #900 #898 #899 #894 T1564 merged → tell the T1563 chat → `make rc`.

## Log
- 01:13 took over. heavy: t1549-proof6 (C3's, alive, lock 1 waiting on t1563-pixel13), t1549-service19 (C3's, alive,
  queued behind it), t1564-proof2 lock 4 STALE (wrapper gone). wt-t1564 clean at 9fc4efe9e. C3 still alive; asked it
  about its T1564 lane before requeueing.
- 01:16 C3: T1564 lane STOPPED (I own wt-t1564); C3 stays open idle until proof6 + service19 end (if C3 closes they die:
  requeue with C3's commands). T1563 chat: t1563-ios3 holds iOS ~30 min more, will tell me when free; t1563-pixel14
  queued on lock 1 behind mine; #898 in the queue; #900 enqueues after both its phones pass.
- 01:16 T1565 DONE + archived: PR #901 (docs/T1565-done, wt-t1565-done), enqueued.
- 01:16 queued t1564-proof3 (Pixel, n1_pixel_b/5584/lock 4, --build) → wt-t1564/out/p3(.log).
- #894 plan after rebase: saver.ts failed(): `d.store.put({ ...c, state: "failed", failure: message })` (clear failure on
  resume/save); test: create rejects "DISK_FULL" → stored failure. CorridorDL: Log.i lines log the water name in release
  builds; decide after s19 shows what its diag reads.
- 01:26 proof6 (Seymour) 5/6: only the moving-bar step failed again, the save ended (4.1 MB) before the bar was read.
  Cause: the emulator slows only mobile data; proof was on Wi-Fi. Fix caa32a7e9 (pushed to #899): Wi-Fi only off for
  the run (on again at end), Standard on cellular umts, Close-up airplane step on hsdpa, running line accepts
  "x MB so far". proof7 queued (Coquitlam, lock 1, out/p7) behind service19 + t1563-pixel14:
    cd ~/dev/personal/wt-t1549-t1549-window && T1549_Q='Coquitlam' T1549_ROW='.*Coquitlam River.*' HEAVY_LOCK=$HOME/.claude/heavy-job.lock scripts/heavy.sh t1549-proof7 30 -- bash app/tools/testbed/session.sh --allow-stale 'only the test-bed scenario changed since t1549-proof2' --max-min 60 -- node app/tools/testbed/run.mjs t1549-proof --no-r2 --out $PWD/out/p7 > out/p7.log 2>&1
  Used waters on 5580 now also: Seymour, Coquitlam (next fresh one: pick another).
- 01:28 t1564-proof3: layout right (rail under Layers, i alone in corner) but "no credit words after a tap on the i":
  the words fold back after CREDITS_FOLD_MS 5 s, faster than flow + screen read. Fix 2ee248f22 (local, not pushed):
  flow tap-id-then (i, then words, one flow). proof4 queued lock 4 (out/p4), --allow-stale (APK from 9fc4efe9e).
- 01:4x service19 (#894): ALL service steps PASS incl. notifications REFUSED. The refused step asserts serviceUp()
  (dumpsys: CorridorDownloadService isForeground=true) after Home + swipe, with the process alive; then it ended and was
  kept, no notice shown. So refused DOES run the FGS: no code fix. service18's "no foreground service" = too fast.
  Allowed run: shade "Downloading Pitt River 75% · 82 of 110 MB", then "is saved" with the app closed, Offline maps
  lists "Pitt River · 19 km part: 69.3 MB".
  CorridorDL decision: keep, as Log.d (diag reads them; no assertion does; only water name + percent). Do in the rebase.
- t1564-proof4: named water PASS (gap 27 px under Layers, edges level, clear of the i; rail opens window; i → words →
  card). Unnamed step pending.
- 01:41 service19 done rc=0 (all PASS). C3's jobs all ended; told C3 it may close.
- 01:39 t1564-proof4 PASS 3/3 (named + unnamed). Fix 2ee248f22 pushed. Ticket Proof section written (uncommitted until
  the check ends). t1564-check (pnpm -C app check via heavy, out/check.log, CHECK_RC=) running on pool slot 2;
  t1564-ios1 queued on lock 2 (--build, out/ios1(.log)):
    cd ~/dev/personal/wt-t1564 && HEAVY_LOCK=$HOME/.claude/heavy-job-2.lock scripts/heavy.sh t1564-ios1 30 -- bash app/tools/testbed/session-ios.sh --build --max-min 40 -- node app/tools/testbed/run-ios.mjs t1564-proof-ios --out $PWD/out/ios1 > out/ios1.log 2>&1
  T1563 chat wants iOS after mine (t1563-ios4): MESSAGE THEM when ios1 ends.
- 01:45 #894 work done early, STACKED on #899 (local branch rebased onto origin/feat/T1549-download-window; conflicts in
  core/package.json + scenarios/index.mjs were additive). c758caa0d: saver.failed keeps `failure: message`, save/resume
  clear it; test (create rejects DISK_FULL; mutation-proved both ways); CorridorDL → Log.d with a comment. NOT pushed yet
  (push = force-push of the rebased branch; do it after #899 merges and a rebase onto main). t1549-svc-check (pnpm check,
  out/check.log) queued in the pool; ONE Sonnet review running (W69). After #899 merges: rebase onto main, push
  --force-with-lease, before_pr.sh --enqueue.
- 02:00 proof7 FAIL at setup: search "Coquitlam" lists the cities first; Coquitlam River is below the fold (test data,
  not app). proof8 started 02:01 with T1549_Q='Indian River' T1549_ROW='.*Indian River.*' (out/p8). AVOID city-name waters.
- 01:5x Sonnet review of #894 (the one W69 round) DONE: nothing serious. To fix after svc-check ends (no mid-gate edits):
  (1) saver followService: ended lists keep a retried id (A fails, retried, saved → "did not finish"): drop id on
  re-entering downloading, dedupe; (2) Kotlin update() vs end() race leaves an ongoing notice: synchronize on Companion
  (start/update/end + onStartCommand live/cancelled); (3) call() order: one promise chain; (5)(6) play-fgs-declaration.md
  wording: Wi-Fi hold/resume stops/starts it, a background start refused is not retried, the 6 h notice. (4) onTimeout
  JS not told: left (later update no-ops, end() still posts the notice) — say so in the PR.
- 02:0x checks: T1564 check green except a crash-stub :53535 collision (two checks at once); that file alone 3/3 PASS.
  #894 check: 11292 tests PASS, 1 vitest-worker RPC timeout under load (not a test). T1564 ticket proof note pushed.
- 02:11 proof8 FAIL: query "Indian River" == the row's name, so open-result tapped the SEARCH FIELD. RULE: the query must
  be shorter than the row (Mamquam / '.*Mamquam River.*'). proof9 started 02:12: T1549_Q='Indian Riv' (out/p9).
- 02:15 #894 review fixes committed f9755823e (local, stacked on #899): ended lists (mutation-proved), one promise chain
  for service calls (mutation-proved, slowStart fake), Kotlin @Synchronized start/update/end + onStartCommand/onTimeout
  in synchronized(Companion) (compiled: :bg-download:compileReleaseKotlin rc 0, needs ANDROID_HOME), Play words (Wi-Fi
  hold/resume, background start not retried, 6 h notice). Queued: service20 (--build, Harrison Riv / Stave Riv, lock 1
  after proof9, out/s20) since native code changed; check:fast (out/fast.log).
    cd ~/dev/personal/wt-t1549-t1549-service && CORRIDOR_Q='Harrison Riv' CORRIDOR_ROW='.*Harrison River.*' CORRIDOR_Q2='Stave Riv' CORRIDOR_ROW2='.*Stave River.*' HEAVY_LOCK=$HOME/.claude/heavy-job.lock scripts/heavy.sh t1549-service20 30 -- bash app/tools/testbed/session.sh --build --max-min 70 -- node app/tools/testbed/run.mjs corridor-service --no-r2 --out $PWD/out/s20 > out/s20.log 2>&1
- 02:23 proof9 (#899, Indian Riv) PASS 6/6: window stays, bar "33% · 6 of 17 MB" on slowed cellular, bell lists the
  running download, bell Saved, offline map, airplane mid-download → "The download stopped" in words, then Done.
  #899 ENQUEUED 02:25 at caa32a7e9 (out/ moved to scratchpad/t1549-window-out: out/ is not ignored, it blocks the gate).
- 02:21 t1564-ios1 PASS 3/3 (9 pt under Layers, edges level, clear of the i; both open). Told T1563 chat iOS is free.
  T1564 ticket: IN PROGRESS (ledger: only Claude's step left), proofs in words, pushed (head on origin).
- #901 (T1565 DONE) MERGED 08:22Z. #898 MERGED. Waiting: #899 (queue), #900 (T1563 chat: after both phones pass).
- check:fast for #894 green (types/lint with the review fixes).
NEXT when #899 merges: (a) wt-t1564: rebase onto main, push -f-w-l, open PR, enqueue; (b) wt-t1549-t1549-service:
  rebase onto main, push -f-w-l, enqueue AFTER service20 passes (it builds from the review-fix commit).

## rc.3 — for the owner (DRAFT until all five merge; `make rc` also writes what-to-test.txt from the commit subjects)
### Release notes (plain words)
- Satellite maps: after Download the save window stays open with a bar ("42% · 18 of 43 MB"), then Done. The bell lists
  downloads. On Android the download goes on after you close the app or swipe it away (a bar in the notification shade,
  then "… is saved"); it still goes on if notifications are off. A failed download says why.
- A water's Map tab: the download button now stands under Layers; the map credits "i" in the corner can be tapped again.
- Fish that need a licence or stamp (steelhead, salmon, Shuswap trout) show it on a line under the fish, like White sturgeon.
- Gauges: one Flow / Level choice drives the headline, the map and the chart; the map and list show only the gauges used
  for the estimate; a gauge tap lights its river; "Open in the web app" opens that gauge.
- Unnamed streams have a Map tab; picking one opens its map.
- A water's Facts tab map is the same map as the browse map (opens fast, keeps its place on Back).
- The paused-map notice is not cut off on the Facts tab.
- Rules header: one shade when it sticks. Map keys: water colours match the satellite layer; the Runs key shows passes.
- Data: rivers are cut where a management-unit line crosses them, so each part has the right unit's rules.
- Web: the data and feeds hosts tell Google not to list them.
### Owner phone-check list (Pixel + iPhone, staging data)
T1373 T1423 T1485 T1486 T1487 T1494 T1495 T1496 T1499 T1512 T1513 T1514 T1536 T1548 T1553 T1554 T1558 T1516 T1560
T1561 T1549 (window + bar + bell; Android: close the app mid-download, the shade bar, "is saved"; notifications off)
T1506 (Facts window) T1545 (pick on a named AND an unnamed stream) T1565 (paused card on Facts) T1564 (download button
under Layers, "i" taps) T1563 (stamp lines).
### Owner non-phone steps
1. T1467: read the Play verdict. 2. T1518: prod feeds deploy. 3. T1477: Search Console after the prod deploy.
4. T1386: Play Console Data safety: "Device or other IDs: required". 5. Play Console, App content, Foreground service
permissions, "Data sync": paste tickets/T1549-files/play-fgs-declaration.md (updated by the #894 review) and a 60-90 s demo
video as its steps say. 6. Prod promote is yours (docs/runbooks/release-by-hand.md).
- 09:30Z (02:30) #899 MERGED. T1564 rebased onto main (8 commits, no options switch left), PR #902 opened + ENQUEUED
  (out/ moved to scratchpad/t1564-out). service20 running (start PASS). #894: rebase onto main AFTER s20 ends, then
  push --force-with-lease + enqueue. Told T1563 chat; agreed: whoever sees the last merge tells the other; I run make rc
  unless they say they will.
- 02:40 service20 (#894, build with review fixes, Harrison/Stave) PASS 5/5 incl. refused. #902 (T1564) MERGED.
  #894 rebased twice (after #899, after #902: scenario list), T1549 ticket: proofs in words, IN REVIEW, open owner line
  (Wi-Fi wait notice; default none), title shortened (93 max), ENQUEUED ~02:50 at a11cea2a2.
- Cleanup done: worktrees wt-t1549-t1549-window, wt-t1564, wt-t1565-done removed; ~/dev/personal/t1564-pictures deleted.
  Left: wt-t1549-t1549-service (after #894 merges); outputs in scratchpad/t1549-*-out, t1564-out (throwaway).
- WAITING: #894 (queue), #900 (T1563 chat: ios4 running; they enqueue on PASS and message me). Then: make rc.
- 03:0x rc prep: logins OK (gh, wrangler, r2), on power, 209 GB free, 16 secrets. `make rc DRY=1` on main refuses: an rc
  is cut from release/0.12.0 (233 commits behind main). rc.2's path (notes release-0.12.1-ui-build.md 224-256):
  (1) PR chore/0.12.0-rc3-main: merge origin/main into release/0.12.0, title "chore(release): bring main into
  release/0.12.0 for 0.12.0-rc.3", base release/0.12.0, merged by gh; (2) main checkout `git switch release/0.12.0 &&
  git pull --ff-only` (no stash; untracked review files stay); (3) rehearse: `.venv/bin/python -m pipeline release
  --staging --dry-run --build --rehearse-follows`, clear WOULD STOPs (rc.2 needed an atlas rebuild via heavy.sh +
  --promote); (4) `make rc`; (5) the push line it prints (versionCode commit + feedback log); (6) merge-back PR
  release/0.12.0 -> main; (7) switch the checkout back to main. Tell the T1563 chat before (release day: no other chat
  runs heavy jobs while the release holds the checkout, AGENTS 18).
  RISK: T1474 river-cut code is on main; its ticket says the T1474 DATA rebuild comes after rc.3. If the rehearsal wants
  an atlas/data rebuild because of T1474, STOP and ask the owner (it would ship T1474 data in rc.3).
- 09:54Z (02:54) #894 MERGED. wt-t1549-t1549-service removed (no worktrees of mine left). Merged: #898 #899 #901 #902
  #894. Only #900 left (T1563 chat: ios5 running ~30 min, then enqueue, CI+queue 30-40 min; if the app fails it won't
  make rc.3 -> owner question in the morning). Background watcher on #900. Told T1563 chat about the release hold.
- OWNER RULE for the cut (T1474 ## Owner, 12-13): "rc.3 ships no new data; the data rebuild with this fix comes after
  rc.3, inside 0.12.0, before prod". T1474 code (POLICY_VERSION 58) IS on main. So the rc.3 release must reuse the live
  data (no new r-id built with T1474). If the rehearsal wants an atlas rebuild: do NOT rebuild; find rc.py's no-data path
  (rc.2 era note: owner chose "PR build, no data release" once); if none, ask the owner (it blocks the cut).
  Found: release.py stops on a code-behind atlas unless `--ship-stale-atlas REASON` (printed, every reason listed).
  rc.py does not pass it. Route if the rehearsal says "atlas NEEDS REBUILDING" only for T1474/code reasons:
  `.venv/bin/python -m pipeline release --staging --push --ship-stale-atlas "owner 2026-12-13: rc.3 ships no new data;
  the T1474 rebuild comes after rc.3"` then `make rc FROM=site`. Check first that the rehearsal shows no NEW r-id from
  other code (if a new r-id appears anyway, ask the owner).
- 11:45Z (04:45) #900 MERGED (99852b2e2), #903 merged. ALL FIVE IN. Cut started: release/0.12.0 is an ancestor of main
  (ff). PR #904 chore/0.12.0-rc3-main -> release/0.12.0 (worktree ~/dev/personal/wt-rc3-main); no merge queue on the
  release branch: merge it by hand (`gh pr merge 904 --merge`) once checks are green. Told T1563 chat: release hold on.
- 04:5x #904 MERGED (ci ok green; merged by hand: no queue on release/). MAIN CHECKOUT NOW ON release/0.12.0 at
  c2801b4a0 (switch back to main after the merge-back). pnpm install done. Rehearsal running:
  `.venv/bin/python -m pipeline release --staging --dry-run --build --rehearse-follows` → scratchpad/rc3-rehearse.log
- 05:1x-06:0x REHEARSAL (log scratchpad/rc3-rehearse.log; release built r-cfb8e97ccdb7 dry):
  (1) WOULD STOP atlas NEEDS REBUILDING: 4 reasons, all T1474 code (build.py, regions.py, border.py) + curated.py
      (16baf078b T1546 path fix, no output change) → --ship-stale-atlas per the owner's 12-13 ruling.
  (2) site SEO build FAILS: "63762 page(s) differ from the app": T1563 stamp sub-line ("You need … Steelhead Conservation
      Surcharge Stamp ›") in the app's trout table, not drawn by app/tools/seo pages. Log
      data/generated/release/checks/r-cfb8e97ccdb7/tests/site-SEO-build.log.
  (3) app conformance pin reads.release.test.ts:87 C615 lacks the new `salmon_stamps` field (T1563).
  (2)+(3) sent to the T1563 chat to fix on main by PR; then cherry-pick -x onto release/0.12.0 by PR (no queue there:
  merge by hand when ci ok), re-rehearse, then the real release with --ship-stale-atlas, then make rc FROM=site.
- 06:2x REHEARSAL DONE: real run would STOP 3 times: (1) atlas (T1474 → --ship-stale-atlas); (2) 10 golden pages
  change (all `salmonStamps`, T1563): the real run prints the diff; accept with --accept-fixtures <token> only if every
  change is salmonStamps (rehearsal token ed3f6e55c1ff; same re-cut = same token); (3) 16 failures on the candidate:
  SEO family (11 + site build), conformance reads 5-6 + inputs T09, ui-native a11y vedder_1010 runs: all T1563 →
  #905 (T1563 chat; W69 Opus review running). Full list sent to them.
  After #905 merges: PR cherry-pick -x onto release/0.12.0, merge when ci ok, re-rehearse (expect only (1) and (2)),
  then the real: `.venv/bin/python -m pipeline release --staging --push --ship-stale-atlas "owner 2026-12-13: rc.3 ships
  no new data; the T1474 rebuild comes after rc.3" [--accept-fixtures <token>]`, then `make rc FROM=site`.
- 13:40Z #905 MERGED (T1563 SEO stamps + T04 pin; 12 SEO failures). #906 enqueued (stamps.test, a11y vedder_1010, T09
  pin). T1563 chat: with both, all 16 pass on r-cfb8e97ccdb7; page-vs-app 0 differ over 19,777 waters.
  Worktree ~/dev/personal/wt-rc3-fix, branch chore/0.12.0-rc3-t1563-fix off release/0.12.0: #905's e78299325 picked
  (-x) as e1ea236b9. After #906 merges: pick its commits (-x), push, PR --base release/0.12.0
  "fix(T1563): stamp lines on the site and the pins, for 0.12.0-rc.3", merge by hand when ci ok, pull in the main
  checkout (on release/0.12.0), re-rehearse. wt-rc3-main removed.
- 13:52Z #906 MERGED. Picked (-x) as d3c03e440. PR #907 (chore/0.12.0-rc3-t1563-fix → release/0.12.0) open; merge by
  hand when `ci ok` passes (`gh pr merge 907 --merge`), then in the main checkout `git pull --ff-only`, re-rehearse.
- 14:1xZ #907 MERGED into release/0.12.0 (f3814b3a4); main checkout pulled. Rehearsal 2 running → scratchpad/rc3-rehearse2.log
  (expect only: atlas (→ --ship-stale-atlas) and golden pages (→ --accept-fixtures <token> after reading the diff)).
- 15:03Z Rehearsal 2 stops: (1) atlas → --ship-stale-atlas; (2) fast-fail: T04 reads 5-6 + T09 inputs 1 (Vedder
  `salmon_stamps` pins) fail on the LIVE r-84bc248084d8, cut before stamps → fixed: `vedder515Display(dir)` in
  app/conformance/src/regs/oracles.ts excuses that one release by name (139/139 on it; 2 fail with the name removed).
  #908 (main, enqueued) + #909 (pick onto release/0.12.0: merge by hand on `ci ok`, then pull, rehearse 3);
  worktrees wt-t1563-pins + wt-t1563-pins-rc (remove after). Remove the name once rc.3 is live (a ticket for later).
  (3) 10 golden pages, every key change `salmonStamps` → --accept-fixtures ed3f6e55c1ff (token re-checked in rehearsal 3).
  (4) candidate app rc=1: 12296 tests passed, only a vitest "Timeout calling onTaskUpdate" (load ~19) → noise; the real
  run re-runs it.
- 16:07Z #909 merged (release/0.12.0 at fd5c9fcf1). Rehearsal 3: fast-fail clear; stops = atlas, 10 golden pages
  (token ed3f6e55c1ff unchanged), app rc=1 again = only vitest `Timeout calling "onTaskUpdate"` (12296 passed, free mem
  76%): the known flake, T1493 gates.md "rerun once, not FAIL". Real run 1 started (--staging --push
  --ship-stale-atlas "owner 2026-12-13 ...") → scratchpad/rc3-real1.log; expect a stop on the golden pages: read the diff,
  rerun the same command + --accept-fixtures ed3f6e55c1ff (a stop on the app flake alone = the one rerun).
- 16:2xZ Real run 1 STOPPED at follows on the 10 golden pages, as expected. Read them as JSON vs HEAD: every page adds
  only `keep.salmonStamps` ("You need Conservation Surcharge Stamp for salmon › only if you keep salmon (not kokanee)");
  edge_unnamed, vedder_1010, vedder_515 also give the Steelhead row "You need Steelhead Conservation Surcharge Stamp ›
  only if you fish for steelhead, even to release them". All T1563, right by the rules. Real run 2 = same command
  + --accept-fixtures ed3f6e55c1ff → scratchpad/rc3-real2.log.
- 17:12Z Real run 2: fixtures accepted + committed (d3c1c9f3f, not pushed yet: the release pushes). STOPPED at follows,
  8 app failures: 5 Chrome layout `spawnSync ETIMEDOUT`, 2 "Test timed out", 1 more; load avg 38 at the time (other
  chats). All 8 files alone on the candidate: 74/74 passed (scratchpad/rc3-8fails.log) → load. Real run 3 = same
  command → scratchpad/rc3-real3.log.
- 17:21Z Real run 3 stopped at preflight (fixtures commit not on origin) → pushed d3c1c9f3f to release/0.12.0; real
  run 4 → scratchpad/rc3-real4.log (follows from 10:15 PT). HOLD: the T1563 chat asked me to start no heavy step after
  these follows until it sends "fseventsd done" (owner restarting fseventsd; a timeout then = the restart, rerun).
  Builds (`make rc FROM=site`) wait for that word.
- 17:31Z PAUSED: the owner's Mac was swapping (load 45, swap 11.2/12 GB); at the T1563 chat's ask I stopped real run 4
  mid-follows (release pid + 4 job groups: app vitest, site-seo, slow tier, data tier). Restart ONLY on its "go": rerun
  the same command (→ rc3-real5.log); it resumes at follows. Consider fewer parallel follows (the owner needs the Mac).

## HANDOVER (C4 → C5, 2026-12-14 10:35 PT, the owner is rebooting the Mac)
State:
- release/0.12.0 on origin at d3c1c9f3f (#907 T1563 picks, #909 stamp pins, the fixtures re-cut commit). The main
  checkout is ON release/0.12.0 and clean. #908 (same pins fix, main) was in the merge queue: check it merged.
- Candidate r-cfb8e97ccdb7 built (data/release/). Live = r-84bc248084d8. Nothing promoted, nothing on staging, no tags.
- The release run was stopped mid-follows (owner's Mac swapping). The scratchpad logs (rc3-*.log) may be gone after
  the reboot; nothing in them is needed.
Next, ONLY after the owner's "go" (or his own word in the new chat):
1. `scripts/heavy.sh --status`; check the load is low and the owner is fine with the Mac being busy (~45 min of follows).
2. From the main checkout on release/0.12.0:
   `.venv/bin/python -m pipeline release --staging --push --ship-stale-atlas "owner 2026-12-13: rc.3 ships no new data; the T1474 rebuild comes after rc.3, inside 0.12.0, before prod" --accept-fixtures ed3f6e55c1ff`
   It resumes at follows. A stop where every test passed and only vitest "Timeout calling onTaskUpdate" shows =
   the known flake (T1493 gates.md: rerun once). Layout-test `spawnSync ETIMEDOUT` under load = rerun those files
   alone on the candidate (RELEASE_DIR=data/release/r-cfb8e97ccdb7 REGS_STORE_REQUIRED=1), then rerun the release.
3. `make rc FROM=site` (site, claim, Play internal, TestFlight internal, notes, fixedin, speed); the T1478 staging
   deploy + `node app/tools/smoke-staging.mjs`.
4. The printed push line; the merge-back PR release/0.12.0 → main; `git switch main && git pull --ff-only`.
5. Tell the T1563 chat the release hold is over. Give the owner the rc.3 draft above (release notes, phone-check
   list, non-phone steps).
6. Later ticket: remove "r-84bc248084d8" from BEFORE_STAMPS in app/conformance/src/regs/oracles.ts once rc.3 is live.
   Remove worktrees ../wt-t1563-pins and ../wt-rc3-fix.
