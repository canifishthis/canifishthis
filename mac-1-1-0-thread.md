# mac-1-1-0-thread: the Mac's 1.1.0 log from 2026-12-27 on (goes on from mac-1-1-0.md, which is over the 60-line limit of --note)
(older lines: this note's history on the notes branch)

## 2026-12-28, 01:50 MST: ALL JOINED, TESTS READ, THE BUILD IS NOT STARTED: the Mac had no power (battery 5 %)
- `data/1-1-0` = backup `claude/project-thread-g7wpiy` = **6badebac7**: Creston (4 commits) and the upper creeks (4) joined on Dawson's words (12-28 05:30Z). Main (66011235e) had nothing to merge.
- Step 4: T1647 with data 4 pass; fast-fail all but its vitest step; Python no-data tier all pass; app suite 94 red of 14,585:
  3 T800 (T1885's words; Dawson said yes to start with these red), 1 tide gauges, 90 regs/reads/store.release: goldens cut from r-b533cb47afd5, LATEST is r-82fc4a03690c.
  With RELEASE_DIR at r-b533cb47afd5 those three files pass, 274 of 274. All 94 must be green in step 7 (re-cut: app/tools/regs-recut/sync.mjs).
- `test-full.sh` (strict, --with-data) was run by mistake and stopped at chunk 41 of 121: about 290 red with the old bundle, not all traced. They are step 7's to clear.
- NEXT, once on power: step 5 from its first line (check main again, the two clim lines, then the build line). Nothing of step 5 has run.

## Build tries, 12-28: four tries, all causes fixed and reviewed (detail: this note's history on the notes branch)
- Later ticket, already live: `_nearest_exit` ranks exits by distance, never by whether the removed channel flows there.

## 2026-12-28, after 09:00 MST
- Pushed `data/1-1-0` (46f749f6a) to claude/project-thread-g7wpiy: base rules check (2f6774c1a) and the last five test files, both reviewed.
- The owner said "Yes" (15:33Z) to the two short creeks near Chilliwack being No Fishing all the way.
- Every red test of the trial copy is explained. Still waiting: four side channel names, cw-through size limit, 5 % year limit.
- test_phase3_rulings (7) and test_northrop_side_channel (3) pass on the trial; the slow tests have run (no data fault; the unnamed stream sweep needs its re-cut after the release).
- Next: answers, then the real release step (no --atlas), goldens, app tests, data PR.
- 12-28 09:55: REAL RELEASE built: data/generated/side/next/deliver/release/r-fe932c00c8d0 (commit 86401a5d7, 14 min, rc 0)

## 2026-12-28, 20:45 MST: rc.2 IS OUT (staging, Play internal, TestFlight internal; 1.1.0 build 64)
- Release r-a3380d2263b8, tag v1.1.0-rc.2 = 1862fbf34; release/1.1.0 = 0a5935a56 (build number). Site up, smoke 22 pass.
- Android gate: use TESTBED_AVD=n1_pixel (the kept n1_pixel_mapbox refuses `install`). Test bed fixes in PR 1469 (merged).
- PR 1477 merges release/1.1.0 back into main (auto-merge on). Trib sweep 153/36, nothing to change; test_tiles + sweep 63 pass.
- HELD: speed test, for rc.3 (coordinator). `make rc` was stopped by me at its speed step; nothing half done.
- rc.3: all bug hunt fixes + his UI picks. Cut and merge NOTHING into release/1.1.0 until the coordinator says the set is complete.
- Waiting for his yes: the seven items in the rc 2 summary (review tool old lines, visit table foot, request-walk pin, reserve p.10, Shaw/Morgan, border label, What's new).

## 2026-12-29: rc.3 IS OUT (staging, Play internal, TestFlight internal; build 65), rc.4 on trial
- rc.3: r-afcbbb3fdac8, tag v1.1.0-rc.3 = 681a6ac7c, release/1.1.0 = e44050cf8, merged back to main (#1547).
- rc.4 trial data (not published, not pushed): r-3ef70a6e3790, built in the side copy mac-data from main f5e3f61d4 + 1518, 1526, 1531, 1532's check, 1533, 1534, 1535, 1539, 1545.
- Answers against rc.3: 1545 changes six First Nations profiles on 7,028 Yukon border stretches; 1534 turns seven stream-closed lakes into open lakes (Silent since taken out) and
  brings back 22 small creeks the leaf prune had left out. Both told to the coordinator; the owner gets a card. No rule moves for any other reason.
- 1534 open point: two Norman Lakes 1 km apart (wbk:329461379 official, wbk:329459481 stocked). 1535 contains 1534, so it waits too.
- Passed: 1518, 1526, 1531 (Low Data Mode not testable), 1532, 1533, 1535, 1539. Merges wait for the owner's one answer.
- NEXT: the next trial with 1515 (new atlas) and 1551 (nearby gauges), then the final rc.4 data; STOP before publishing rc.4.

## 2026-12-30, 01:05 MST: FINAL rc.4 DATA BUILDING in the main checkout (release/1.1.0, not pushed yet)
- Owner 07:02Z: "make sure rc4 with everything is on by morning"; 07:08Z: merge 1515, 1560, 1551 and release rc 4 to staging, Play internal, TestFlight. All three merged (main dcf0f1533). Whole-river satellite saving goes in too: nothing is released until it is merged and tested on a phone.
- The release tool cannot put data out apart from the site (its rc tag starts staging-deploy), so all of it goes in one go.
- FOR THE rc 4 NOTES, two lists read and accepted at the atlas promote (coordinator agreed, not the owner's words):
  1. seven authored cuts not placed: Atnarko/Tweedsmuir boundary, Burton Creek Hwy 6, Dutch Creek, Okanagan oxbows, Pennask Creek, Pitt/Garibaldi, Wood River/Hamber. Same list as rc.3's base.
  2. lake id 329650506 (nameless, west of Blue River) is gone: the McCormick Lake fix (T2133) took the wrong name off it; its row in lake_surveys.json does nothing now.
- Test expectations for rc.4: commits on release/1.1.0, reviewed OK; pins to re-cut with the goldens are in scratch pins.patch.

## 2026-12-30, 03:12 MST: rc.4 READY UP TO THE UPLOAD, WAITS FOR ONE YES (T2159, /changes)
- Candidate r-320ad7c78d1a. Rehearsal (69addd134): fresh copy green; five stops, all read: /changes 160 KB of 30 (T2159, his yes needed; then 617 waters, 12 KB; against the public release 2,709 waters, 30,270 B of 30,720, tight for production);
  classified pins (Cougar Lake, Hudson Bay Lake named, T2132; 0e851e516); bindings diff; 10 golden pages; tests: 3 app pins (scratch pins.patch, with the re-cut), T57 sweep (listed canals named, 751fb9b85). Both commits reviewed OK by an independent agent.
- Its follow-up, not done: the sweep does not see creeks above a canal (true of every canal); the three Serpentine creeks were checked by hand and carry the rules.
- 1562 (5b86bb51d) tested: Android minified release build and iPhone 17 simulator, all steps; saved photos seen at 200 m and 50 m scale in airplane mode on Android. NOT tested: iPhone with no internet (the simulator cannot; the app's "Simulate offline" does not stop the map), TalkBack, VoiceOver.
- NEXT: merge main with 1562 (and T2159 after his yes), app tests, `release --staging` with the accepts and --push, then feeds worker, site, Android gate, Play internal, TestFlight.

## 2026-12-30, 07:02 MST: PAUSED by the owner ("It won't stay online so you can pause"). NOTHING UPLOADED, nothing tagged.
- release/1.1.0 = 2e2f153bc, pushed (0268df7d5 + main 953616fd0 with 1563; tree 8938d78cd). Candidate r-320ad7c78d1a. LATEST still rc.3's r-afcbbb3fdac8.
- Passes that count for that tree: fast-fail, fresh copy. The real run (`release --staging`) stopped at checks for the binding diff, NOT YET READ OR ACCEPTED.
- DO NOT start again until the coordinator passes on the owner's word that the Mac is on good internet (it may be on a hotspot).
- NEXT: read data/generated/release/checks/r-320ad7c78d1a/binding_diff.txt; if all intended: `.venv/bin/python -m pipeline release --staging --accept-diff data/generated/release/checks/r-320ad7c78d1a/binding_diff.json`; then the golden pages (--accept-fixtures <token>), rc4-pins.patch committed with the re-cut, --push. A dropped upload is safe: the pointer goes last, the same command resumes.
- Copies: ~/.claude/projects/-Users-dawson-horvath-dev-personal-canifishthis/rc4-pins.patch and rc4-oldsnap/ (rc.3 and public snapshots in the old form; app/dist/seo-snapshots has the new form). caffeinate ended: start it again.
