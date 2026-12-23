# mac-ready: every job that waits for the Mac, in order (cloud, updated 2026-12-23 01:25Z; replaces the 12-19 list)
Dawson, 2026-12-22: "We need to make sure all the Mac items get compiled for the Mac to do later."
Never the parser (A1). Production, CONFIRM_PROD and store steps are Dawson's (A7). Heavy jobs only by scripts/heavy.sh, and
none while a release holds the checkout (rule 18). "The next release" on these pages now means the bigger 1.1.0. Before each step look at the PR again: it may have moved.
Arm a PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
pnpm -C app install && scripts/before_pr.sh --enqueue)`. "Lines" = tickets/T1600-files/cloud-mac-checks.md, on main or the PR's branch.
## A. STOPPED 2026-12-23: do not finish the small 1.1.0
Dawson makes 1.1.0 a much bigger release: every finished fix, the December book and the one data build (C). rc.1 will not become the final.
1. Not any more: `release --final 1.1.0`, a new rc from release/1.1.0 as it is, picks, reverts or pushes onto that branch, build 63 to a store.
   Do not delete or move release/1.1.0, v1.1.0-rc.1 or its data tag.
2. The plan: tickets/T1606-files/plan-1-1-0.md, on main or on the branch claude/project-thread-w6ola3. Start its steps only on Dawson's word.
3. Device results still owed, on the new release's build: T733 two quiet runs; T1506 result into its ticket; T1594 on iOS; the old-app
   gate; phone shots (T1206, T1611, T1559, T1633, T1469, T1510). Also closing T1641 and T1642.
4. Still true: the zstd data goes to production only once 1.1.0 is live in BOTH stores (Dawson).

## B. Short Mac tests, then arm (the commands are in each PR's "Test on the Mac")
1. #1132 salmon notices (T1645), FIRST, other work waits on it: from its branch `deploy/staging/feeds.sh`, then
   `deploy/staging/sync-inputs.sh`, one DFO run; Kuthai and Atlin Lakes show the banner. This also puts #1131 and #1134 on staging.
2. #1136 Reports tab (T558): the review tool with the real token files, then its two data tests.
3. #1140 compressed sources (T1089): one dry run, one real pin and fetch; commit pins.json on the branch; sizes into T1089.
   After merge: pin the big files again (docs/runbooks/refresh-sources.md). Deleting old copies needs Dawson's yes, file by file.
4. #1139 gauge and tidal paths (T1455): data tests, a side atlas and reach run; the binding diff must be empty. Do it BEFORE C,
   while the live run still matches main.
5. #1168 in-season notices (T1690): `test_inseason_publish.py --with-data` on its branch, because data/curated/ changes.
6. #1167 a damaged data file on the phone (T1658): three starts on an emulator, on its newest commit, steps in the PR. It changes how every phone starts.
7. #1205 the website build reuses a finished build (T1643): `deploy/staging/site-all.sh --dry-run`, then `node app/tools/smoke-staging.mjs --chrome`.

## C. One data build for the next release
All of it is on its own page: `git show origin/notes:mac-data-build.md`. One small step there can be done today (T1660).

## D. Release pass on a phone (blocks no merge)
Its own page: `git show origin/notes:mac-phone-pass.md`.

## E. No hurry
1. Section 1 of the Lines: no result was found for #1084 (time one gauge feed write) and #1086 (the review app on a copied root).
2. T1637 test bed: small map and corridor scenarios fail on both phones. T1380: glossary row boxes, a data step.
3. T1645 step 3 comes as a PR later, with its own Mac test.
4. Delete bench/t1643-profile and bench/t1643-threads once #1205 is merged. Look at the commits first. #916 (docs, T1573 done) is open. The dependency PRs are read once per release (AGENTS W70).
5. After #1195 merges: its six review tool data tests, then one mark saved in the review tool on a copied root, never the live marks.jsonl (A8).
   After #1196 merges: the next production website build runs with `--production`; if it stops, run the command it prints, build again.
   After #1203 merges, on that build: a creek DFO closes to all fishing until August 31 no longer says "Open Jul 1–Nov 30" in its search text.
6. New code in our own tools, no PR yet for T1713 to T1716. The next release is its first real run (1.1.0 keeps its own copy): `release --staging`,
   `make rc`, the website deploy (T1714, T1715), and a wider card check, about a minute longer (T1716). T1713: before the next salmon map
   refresh look in `cu_tiles/`, then empty it; the next FWA and parcel download fetches its zip files once more, as expected.

## F. Dates and Dawson's own steps
- **January 1, 2027:** build and deploy the production website THAT day. About 1,700 waters close, and water pages first show the
  build day's answer. Claude builds and rehearses (release-by-hand.md Step 7 item 6); Dawson deploys.
- No hurry, reads only: `rclone copyto r2:bc-fishing-regulations-staging/private/feeds/gauges/runs/2026-11.jsonl ~/Desktop/forecasts-2026-11.jsonl`,
  then drop the file in the thread "Review what forecast accuracy taught us". It lets the cloud score November's forecasts.
- After T1715 merges, Dawson's: `deploy/staging/r2-lifecycle.sh` adds a rule that deletes pictures in `pr-shots/` after 14 days.
- Feeds worker: merged and not deployed: #1131, #1134, #1165, #1166, #1170. To come: #1132, #1168, #1183, #1202, #1214 (T1677). Once for all of them:
  `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh` (#1132 and #1168 need the sync).
  Check on staging: obs.json names about 40 gauges in `offRecord` (#1183); `POST /run/skill` names more than 0 scored cases (#1202): write
  that number into T178; after one DFO run the feed reports no change of text, no new issue
  and the same answers as the run before (#1214); read any salmon row it reports as unread. Then production, the same two in deploy/prod/: Dawson.
