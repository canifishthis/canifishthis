# mac-1-1-0-thread: the Mac's 1.1.0 log from 2026-12-27 on (goes on from mac-1-1-0.md, which is over the 60-line limit of --note)
(older lines: this note's history on the notes branch)
- Step 5's check against main (14d7d95a5): prints nothing, so main needs no merge now. NOT done yet: step 4 of the build steps.
- GitHub code scanning: C/C++ taken off on Dawson's word (12-27), the other languages kept, read back.
- NEXT: Dawson's yes for the build, then mac-build-steps.md from step 4.

## 2026-12-27, about 21:25 MST: ON HOLD, four data fixes join first (Dawson picked "wait for all"; his yes to the build stands on that)
- [x] Hall Road Pond (T200, #1453): 0562e98c9, f41ff1fd6, ebcd5d2f0 cherry-picked; `data/1-1-0` = backup = 4bb762237. 47 tests, `mini_release --check`, `check_curated --waters` (0 errors) pass.
  After the build: `.venv/bin/python -m pipeline.stocking.matches --check --release`; search "Hall Road Pond" must open Children's Fishing Pond. #1453 stays unqueued until the build's PR merges.
- [x] T1628 Shannon Lake joined: `data/1-1-0` = backup = b3d7d4942 (8 tests, `mini_release --check`, `check_curated` pass). [ ] T1665 upper creeks above a head lake (reach run and count on the Mac; Dawson reads the list). [ ] T1656 Creston edge (Dawson sees the pictures).
- Then: step 5's check against main again, step 4 (full tests), the build.

## 2026-12-27, about 22:40 MST: Creston and the upper creeks measured on trial copies, NOTHING JOINED
- **T1656 Creston: the trial build (small box) stops at the area-cut gate, G1 on 356515219:0** (159 m creek, 46 m inside at its lake end; the floor closes all of it).
  Its fix is with the bug-fix thread and Dawson. Rule km: Goat River 24.0 to 0.15, Corn Creek 26.3 to 2.9, all creeks 294 to 86. Pictures are in the project thread.
- **T1665 upper creeks, reach step on the live atlas, switch off against on: 5 rules and 1 licence gain water, none lose any.** Cowichan r4 closure all year +1,239 km
  (every creek above Cowichan Lake); Stamp bait ban +821 km above Great Central Lake; Alouette r2 and North Alouette r1 (May 1 to June 30) +15 km above Jacobs Lake;
  Puntledge fly only +0.8 km (closed already); Chilko Class II licence +3,594 km above Chilko Lake. Alouette Lake's creeks were already closed all year (r1).
  The scratch corpus lacked 14 lakes that only the new map has, and both runs stopped at the DFO salmon places for that kind of reason, after the rule and licence
  tables were written: the DFO places are NOT compared.

## 2026-12-28, 01:50 MST: ALL JOINED, TESTS READ, THE BUILD IS NOT STARTED: the Mac had no power (battery 5 %)
- `data/1-1-0` = backup `claude/project-thread-g7wpiy` = **6badebac7**: Creston (4 commits) and the upper creeks (4) joined on Dawson's words (12-28 05:30Z). Main (66011235e) had nothing to merge.
- Step 4: T1647 with data 4 pass; fast-fail all but its vitest step; Python no-data tier all pass; app suite 94 red of 14,585:
  3 T800 (T1885's words; Dawson said yes to start with these red), 1 tide gauges, 90 regs/reads/store.release: goldens cut from r-b533cb47afd5, LATEST is r-82fc4a03690c.
  With RELEASE_DIR at r-b533cb47afd5 those three files pass, 274 of 274. All 94 must be green in step 7 (re-cut: app/tools/regs-recut/sync.mjs).
- `test-full.sh` (strict, --with-data) was run by mistake and stopped at chunk 41 of 121: about 290 red with the old bundle, not all traced. They are step 7's to clear.
- NEXT, once on power: step 5 from its first line (check main again, the two clim lines, then the build line). Nothing of step 5 has run.

## Build tries, 12-28 (local time)
- Power came 01:50. Try 1 (6badebac7) stopped 02:07 at the area-cut gate: Great Blue Heron, Peach Creek (Chilliwack). Two `whole` rows, reviewed, to be confirmed by the owner before production (08f67013f).
- Try 2 (02:14, 08f67013f): map, parity, clim, facts ok. Reach stopped 02:38: 5 Morice side channel pieces straddle the Lamprey Creek cut.
- Cause: T1686 atlas-5 (8ac157cda) `_nearest_exit` by the junction's point, also for a river's own side channels: 360213358 lost its join to the main river at 57,623 m. Proof: scratch `morice/probe.py`, `probe2.py` (trial fix: same watershed code keeps the old distance).
- Owner said yes to the Morice fix (02:51) and "Fix any small issues like this" (02:52), both in the project chat. Fix is commit 9e87a26f5 on local branch test-local/morice-side-channel; review running.
- Review OK for staging. Joined: data/1-1-0 = ec9162d4a (backed up). Try 3 started 03:06. Reviewer's follow-up for a later ticket, already live: `_nearest_exit` ranks exits by distance, never by whether the removed channel flows there.
- After the build: compare braid_sweep.json with live. Expected changes (explained): Zymoetz and Thompson lines moved (T1805), Pend d'Oreille split gone (reservoir is a lake), Campbell line moved.
- Stocking on staging: feeds.sh and sync-inputs done from mac-feeds at 7898bced1; /run/stocking ok false (stocking.ts:95 wants incomplete 0, GoFishBC sends []). Told the coordinator.
- 04:10 try 3: atlas/reach/tiles OK from ec9162d4a; deliver stopped (T1858 lake parts read geometries.pkl). Fixed 779f1387d, reviewed OK, pushed. Try 4 running without --atlas (log $S/build4.log); tiles rebuild too.
- Step 6 DONE: all moves explained. Licence above head lakes 8,745 km (Chilko 3,594 not on the ticket's list). Marshes 49. Kootenay Canal lines posted to him; Rover/Bird unchanged. Staging stocking read OK (762 lakes).
- Next: step 5 rest (core size etc.), step 7, then 9-12.
- 12-28 morning: build 4 stopped only at deliver's own gates. HELD for Dawson (asked in the thread 05:1x): (a) four side channel names in `part.REVIEWED_INSIDE` + test_t1199; (b) cw-through size 132,740 B against 120,000 (`SIZE_GATES`). (c) test_water_facts_species allows 5 % undated, the build has 8.3 % (T1939).
- data/1-1-0 = a8c04103c: four release-step fixes, classified pins, border fix (T1869/T1858), 14 test expectations; all reviewed OK. Everything else measured on a scratch trial copy, never promoted.
- Next after his yes: apply (a)(b), review, `rtk proxy scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next` (no --atlas), goldens re-cut, trout-refresh, app suites, then steps 9-12. The trial's in-season resolve reds clear with the release's `follows` stage.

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
