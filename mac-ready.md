# mac-ready: every job that waits for the Mac, in order (cloud, updated 2026-12-23 05:10Z; replaces the 12-19 list)
Dawson, 2026-12-22: "We need to make sure all the Mac items get compiled for the Mac to do later."
Never the parser (A1). Production, CONFIRM_PROD and store steps are Dawson's (A7). Heavy jobs only by scripts/heavy.sh, and
none while a release holds the checkout (rule 18). "The next release" on these pages now means the bigger 1.1.0. Before each step look at the PR again: it may have moved.
Arm a PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
pnpm -C app install && scripts/before_pr.sh --enqueue)`. "Lines" = tickets/T1600-files/cloud-mac-checks.md, on main or the PR's branch.
## A. The bigger 1.1.0 (Dawson picked "All fixes, stocking next"; plan: tickets/T1606-files/plan-1-1-0.md, #1215; its dates are a working plan, not deadlines: Dawson, "dont worry about dates it will work out". Fixed: only Dec 31 and Jan 1 in part F)
1. The small 1.1.0 is STOPPED: no `release --final 1.1.0`, no new rc from release/1.1.0 as it is, nothing pushed onto that branch, build 63 to
   no store. Do not delete or move release/1.1.0, v1.1.0-rc.1 or its data tag. Ask Dawson before you start the part after the cutoff.
2. Before the cutoff (planned about Sat Dec 26): part B, all of it, then STOP and ask Dawson. The data build (C) has no fixed day.
3. Proposal, not Dawson's word yet: rc.2 goes to staging after the cutoff WITHOUT the data build (merge main into release/1.1.0 as in part 2 of the
   plan, new What's new bullets), and the data comes in rc.3. The website for January 1 does not wait for the data.
4. For job W, and if v1.0.0's website is rebuilt on January 1: check the finished build for pages without rules. This must print nothing:
   `find app/dist/seo-prod/water -name index.html.gz -exec sh -c 'gunzip -c "$1" | grep -c "data-testid=\"regs-scroll\"" >/dev/null || echo "$1"' _ {} \;`
5. On rc.2, still owed: T733 two quiet runs; T1506 result into its ticket; T1594 on iOS; the old-app gate; phone shots (T1206, T1611,
   T1559, T1633, T1469, T1510). Close T1641 and T1642.
6. The zstd data goes to production only once 1.1.0 is live in BOTH stores (Dawson). A BSD notice page for zstd is still owed.

## B. BEFORE THE DATA BUILD: do these in order, then stop. Every other part comes after it.
W. FIRST, STARTED IN A MORNING, nothing heavy beside it: the small website update Dawson said yes to on 12-22. Its own page has every step:
   `git show origin/notes:mac-website.md`. The Mac builds, checks and rehearses; only Dawson runs the production line. Not morning? Do 4 to 8, and W the next morning.
Done, by the Mac's report of 12-22 evening: B1 #1132, B2 #1167, B3 #1168, #1139, #1140, #1205, T1660's cause, #1195 and #1086 (review tool;
its test fix is #1228), #1084 (0.1 s, nothing to fix), the forecast file. Armed is not merged: if one of them leaves the queue, say so.
4. T1637 test bed: finish the Android run of the three fixed scenarios, then the iPhone run. The fix goes in by a PR.
5. Feeds worker on staging, once #1132 and #1168 are BOTH merged (#1202 and #1214 are): the steps and checks are in part F. It sends real messages.
6. #1132's map stripe, not looked at yet: on staging, Salmon view, Kuthai and Atlin Lakes, on the computer. (The phone look is in D.)
7. Pins, once #1140 is merged: store the big files again, "Store the files that are already pinned" in docs/runbooks/refresh-sources.md.
   In `git diff data/source/pins.json` only `url` and `stored` may move; a moved sha256 = stop. Sizes into T1089, pins.json by PR. Delete no old copy without Dawson's yes.
8. LAST, only once its `ci ok` is green: #1136 Reports tab (T558) again, the fix is pushed. Steps at the end of the PR; step 1 is the one that failed.
   No feeds deploy first: a Sync may take a minute or more (it waits up to 3). Then arm. After the next feeds deploy: Sync again, seconds. (8 is the only new job here since 12-22 6:24 PM.)

## C. The one data build (for 1.1.0)
What is in it: `git show origin/notes:mac-data-build.md`. The steps, in order: `git show origin/notes:mac-build-steps.md`. It starts only when that page says all three late pieces are ready.
## D. Release pass on a phone (blocks no merge, not before the build): its own page: `git show origin/notes:mac-phone-pass.md`.

## E. No hurry, after the data build
1. T1380: glossary row boxes, a data step. 2. T1645 step 3 comes as a PR later, with its own Mac test.
3. Delete bench/t1643-profile and bench/t1643-threads once #1205 is merged. Look at the commits first. #916 (docs, T1573 done) is open. The dependency PRs are read once per release (AGENTS W70).
4. After #1196 merges: the next production website build runs with `--production`; if it stops, run the command it prints, build again.
   After #1203 merges, on that build: a creek DFO closes to all fishing until August 31 no longer says "Open Jul 1–Nov 30" in its search text.
5. New code in our own tools: T1713 and T1716 run in 1.1.0 for the first time if they are on main by then (T1716: a wider card check, about a
   minute longer). #1209 (T1714, T1715: release and deploy tools) merges only AFTER v1.1.0 is tagged. T1713: before the next salmon
   map refresh look in `cu_tiles/`, then empty it; the next FWA and parcel download fetches its zip files once more, as expected.

## F. Dates and Dawson's own steps
- **January 1, 2027** (part 4 of the plan): about 1,700 waters close that day. If job W's website (date switches, T1739) or 1.1.0's is live by then, its
  pages change by themselves: only look at a few of those waters. If not, the production website is built again and deployed: from
  v1.1.0 if its website is live, else from v1.0.0 on the day itself (then A4). Claude builds and rehearses, Dawson deploys.
- Dawson: drop `forecasts-2026-11.jsonl` (on the Desktop) in the thread "Review what forecast accuracy taught us".
- After #1209 merges, Dawson's: `deploy/staging/r2-lifecycle.sh` adds a rule that deletes pictures in `pr-shots/` after 14 days.
- **Feeds worker, in production by December 31, 2026, with #1202 in it, also if 1.1.0 is late:** else the January 1 forecast score compares nothing
  and says all is well. Merged, not in production: #1131, #1134, #1165, #1166, #1170, #1183, #1202, #1214. In the merge queue: #1132, #1168. Once for all of them:
  `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh` (#1132 and #1168 need the sync).
  REAL MESSAGES: feeds.sh runs gauges, dfo and inseason for real. News in them is emailed to Dawson or queued for his daily email, and a changed feed
  wakes every iPhone on staging (#1132's test: 3 owner messages queued, 1 iPhone push). feeds.sh has no quiet way: run it once. A repeat by
  hand is quiet with `POST /run/dfo?dryNotify=1` (gauges, inseason too). `/run/skill` has no quiet way. Report what was sent.
  Check on staging: obs.json names about 40 gauges in `offRecord` (#1183); `POST /run/skill` names more than 0 scored cases (#1202): write
  that number into T178; after one DFO run the feed reports no change of text, no new issue and the same answers as the run before (#1214); read any salmon row it reports as unread. Then production,
  the same two in deploy/prod/: Dawson runs them on December 31, not before: from v1.1.0, or from a green main if there is no final tag (then
  `deploy/staging/feeds.sh` from that same commit first). Store phones are on 1.0.0: check that they still read its feeds.
