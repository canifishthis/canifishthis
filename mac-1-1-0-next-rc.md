# mac-1-1-0-next-rc: handover for a fresh Mac chat that makes the next 1.1.0 release candidate (written 2026-12-31, 12:05 MST)
Log of what came before: `mac-1-1-0-thread` on this branch. Rules: AGENTS.md, docs/runbooks/release.md, release-by-hand.md. DO NOT START until the coordinator says the set is complete.

## Where things stand
- rc.4 is out: data r-320ad7c78d1a (LATEST on staging), tag v1.1.0-rc.4 = 29d2436e6, 1.1.0 build 66 on Play internal and TestFlight internal. The owner is testing it.
- `release/1.1.0` = c92efbb60, pushed, clean, checked out in the main checkout. It is merged back into main (#1565, ef123cca0). Production untouched.
- Depth charts on staging: the NEW set of PR 1567 since 2026-12-31 11:31 (2,652 charts, 12,938 files compared, 0 differences). rc.4 opens them (Android test phone). No release names them.

## What goes onto release/1.1.0 (after the coordinator's word)
- On main already: #1566 teal "little change" rivers (3d75ba542), #1568 obstacle marks (223f4474c), #1569 river place names (3c58f68a6).
- Not merged yet at this writing: #1567 depth charts (head 7a514f9e4: GitHub green, reviewed, 1,001 lake and curated tests with data pass on the Mac; NOT queued: waits for the owner's own yes), #1570 `make rc` side by side, and one more app change, the hidden river conditions file (the coordinator will send its PR number).
- At 12:05 main held only those three plus ticket doc #1564 beyond the release branch, so rc.4's way works: merge main into release/1.1.0. LOOK AGAIN FIRST:
  `git log --first-parent --oneline origin/release/1.1.0..origin/main`. If anything else is there, pick instead of merging.
- Stay OUT of 1.1.0: 1488, 1490, 1496, 1497, 1561.
- The coordinator says no data build is needed. Two things to check. (1) #1567 changes data/curated/bathymetry/charts.json, which is part of the deliver step's key (pipeline/build.py, `"charts"`),
  so the release tool will want to run deliver again, though only the charts' survey years are read there and none changed: expect the same answers, maybe a new release id. (2) #1569 also changes pipeline/common/sources.py (a new credit, BC Fishing Journal) and the notice maker, so see if the release
  tool or a test wants the published NOTICE or sources made again. If so, tell the coordinator before building anything.

## #1570 first
- Its short Mac test (steps at the end of the PR) comes before the next rc, and only once the coordinator says its second review is done. It must be ON release/1.1.0 to be used.

## Phone checks to send to the coordinator (tickets/T1600-files/cloud-mac-checks.md on main; go by the text, the numbers moved)
- Teal rivers (T2164), obstacle marks (T2122, line 73) and river place names (T1796, line 75): NOT done yet.
- Depth charts and stocking scale (T1910, line 74): DONE on #1567's 664c8d572, Android emulator + iPhone 17 simulator, all six points. No real phone. Babine's shore was judged by eye only: measured, it is about 200 m off (95 % within 590 m).
- STILL TO DO for the next rc: pinch a depth chart's page on an iPhone (8 times is the limit), and time how fast a chart comes up on the map.
- COMING: Babine's chart bent to the real shore, and Nilkitkwa Lake showing the entire 1964 sheet at Babine's place (its own PR). Remake those charts and run deploy/staging/charts.sh:
  that part then works in rc.4 too. The new place of the chart button needs the next app build.

## Only on this Mac
- `~/data-offgit/bc-depth-charts`: the new chart set. The owner's production command (`CONFIRM_PROD=... deploy/prod/charts.sh`) reads this folder and passes its check only on code with #1567.
- `~/data-offgit/bc-depth-charts-rc4`: the set before it. Keep until the next rc is out, then ask to delete.
- `~/dev/personal/mac-data`: side copy, detached at 664c8d572, with .venv, node_modules and the 2,685 source PDFs. Used for trials and builds beside the main checkout.
- `~/dev/personal/feeds-storm`: for the owner's own production feeds command. Do not run it. Never print the feeds run tokens.
- `~/.claude/projects/-Users-dawson-horvath-dev-personal-canifishthis/`: rc4-pins.patch (already in ee920e6c9) and rc4-oldsnap (snapshots before rc.4).

## How rc.4 was made (main checkout, on mains power)
1. `.venv/bin/python -m pipeline release --staging` ; read every stop; again with the accepts it asks for; at the end `--staging --push` (data, tag and site go out together).
2. `deploy/staging/feeds.sh` ; `TESTBED_AVD=n1_pixel scripts/release-gate.sh` ; `make rc FROM=claim` ; after a stop `make rc FROM=ios BUILD_NUMBER=<n>`. With #1570 on the branch, read its new steps first.
3. Merge release/1.1.0 back into main by a PR. Then the restart note.

## What cost time on rc.4
- A leftover TESTBED_SERIAL / MAESTRO_BIN / HEAVY_LOCK in the shell sent the Android gate to the wrong emulator (79 minutes). Unset them first.
- The gate needs TESTBED_AVD=n1_pixel. The kept phones n1_pixel_mapbox, n1_pixel_b and n1_iphone_mapbox are only installed over; the last two belong to another chat.
- Network blips: the upload's last tidy step ("fetch failed") and one 60 s time limit in an iPhone build test. The same command again finished both. Do not start over.
- The release refuses to run on battery. The Mac's own waits come back early: read the clock, and delete an old `.rc` file before you wait for a new one.
- `chart_files --fresh` leaves files of charts that are no longer in the list; the check then stops the upload. Move them aside (17 this time).
- /changes has only 450 bytes of room against the public release: tight for production.
- Test phone: made-up GPS places must move by 2 m or more, or the app never gets them. The map wants zoom-flick.mjs's two-finger tool, not gestures.mjs's.

## Open for the owner (not to be fixed without his yes)
- The list in `mac-1-1-0-thread` (review tool old lines, visit table foot, request-walk pin, reserve p.10, Shaw/Morgan, border label, What's new for 1.1.0).
- After New Year: check 69 on staging. Not tested in rc.4: saved photos on an iPhone with no internet, TalkBack, VoiceOver.
