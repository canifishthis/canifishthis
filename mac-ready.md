# mac-ready: every job that waits for the Mac, in order (cloud, updated 2026-12-23 02:45Z; replaces the 12-19 list)
Dawson, 2026-12-22: "We need to make sure all the Mac items get compiled for the Mac to do later."
Never the parser (A1). Production, CONFIRM_PROD and store steps are Dawson's (A7). Heavy jobs only by scripts/heavy.sh, and
none while a release holds the checkout (rule 18). "The next release" on these pages now means the bigger 1.1.0. Before each step look at the PR again: it may have moved.
Arm a PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
pnpm -C app install && scripts/before_pr.sh --enqueue)`. "Lines" = tickets/T1600-files/cloud-mac-checks.md, on main or the PR's branch.
## A. The bigger 1.1.0 (Dawson picked "All fixes, stocking next"; plan: tickets/T1606-files/plan-1-1-0.md, #1215; its dates are a working plan, not deadlines: Dawson, "dont worry about dates it will work out". Fixed: only Dec 31 and Jan 1 in part F)
1. The small 1.1.0 is STOPPED: no `release --final 1.1.0`, no new rc from release/1.1.0 as it is, nothing pushed onto that branch, build 63 to
   no store. Do not delete or move release/1.1.0, v1.1.0-rc.1 or its data tag. Ask Dawson before you start the part after the cutoff.
2. Before the cutoff (planned about Sat Dec 26): B1 to B3. Then the data build (C, about Sun Dec 27).
3. After it and the data PRs: merge main into release/1.1.0 as in part 2 of the plan, new What's new bullets, then rc.2.
4. Only if v1.0.0's website is rebuilt on January 1: check the finished build for pages without rules. This must print nothing:
   `find app/dist/seo-prod/water -name index.html.gz -exec sh -c 'gunzip -c "$1" | grep -c "data-testid=\"regs-scroll\"" >/dev/null || echo "$1"' _ {} \;`
5. On rc.2, still owed: T733 two quiet runs; T1506 result into its ticket; T1594 on iOS; the old-app gate; phone shots (T1206, T1611,
   T1559, T1633, T1469, T1510). Close T1641 and T1642.
6. The zstd data goes to production only once 1.1.0 is live in BOTH stores (Dawson). A BSD notice page for zstd is still owed.

## B. Short Mac tests, then arm (the commands are in each PR's "Test on the Mac")
Before the cutoff:
1. #1132 salmon notices (T1645), FIRST, other work waits on it: from its branch `deploy/staging/feeds.sh`, then
   `deploy/staging/sync-inputs.sh`, one DFO run; Kuthai and Atlin Lakes show the banner. This also puts #1131 and #1134 on staging.
2. #1167 a damaged data file on the phone (T1658): three starts on an emulator, on its newest commit, steps in the PR. It changes how every phone starts.
3. #1168 in-season notices (T1690): `test_inseason_publish.py --with-data` on its branch, because data/curated/ changes.
Not needed for 1.1.0, only if there is time:
4. #1136 Reports tab (T558): the review tool with the real token files, then its two data tests.
5. #1140 compressed sources (T1089): one dry run, one real pin and fetch; commit pins.json on the branch; sizes into T1089.
   After merge: pin the big files again (docs/runbooks/refresh-sources.md). Deleting old copies needs Dawson's yes, file by file.
6. #1139 gauge and tidal paths (T1455): data tests, a side atlas and reach run; the binding diff must be empty. Do it BEFORE C,
   while the live run still matches main.
7. #1205 the website build reuses a finished build (T1643): `deploy/staging/site-all.sh --dry-run`, then `node app/tools/smoke-staging.mjs --chrome`.

## C. The one data build (for 1.1.0)
All of it is on its own page: `git show origin/notes:mac-data-build.md`. Nothing there can be done before the cutoff.
## D. Release pass on a phone (blocks no merge): its own page: `git show origin/notes:mac-phone-pass.md`.

## E. No hurry
1. Section 1 of the Lines: no result was found for #1084 (time one gauge feed write) and #1086 (the review app on a copied root).
2. T1637 test bed: small map and corridor scenarios fail on both phones. T1380: glossary row boxes, a data step.
3. T1645 step 3 comes as a PR later, with its own Mac test.
4. Delete bench/t1643-profile and bench/t1643-threads once #1205 is merged. Look at the commits first. #916 (docs, T1573 done) is open. The dependency PRs are read once per release (AGENTS W70).
5. After #1195 merges: its six review tool data tests, then one mark saved in the review tool on a copied root, never the live marks.jsonl (A8). After #1196 merges: the next production website build runs with `--production`; if it stops, run the command it prints, build again.
   After #1203 merges, on that build: a creek DFO closes to all fishing until August 31 no longer says "Open Jul 1–Nov 30" in its search text.
6. New code in our own tools: T1713 and T1716 run in 1.1.0 for the first time if they are on main by then (T1716: a wider card check, about a
   minute longer). #1209 (T1714, T1715: release and deploy tools) merges only AFTER v1.1.0 is tagged. T1713: before the next salmon
   map refresh look in `cu_tiles/`, then empty it; the next FWA and parcel download fetches its zip files once more, as expected.

## F. Dates and Dawson's own steps
- **January 1, 2027** (part 4 of the plan): about 1,700 waters close that day. If a website with the date switches (T1705) is live by then, its
  pages change by themselves: only look at a few of those waters. If not, the production website is built again and deployed: from
  v1.1.0 if its website is live, else from v1.0.0 on the day itself (then A4). Claude builds and rehearses, Dawson deploys.
- No hurry, reads only: `rclone copyto r2:bc-fishing-regulations-staging/private/feeds/gauges/runs/2026-11.jsonl ~/Desktop/forecasts-2026-11.jsonl`,
  then drop the file in the thread "Review what forecast accuracy taught us". It lets the cloud score November's forecasts.
- After #1209 merges, Dawson's: `deploy/staging/r2-lifecycle.sh` adds a rule that deletes pictures in `pr-shots/` after 14 days.
- **Feeds worker, in production by December 31, 2026, with #1202 in it, also if 1.1.0 is late:** else the January 1 forecast score compares nothing
  and says all is well. Merged and not deployed: #1131, #1134, #1165, #1166, #1170. To come: #1132, #1168, #1183, #1202, #1214 (T1677). Once for all of them:
  `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh` (#1132 and #1168 need the sync).
  Check on staging: obs.json names about 40 gauges in `offRecord` (#1183); `POST /run/skill` names more than 0 scored cases (#1202): write
  that number into T178; after one DFO run the feed reports no change of text, no new issue and the same answers as the run before (#1214); read any salmon row it reports as unread. Then production,
  the same two in deploy/prod/: Dawson runs them on December 31, not before: from v1.1.0, or from a green main if there is no final tag (then
  `deploy/staging/feeds.sh` from that same commit first). Store phones are on 1.0.0: check that they still read its feeds.
