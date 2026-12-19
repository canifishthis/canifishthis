# mac-ready: the Mac's whole to-do list for 1.1.0, in order (cloud, updated 2026-12-19 04:15Z; the app is live on Play)
The Mac arms PRs, runs long jobs and does device work. Reviewed where W69 applies. Next release is 1.1.0 (Dawson:
"No we can make next release 1.1.0"). Never the parser (A1); production and CONFIRM_PROD are Dawson's (A7).
Arm one PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
scripts/before_pr.sh --enqueue)`, then confirm: `gh api graphql -f query='{repository(owner:"canifishthis",
name:"canifishthis"){pullRequest(number:N){state isInMergeQueue mergeStateStatus}}}'`. MERGED or queued; else fix.

## a. PRs (state at 2026-12-19 04:15Z)
MERGED: #1083, #1084, #1085, #1086, #1093, #1094, #1098, #1100. Closed, replaced: #1096 -> #1103, #1097 -> #1104, #1075.
Armed, check MERGED or queued: #1088, #1090, #1092, #1101.
Arm now, in this order, each once `ci ok` is green: #1082 T1632, #1091 T1631, #1089 T1614 docs, #1104 T1611 closure
names, #1103 T1206 gauge spans (Dawson's pick A "72 h | 1 week | Year"), #1102 docs(T1415) close.
#1095 T1169: arm only AFTER #1088 has MERGED (its branch carries #1088; two queued PRs with the same commits drop each
other with "invalid merge commit", as #1096 and #1097 did).
Wait: #1099 T1633 Play badge (Dawson picked placement A): arm once its thread has pushed the iPhone badge behind a switch
and CI is green. #1087 (step c).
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
DONE: #1092 T1594 Android run passed (931465876; iOS not done, armed); #1093 T1415 passed and MERGED (close: #1102).
#1090 T1629 ARMED (04:00Z) with the cloud test fix 4add10a3d. Harrison Lake by hand in the release pass.
1. B7: T733 `tab-times`, 3 quiet first-open runs (load under 8) on 5584 WITHOUT TESTBED_MAPBOX_AVD; T1506 the no-shift
   capture. No code owed.
2. Phone shots, light + dark + colour-blind + 1.3x text, on the rc build: #1103 gauge 72 h / 1 week / Year (Chilliwack);
   #1104 the closure line (Squamish River reserve part; Cheewhat River, Pacific Rim); #1098 "Who says so" sheets (Vedder
   River Gear); #1099 the Play badge at 320 and 360 wide (Spots, More, gauge pages); T1469 and T1510 (T1600 lines).
3. T1594 on iOS (n1_iphone_mapbox): save, airplane mode, cold start (T1594 step 5).

## e. Release candidate. After a-d and the staging release: `make rc DRY=1`, then `make rc`. Then the phone pass (T1600 and
tickets/T1600-files/cloud-mac-checks.md). Production is Dawson's (A7).
## Waits on Dawson
- #1104: the park reserves row also changes the ordinary closure line to "No fishing in <reserve>." (Pacific Rim,
  Gwaii Haanas, Gulf Islands): his look on the shots.
- T1014 the Play update file copy. (T1631: Dawson pasted the description and resubmitted, 2026-12-18: "i did that".)
- `make test-all` go-ahead; the production feeds worker deploy.
