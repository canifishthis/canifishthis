# mac-1-1-0-next-rc: handover for a fresh Mac chat that makes the next 1.1.0 release candidate (updated 2026-12-31, 15:40 MST)
Log of what came before: `mac-1-1-0-thread` on this branch. Rules: AGENTS.md, docs/runbooks/release.md, release-by-hand.md. DO NOT START until the coordinator says the set is complete.

## Where things stand
- rc.4 is out: data r-320ad7c78d1a (LATEST on staging), tag v1.1.0-rc.4 = 29d2436e6, 1.1.0 build 66 on Play internal and TestFlight internal. Production untouched.
- `release/1.1.0` = a8ce789ff: main (ffc69e51f) merged in, no conflicts, PUSHED with the owner's yes (2026-12-31 14:53 MST). Same files as main, where CI is green.
- ATLAS REBUILD running in the main checkout since 15:31: `python -m pipeline build --atlas --promote --hold-latest` (sources.py's new credit from #1569 made the atlas stale; the coordinator chose the rebuild, never `--ship-stale-atlas`).
  Local only, no upload. Then compare the new release with r-320ad7c78d1a: only the credit and the chart stage should differ. If an angler answer changed or a fixture must be re-cut: STOP and tell the coordinator.
- Depth charts on staging: the set of PR 1574 (2,652 charts), uploaded 2026-12-31. rc.4 opens them.

## What goes onto release/1.1.0
- In already: #1566, #1567, #1568, #1569, #1570, #1571, #1572, #1573, #1574, #1576.
- Open: #1575, the smaller version the owner picked: 4cd3f075e. Tests H (slowed emulator) and I (normal speed, A, B, C1-C4, F, Salmon picture, iPhone); if H or a gesture fails it stays out of 1.1.0. If it passes, its thread merges it and the coordinator sends the commit; ask for the owner's words for the second push.
- THE RC (`make rc`) WAITS for that and for the coordinator's word. No rc, tag or upload before it. In it (#1570 step 4): neither build may upload before `app/dist/rc/<rc>/gate.txt` says PASS; write the times in T1493.
- Stay OUT of 1.1.0: 1488, 1490, 1496, 1497, 1561.
- `make rc DRY=1` on a8ce789ff was seen only as far as the preflight: it would stop on the atlas (being rebuilt) and on the unpushed branch (pushed since). Its later steps are not rehearsed on this merge.

## Slow-phone test (search and taps), numbers to beat
- `TESTBED_EMU_ARGS="-cores 2" TESTBED_EMU_ECORES=1` before session.sh with the kept emulator. Scripts and build 66's test APK: `~/dev/personal/rc5-tools/` (their paths point at the old chat's scratchpad: fix OUT first).
- Build 66: river tap 9 s after launch 2.0-4.3 s, median 3.0; `babine lake` typed at once 13.6-17.1 s; after 15 s 4.5-5.6 s; `lake` 1.2-1.6 s; salmon coloured 10.9-11.7 s after launch.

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
- `~/data-offgit/bc-depth-charts-rc4`: an older set. Ask before deleting, after the rc.
- `~/dev/personal/mac-data`: side copy, detached at e7564c8cd (#1575's head), with .venv, node_modules and the 2,685 source PDFs. Used for trials and builds beside the main checkout.
- `~/dev/personal/mac-speed`: side copy of this chat, detached at a4e447e89 (#1575's older head). Can go once #1575 is merged.
- `~/data-offgit/bc-depth-charts-1567`: this chat's copy of the chart set before #1574. Ask before deleting, after the rc.
- `~/dev/personal/feeds-storm`: for the owner's own production feeds command. Do not run it. Never print the feeds run tokens.

## How rc.4 was made (main checkout, on mains power)
1. `.venv/bin/python -m pipeline release --staging` ; read every stop; again with the accepts it asks for; at the end `--staging --push` (data, tag and site go out together).
2. `deploy/staging/feeds.sh` ; `TESTBED_AVD=n1_pixel scripts/release-gate.sh` ; `make rc FROM=claim` ; after a stop `make rc FROM=ios BUILD_NUMBER=<n>`. With #1570 on the branch, read its new steps first.
3. Merge release/1.1.0 back into main by a PR. Then the restart note.

## What cost time on rc.4
- A leftover TESTBED_SERIAL / MAESTRO_BIN / HEAVY_LOCK in the shell sent the Android gate to the wrong emulator (79 minutes). Unset them first.
- The gate needs TESTBED_AVD=n1_pixel. The kept phones n1_pixel_mapbox, n1_pixel_b and n1_iphone_mapbox are only installed over; the last two belong to another chat.
- Network blips: the upload's last tidy step ("fetch failed") and one 60 s time limit in an iPhone build test. The same command again finished both. Do not start over.
- Test phone: made-up GPS places must move by 2 m or more, or the app never gets them. The map wants zoom-flick.mjs's two-finger tool, not gestures.mjs's.

- Do not run `adb root` while a testbed session is starting: its installed-app check then fails and the session refuses.

## Open for the owner (not to be fixed without his yes)
- The list in `mac-1-1-0-thread` (review tool old lines, visit table foot, request-walk pin, reserve p.10, Shaw/Morgan, border label, What's new for 1.1.0).
- /changes has only 450 bytes of room against the public release: tight for production.
- After New Year: check 69 on staging. Not tested in rc.4: saved photos on an iPhone with no internet, TalkBack, VoiceOver.
