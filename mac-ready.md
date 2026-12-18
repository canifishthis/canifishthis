# mac-ready: the Mac's whole to-do list for 1.1.0, in order (cloud, 2026-12-18)
Dawson, verbatim: "give me prompt for cloud to get everything ready for mac later". The Mac arms PRs, runs long jobs
and does device work. Every PR below is CI green and mergeable, UNARMED, reviewed where W69 applies. Next release is
1.1.0 (Dawson: "No we can make next release 1.1.0"). Never the parser (A1); production and CONFIRM_PROD are Dawson's (A7).
Arm one PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
scripts/before_pr.sh --enqueue)`, then confirm: `gh api graphql -f query='{repository(owner:"canifishthis",
name:"canifishthis"){pullRequest(number:N){state isInMergeQueue mergeStateStatus}}}'`. MERGED or queued; else fix.

## a. Arm now, in this order (the queue takes them one by one)
1. #1084 T560 safe-write helper (pipeline).        2. #1086 T1455 data paths at call time (pipeline).
3. #1083 T558 report outbox.   4. #1082 T1632 search order.   5. #1091 T1631 Play description (review fixes in).
6. #1089 T1614 cloud rules (docs).   7. #1085 ticket sweep (carries #1086).   8. #1088 Release/Affects ticket check
   (carries #1085). 6-8 are a chain, simulated on main with all the others: no conflict, check-tickets passes each step.
Waits, not now: #1087 (step c), #1090, #1092, #1093 (step d). Closed: #1075 (superseded by #1085). #1090, #1092 and
#1093 also merge cleanly on top of all of a, with check-tickets passing.

## b. Full tier (about 2 h; ask Dawson first)
`make test-all` (through heavy.sh). A failure: a ticket, then the fix PR first.

## c. #1087 and data build phase 2 (after #1084 and #1086 merge)
#1087 T1164 changes what anglers read (POLICY_VERSION 59), so its binding diff is read BEFORE it is armed:
in a checkout of main with #1087 merged locally (not pushed):
    scripts/fast-fail.sh
    scripts/heavy.sh release 50 -- .venv/bin/python -m pipeline build --hold-latest
    .venv/bin/python -m pipeline release --staging --dry-run --rehearse-follows
Expected binding diff: ONLY MacMillan Creek's channel into Diana Lake (360244113:889) loses the Skeena River's row
(Dawson 2026-11-27: "so we jsut decided that macmillan doesnt get skeena riles so this is mute"). If Forsyth, Koksilah,
Halfway or Stirling (T1146, RULINGS T21) flip, or anything else moves: do not arm, ask Dawson. Clean: arm #1087.
Without #1087 the diff is expected empty. Then, after #1087 merges, on release/1.1.0 (`.venv/bin/python -m pipeline
release --cut 1.1.0`; write the changelog bullets): the same three commands, then
    .venv/bin/python -m pipeline release --staging        (tags v1.1.0-rc.N, which deploys the staging web app)
#1087 also needs the feeds worker (crash/3) deployed to staging AND production before any app build that sends it
reaches anyone: production is Dawson's.

## d. Device runs (each ticket's "Device steps" section holds the exact commands)
Emulators: 5580 n1_pixel_mapbox, or 5584 n1_pixel_b with HEAVY_LOCK=/Users/dawson.horvath/.claude/heavy-job-4.lock
TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 TESTBED_MAPBOX_AVD=n1_pixel_b.
1. #1092 T1594 offline satellite: `storage` scenario online then offline (T1594 ticket). Pass: outside the areas
   online at most 5 % at z11 and z14, offline at least 15 % (expect about 42.8 %). Pass: arm. Fail: do not arm; the
   choice (a source swap while offline, two load paths) is Dawson's. iOS after.
2. #1090 T1629/T1630 Facts flicker: `facts-switch` scenario on the PR head with FACTS_LABEL=pr1090, once on main with
   FACTS_LABEL=main (T1629 "The Mac's device check"). Pass: no frame shows the browse map at the old camera or old look;
   no `window gave up` line. Pass: arm. Then Harrison Lake by hand on a phone in the release pass.
3. #1093 T1415 satellite probe (a new native module): T1415 "Device steps" step 1, `satellite` scenario with `--build`
   on 5580 (the build proves the module links). Pass (imagery drawn online, no "Not available", no "probe: refused" in
   logcat): arm #1093, close T1415 with a docs(T1415) PR.
4. B7, no code owed: T733 `tab-times`, 3 quiet first-open runs (load under 8) on n1_pixel_b 5584 WITHOUT
   TESTBED_MAPBOX_AVD; T1506 the no-shift capture. Exact commands in each ticket's "Device steps"; write the figures there.
5. T1469 and T1510 phone shots (T1600 lines), on the rc build.

## e. Release candidate
After a-d merge and the staging release in c: `make rc DRY=1`, then `make rc` (Play internal + TestFlight internal).
Then the phone pass (T1600, plus tickets/T1600-files/cloud-mac-checks.md). Production is Dawson's (A7).

## Waits on Dawson
- T1631: paste app/store-listing/full-description.txt into Play Console and send 1.0.0 for review again.
- T1014: the Play update file copy. #1087: the production feeds worker deploy. `make test-all`: his go-ahead.
- T1629 look is A as on Conditions (the ticket's default); a new pick only if he asks.
