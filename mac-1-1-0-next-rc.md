# mac-1-1-0-next-rc: handover for a fresh Mac chat that makes the next 1.1.0 release candidate (updated 2026-12-31, 14:12 MST)
Log of what came before: `mac-1-1-0-thread` on this branch. Rules: AGENTS.md, docs/runbooks/release.md, release-by-hand.md. DO NOT START until the coordinator says the set is complete.

## Where things stand
- rc.4 is out: data r-320ad7c78d1a (LATEST on staging), tag v1.1.0-rc.4 = 29d2436e6, 1.1.0 build 66 on Play internal and TestFlight internal. The owner is testing it.
- `release/1.1.0` = c92efbb60, pushed, clean, checked out in the main checkout. It is merged back into main (#1565, ef123cca0). Production untouched.
- Depth charts on staging: the set of PR 1574 (2,652 charts), uploaded 2026-12-31. rc.4 opens them (Android test phone). No release names them.

## What goes onto release/1.1.0 (after the coordinator's word)
- On main already: #1566 (3d75ba542), #1568 (223f4474c), #1569 (3c58f68a6), #1567 (e704c4b01), #1573 hidden conditions file (24e7bc6cb), #1571 Back (5fc6b03cb), #1572 speed (179d3be11), #1574 depth charts, button, outline (3ac390fc7), #1576 Back past a list of parts nobody opened (ce382b453).
- Waiting: #1575 early start for taps and search, #1570 `make rc` side by side (its Mac steps 1-3 passed on 8f42f1383; step 4 is the rc itself). The rc waits for both AND the coordinator's word.
- At 14:14 main held only those nine plus ticket doc #1564 beyond the release branch, so rc.4's way works: merge main into release/1.1.0. LOOK AGAIN FIRST:
  `git log --first-parent --oneline origin/release/1.1.0..origin/main`. If anything else is there, pick instead of merging.
- Stay OUT of 1.1.0: 1488, 1490, 1496, 1497, 1561.
- The coordinator says no data build is needed. Check: does the release tool want deliver again (charts.json is in its key, #1567 and #1574), and does it or a test want the NOTICE or sources made again (#1569)? If so, tell the coordinator before building anything.
- #1570 step 4: neither build may upload before `app/dist/rc/<rc>/gate.txt` says PASS; write the times in T1493.

## PRODUCTION, before 1.1.0 goes live
- Production needs the new chart files first: `deploy/prod/charts.sh` (with CONFIRM_PROD). ONLY THE OWNER runs it. It reads `~/data-offgit/bc-depth-charts` on this Mac.

## Phone checks to send to the coordinator (tickets/T1600-files/cloud-mac-checks.md on main; go by the text, the numbers moved)
- Teal rivers (T2164), obstacle marks (T2122, line 73) and river place names (T1796, line 75): NOT done yet.
- Depth charts and stocking scale (T1910, line 74): DONE on #1567's 664c8d572, Android emulator + iPhone 17 simulator, all six points. No real phone. Babine's shore was judged by eye only: measured, it is about 200 m off (95 % within 590 m).
- STILL TO DO for the next rc: pinch a depth chart's page on an iPhone (8 times is the limit), and time how fast a chart comes up on the map.
- #1574's charts (Babine on the shore, Nilkitkwa) are made and on STAGING since 12-31; line 77 a, b, c passed on both test devices. Not checked: wide window with narrow column, wetland outline.
- Back (#1571) passed on both test devices. #1576, line 76, Android (button and edge gesture) and iPhone (edge swipe), at the rc build:
  1. Search, open the Fraser River; its Map shows the list of parts open. One Back goes to the browse map. 2. The same, but pick a part first: one Back goes to the browse map.
  3. Close the list and open it again: Back closes it, the next Back leaves. 4. On the Fraser's Rules press "Other parts have different rules": Back closes the list, the next Back is the Rules.
- Conditions > Flow looks the same as rc 4, today and two days ahead, on a gauged river and on a creek without one; nothing from the hidden file shows (#1573).

## Only on this Mac
- `~/data-offgit/bc-depth-charts`: the new chart set. The owner's production command (`CONFIRM_PROD=... deploy/prod/charts.sh`) reads this folder and passes its check only on code with #1574.
- `~/data-offgit/bc-depth-charts-rc4`: the set before it. Keep until the next rc is out, then ask to delete.
- `~/dev/personal/mac-data`: side copy, detached at e7564c8cd (#1575's head), with .venv, node_modules and the 2,685 source PDFs. Used for trials and builds beside the main checkout.
- `~/dev/personal/mac-speed`: side copy of this chat, detached at a4e447e89 (#1575's older head). Can go once #1575 is merged.
- `~/data-offgit/bc-depth-charts-1567`: this chat's copy of the chart set before #1574. Ask before deleting, after the rc.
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

- Do not run `adb root` while a testbed session is starting: its installed-app check then fails and the session refuses.
- Slow phone: `TESTBED_EMU_ARGS="-cores 2" TESTBED_EMU_ECORES=1` before session.sh. The emulator kernel has no CPU quota.

## Open for the owner (not to be fixed without his yes)
- The list in `mac-1-1-0-thread` (review tool old lines, visit table foot, request-walk pin, reserve p.10, Shaw/Morgan, border label, What's new for 1.1.0).
- After New Year: check 69 on staging. Not tested in rc.4: saved photos on an iPhone with no internet, TalkBack, VoiceOver.
