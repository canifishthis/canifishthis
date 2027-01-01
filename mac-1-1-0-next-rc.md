# mac-1-1-0-next-rc: handover for a fresh Mac chat that makes the next 1.1.0 release candidate (updated 2026-12-31, 22:05 MST, after rc 5)
Log of what came before: `mac-1-1-0-thread` on this branch. Rules: AGENTS.md, docs/runbooks/release.md, release-by-hand.md.

## Where things stand
- RC 5 IS OUT: tag v1.1.0-rc.5 = eee005458, data r-320ad7c78d1a (same as rc 4), 1.1.0 build 67 on Play internal and TestFlight internal, staging site green. Production untouched.
- `release/1.1.0` = 8781dd862 (rc 5 plus build 67's version number), pushed. NOT yet merged back into main (a PR; ask the coordinator).
- Depth charts on staging: the set of PR 1574 (2,652 charts).
- Times (MST 12-31, for T1493): feeds worker 18:05-18:07; release --staging --push 18:07-18:49 (follows 1,897 s of it); tag 18:55 after a network drop; make rc FROM=claim 18:58; gate PASS 19:55; both uploads 19:56; speed step 20:44-21:23, third try; staging deploy on GitHub 82 min, one rerun, green 20:46.

## What goes onto release/1.1.0
- In: #1566 to #1574, #1576, #1579 (the map guard's test date).
- Stay OUT: 1488, 1490, 1496, 1497, 1561, 1575, 1577, 1578. #1575 at 29452f154 gets one more slowed test (J, then I, `search-speed/mac-steps-early-start.md` in the project files): if it passes, one more rc.

## Slow-phone test (search and taps), numbers to beat
- `TESTBED_EMU_ARGS="-cores 2" TESTBED_EMU_ECORES=1` before session.sh with the kept emulator. Scripts and build 66's test APK: `~/dev/personal/rc5-tools/` (their paths point at the old chat's scratchpad: fix OUT first).
- Build 66: river tap 9 s after launch 2.0-4.3 s, median 3.0; `babine lake` typed at once 13.6-17.1 s; after 15 s 4.5-5.6 s; `lake` 1.2-1.6 s; salmon coloured 10.9-11.7 s after launch.

## PRODUCTION, before 1.1.0 goes live
- Production needs the new chart files first: `deploy/prod/charts.sh` (with CONFIRM_PROD). ONLY THE OWNER runs it. It reads `~/data-offgit/bc-depth-charts` on this Mac.

## Phone checks to send to the coordinator
- rc 5's are DONE and sent 12-31 22:03 (lines 73-77 and Flow against rc 4). Not done: a real phone; iPhone pinch on a chart's page; Babine's shore up close.
- FOUND: river place marks (T1796) hide the gauge mark beside them on the Conditions map (Chilliwack near Slesse, z11). Fix needs the owner's yes.
- FOUND: the test bed's `hasId` (`app/tools/testbed/lib/waits.mjs`) reads an old /sdcard/tb-id.xml when a dump fails. Fix needs the owner's yes.

## Only on this Mac
- `~/data-offgit/bc-depth-charts`: the new chart set. The owner's production command (`CONFIRM_PROD=... deploy/prod/charts.sh`) reads this folder and passes its check only on code with #1574.
- `~/data-offgit/bc-depth-charts-rc4`: an older set. Ask before deleting, after the rc.
- `~/dev/personal/mac-data`: side copy, detached at 29452f154, with .venv, node_modules and the 2,685 source PDFs. Used for trials and builds beside the main checkout.
- `~/dev/personal/mac-speed`: side copy of this chat, detached at eee005458. Can go.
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
