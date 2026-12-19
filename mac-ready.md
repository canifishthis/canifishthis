# mac-ready: the Mac's whole to-do list for 1.1.0, in order (cloud, updated 2026-12-19 02:12Z; the app is live on Play)
The Mac arms PRs, runs long jobs and does device work. #1082-#1099: reviewed where W69 applies; in the order below
all 18 merge with no conflict and check-tickets passes after each. Next release is 1.1.0 (Dawson: "No we can make next
release 1.1.0"). Never the parser (A1); production and CONFIRM_PROD are Dawson's (A7).
Arm one PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
scripts/before_pr.sh --enqueue)`, then confirm: `gh api graphql -f query='{repository(owner:"canifishthis",
name:"canifishthis"){pullRequest(number:N){state isInMergeQueue mergeStateStatus}}}'`. MERGED or queued; else fix.

## 0. Re-queue first (2026-12-19 01:58Z; dropped by the queue, not for their code). #1083 is MERGED.
In order, once `ci ok` is green: #1084, #1086, #1082, #1085 (queue ticket check timed out), #1088, #1095, #1097,
#1096 (threads merged main back in). At 01:58Z #1088, #1095, #1097 showed auto-merge armed again: confirm they are queued, re-arm the rest.
## a. Arm now, in this order
1. #1084 T560 safe-write (pipeline)  2. #1086 T1455 paths (pipeline)  3. (#1083 merged)  4. #1082 T1632 search
5. #1091 T1631 Play description  6. #1094 T1166 weekly synopsis check (worker + manual workflow)  7. #1089 T1614 docs
8. #1085 ticket sweep (carries #1086)  9. #1088 Release/Affects check (carries #1085)
10. #1095 T1169 web engine check  11. #1097 T1611 closure names  12. #1098 T1559 "Who says so" sheets
13. #1096 T1206 gauge 72 h / 1 week / Year (Dawson picked A "72 h | 1 week | Year"). 10, 11, 13 carry #1088: after it.
    #1096's red CodeQL is not required: alerts already on main in tools/curation-review, seen through #1086's carried diff.
Wait: #1099 T1633 Play badge (Dawson picked placement A): arm only once its thread has pushed the iPhone badge behind a
switch on the same branch and CI is green. #1087 (step c), #1090, #1092, #1093 (step d). Closed: #1075.
## b. Full tier: `make test-all` (about 2 h, heavy.sh; ask Dawson first). A failure: a ticket, then its fix PR.

## c. #1087 and data build phase 2 (after #1084 and #1086 merge)
#1087 T1164 changes what anglers read (POLICY_VERSION 59): read its binding diff BEFORE arming it. In a checkout of
main with #1087 merged locally (not pushed):
    scripts/fast-fail.sh
    scripts/heavy.sh release 50 -- .venv/bin/python -m pipeline build --hold-latest
    .venv/bin/python -m pipeline release --staging --dry-run --rehearse-follows
Expected: ONLY MacMillan Creek's channel into Diana Lake (360244113:889) loses the Skeena River's row (Dawson
2026-11-27: "so we jsut decided that macmillan doesnt get skeena riles so this is mute"). Forsyth, Koksilah, Halfway or
Stirling flip (T1146, RULINGS T21), or anything else moves: do not arm, ask Dawson. Clean: arm #1087.
Then on release/1.1.0 (`.venv/bin/python -m pipeline release --cut 1.1.0`; write the changelog bullets): the same three
commands, then `.venv/bin/python -m pipeline release --staging` (tags v1.1.0-rc.N: staging web app and staging feeds
worker deploy; that puts #1094's weekly check live on staging). The feeds worker must take crash/3 (#1087) in
production before an app build that sends it reaches anyone: Dawson's deploy.

## d. Device runs (each ticket's "Device steps" holds the exact commands and the pass line)
Emulators: 5580 n1_pixel_mapbox, or 5584 n1_pixel_b with HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock
TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 TESTBED_MAPBOX_AVD=n1_pixel_b. Write the figures into each ticket.
1. #1092 T1594 `storage`: online outside the areas at most 5 % at z11 and z14, offline at least 15 % (expect 42.8 %).
   Pass: arm. Fail: do not arm; the source-swap choice (two load paths) is Dawson's. iOS after.
2. #1090 T1629: Dawson picked "A: hold the card (Recommended)"; the Mac's 85459f01a builds it. Owed before run 4: a back
   press during the hold (useBack sets latest.current before go(BACK)) can background the app at HOME or pop one more
   level; fix: a back layer in Shell that takes the press while held. Then run 4 of `facts-switch` (FACTS_LABEL=pr1090,
   T1629). Pass: card holds until the map shows the restored camera and look; no "gave up" line. Arm after.
3. #1093 T1415 `satellite --build` on 5580 (proves the new native module links): imagery online, no "Not available",
   no "probe: refused" in logcat. Pass: arm; close T1415 with a docs(T1415) PR.
4. B7: T733 `tab-times`, 3 quiet first-open runs (load under 8) on 5584 WITHOUT TESTBED_MAPBOX_AVD; T1506 the no-shift
   capture. No code owed.
5. Phone shots, light + dark + colour-blind + 1.3x text, on the rc build: #1096 gauge 72 h / 1 week / Year (Chilliwack);
   #1097 the closure line (Squamish River reserve part; Cheewhat River, Pacific Rim); #1098 "Who says so" sheets (Vedder
   River Gear); #1099 the Play badge at 320 and 360 wide (Spots, More, gauge pages); T1469 and T1510 (T1600 lines).

## e. Release candidate. After a-d and the staging release: `make rc DRY=1`, then `make rc`. Then the phone pass (T1600 and
tickets/T1600-files/cloud-mac-checks.md). Production is Dawson's (A7).
## Waits on Dawson
- #1097: the park reserves row also changes the ordinary closure line to "No fishing in <reserve>." (Pacific Rim,
  Gwaii Haanas, Gulf Islands): his look on the shots.
- T1014 the Play update file copy. (T1631: Dawson pasted the description and resubmitted, 2026-12-18: "i did that".)
- `make test-all` go-ahead; the production feeds worker deploy; #1090 (T1629) after run 4.
