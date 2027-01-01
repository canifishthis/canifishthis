# mac-1-1-0-next-rc: handover for a fresh Mac chat that makes the next 1.1.0 release candidate (updated 2027-01-01, 05:05 MST, rc 6 waits)
Log of what came before: `mac-1-1-0-thread` on this branch. Rules: AGENTS.md, docs/runbooks/release.md, release-by-hand.md.

## RC 6, stopped 2027-01-01 03:44 MST, waits for the owner's yes
- `release/1.1.0` = 4df379d03 (rc 5 + PR 1582 place marks + PR 1575 faster taps), pushed, clean. No tag, nothing uploaded. Feeds worker for it deployed 02:56.
- STOP: `app/tools/seo/t670.web.release.test.ts` (Mahood Lake) fails from Jan 1 to June 30: the page rightly draws today. Patch `~/dev/personal/rc5-tools/rc6/mahood-test.patch`,
  reviewed (approve), on NO branch. Not before the owner's yes. The northrop test's 3 errors in the same run were a one-time temp-folder loss; its chunk passes again.
- AFTER THE YES: apply, run that test, commit, push; `python -m pipeline release --staging --push` (unset TESTBED_* MAESTRO_* HEAVY_LOCK GIT_SSH_COMMAND); `make rc FROM=claim` (build 68);
  push the version commit; then a short repeat of the phone checks on build 68. Without PRs 1581/1583 (test tools).
- SPEED STEP: between gate PASS and tab-times put a MARKED EMPTY `<hierarchy/>` file at /sdcard/tb-id.xml on n1_pixel. Do not just remove it: tab-times then stops. A watcher notes
  until when it is still ours; steps begun in that time do not count unless their picture shows the map with no sheet over it (common.mjs closeInbox).
- cond-open's first Chilliwack tap fails in rc 5 and here: the "outside British Columbia" notice lies over the tap point. The test, not the app.
- Done on 4df379d03 and sent: gate rehearsal PASS with the 2027 date, PR 1575 on the iPhone simulator, line 79 on both, PR 1584 line 80 (modal-back fails with old tools too: looks for "Back", the button says "More").
- RC 5 is out: v1.1.0-rc.5 = eee005458, data r-320ad7c78d1a, build 67. Production untouched. release/1.1.0 not yet merged back into main (a PR; ask the coordinator).
- T1493 still wants rc 5's times (MST 12-31): feeds 18:05-18:07; release 18:07-18:49 (follows 1,897 s); tag 18:55; claim 18:58; gate PASS 19:55; uploads 19:56; speed 20:44-21:23, third try; site 82 min, green 20:46.
- OUT of 1.1.0: 1488, 1490, 1496, 1497, 1561, 1577, 1578.

## Slow-phone test (search and taps), numbers to beat
- `TESTBED_EMU_ARGS="-cores 2" TESTBED_EMU_ECORES=1` before session.sh with the kept emulator. Scripts and build 66's test APK: `~/dev/personal/rc5-tools/` (their paths point at the old chat's scratchpad: fix OUT first).
- Build 66: river tap 9 s after launch 2.0-4.3 s, median 3.0; `babine lake` typed at once 13.6-17.1 s; after 15 s 4.5-5.6 s; `lake` 1.2-1.6 s; salmon coloured 10.9-11.7 s after launch.

## PRODUCTION, before 1.1.0 goes live
- Production needs the new chart files first: `deploy/prod/charts.sh` (with CONFIRM_PROD). ONLY THE OWNER runs it. It reads `~/data-offgit/bc-depth-charts` on this Mac.

## Found, each needs the owner's yes
- Place NAMES still hide a dam mark (Cowichan Lake weir, z13). `gestures` and `modal-back` test walks are out of date. A very short two-finger tap zooms out and opens a page (rc 5 too).
- Not done on any rc: a real phone. Real touches on the simulator, pinch too: `~/dev/personal/rc5-tools/rc6/xui` (xcodegen, steps.txt; fix the paths).

## Only on this Mac
- `~/data-offgit/bc-depth-charts`: the new chart set. The owner's production command (`CONFIRM_PROD=... deploy/prod/charts.sh`) reads this folder and passes its check only on code with #1574.
- `~/data-offgit/bc-depth-charts-rc4`: an older set. Ask before deleting, after the rc.
- `~/dev/personal/mac-data`: side copy, detached at 29452f154, with .venv, node_modules and the 2,685 source PDFs. Used for trials and builds beside the main checkout.
- `~/dev/personal/mac-speed` (at eee005458) and `mac-dump` (at 918517eee): this chat's side copies. Can go; unlink mac-dump's .venv first.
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
