# mac-ready: every job that waits for the Mac, in order (cloud, updated 2026-12-25 22:35Z; replaces the 12-19 list)
Dawson, 2026-12-22: "We need to make sure all the Mac items get compiled for the Mac to do later."
Never the parser (A1). Production, CONFIRM_PROD and store steps are Dawson's (A7). Heavy jobs only by scripts/heavy.sh, and
none while a release holds the checkout (rule 18). "The next release" on these pages now means the bigger 1.1.0. Before each step look at the PR again: it may have moved.
Arm a PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
pnpm -C app install && scripts/before_pr.sh --enqueue)`. "Lines" = tickets/T1600-files/cloud-mac-checks.md, on main or the PR's branch.
BEFORE THE NEXT PULL OR MERGE OF MAIN (T1831 takes three saved pages out of git, so the pull deletes them here): copy data/source/psf/run_timing/*.html to a folder
outside the repo, pull, copy them back. Git ignores them there: never add them with -f. Pulled already? Tell the cloud, nothing is lost. timing.json and fetched.json stay in git.
## A. The bigger 1.1.0 (Dawson, 12-24: "Both in 1.1.0", so depth charts, T1910 to T1912, and stocked lakes, T200, are in it; plan: tickets/T1606-files/plan-1-1-0.md, #1215; its dates are a working plan, not deadlines: Dawson, "dont worry about dates it will work out". Fixed: only Dec 31 and Jan 1 in part F)
1. The small 1.1.0 is STOPPED: no `release --final 1.1.0`, no new rc from release/1.1.0 as it is, nothing pushed onto that branch, build 63 to
   no store. Do not delete or move release/1.1.0, v1.1.0-rc.1 or its data tag. Ask Dawson before you start the part after the cutoff.
2. ORDER (no Saturday cutoff any more): job W; the rest of part B; the feeds worker on staging by December 30, in production December 31 (part F); the one data build (C) when its list is
   closed; main into release/1.1.0 and rc.2 with the new data; the two features; the cutoff when both work on staging; rc.3; phone pass; final. Ask Dawson before the data build and before each rc.
3. LATER, NOT NOW, the cloud writes the steps: a feeds worker with the stocking job, after December 31; the stocking match check on the new release; phone tests of charts, stocking and one alert.
4. For job W, and if v1.0.0's website is rebuilt on January 1: check the finished build for pages without rules. This must print nothing:
   `find app/dist/seo-prod/water -name index.html.gz -exec sh -c 'gunzip -c "$1" | grep -c "data-testid=\"regs-scroll\"" >/dev/null || echo "$1"' _ {} \;`
5. On rc.2, still owed: T733 two quiet runs; T1506 result into its ticket; T1594 on iOS; the old-app gate; phone shots (T1206, T1611, T1559, T1633, T1469, T1510). Close T1641 and T1642.
6. The zstd data goes to production only once 1.1.0 is live in BOTH stores (Dawson). A BSD notice page for zstd is still owed.

## B. BEFORE THE DATA BUILD: do these in order, then STOP. Every other part comes after it. STOP LINE: after these jobs start nothing else, no data build, no merge into release/1.1.0, no rc, until Dawson says so in the Mac chat. The merge queue comes first. Arm no pull request this page does not name.
Done: B1 #1132, B2 #1167, B3 #1168, #1139, #1220, #1202, #1214 (all merged); 4 T1637 (its PR #1236 is armed); 5 the feeds worker on staging; 6 #1132's map stripe; the forecast score (#1248, armed); #1195, #1086, #1084. #1205 and #1228 are merged. ORDER NOW: W, 9, 10, 7, 8, the feeds worker on staging by December 30 (part F), 11 and 12. #1177 and #1227 are stuck in the queue; their cloud threads have them.
W. STARTED IN A MORNING, nothing heavy beside it: the small website update Dawson said yes to on 12-22. Read its page fresh just before you start, the commit
   to build has changed: `git show origin/notes:mac-website.md`. The Mac builds, checks and rehearses; only Dawson runs the production line.
9. T1647's new source file, all Indian reserves from the federal map (Dawson's pick "federal", 12-23; #1260, branch claude/project-thread-bb97tz, in its own worktree).
   Exact commands: "On the Mac" in tickets/T1647-missing-reserves-check.md there. Fetch (1602 rows, else stop and tell the cloud), pin, `--with-data` tests, commit only pins.json
   and indian_reserves.source.json on that branch, push. The pin uploads one new 7 MB file: ask Dawson before it. Do NOT arm #1260: it rides on the data build.
10. #1270 (T1765, the app update waits while you type; a hotspot is not Wi-Fi), branch fix/T1765-app-update-and-hotspot: only that both apps COMPILE, the cloud can't. New head d0a3a2d7e with a small Swift change: an earlier compile does not count. In a worktree of its newest commit, one
   after the other: `deploy/staging/build-ios-sim.sh`, then `deploy/staging/build-apk.sh --no-upload --no-email`. Both build and `ci ok` is green: arm it. Not needed on a phone here.
7. Pins, once #1140 is merged (the Mac settles its conflict in cloud-mac-checks.md, keeps both sides, pushes when the queue drops it, arms it again): store the big files again, "Store the files that are already pinned" in docs/runbooks/refresh-sources.md.
   In `git diff data/source/pins.json` only `url` and `stored` may move; a moved sha256 = stop. Sizes into T1089, pins.json by PR. Delete no old copy (Dawson, 12-22).
8. #1136 Reports tab (T558): tested and passed. It is not needed for 1.1.0: arm it LAST, once the queue is short (it has a conflict in cloud-mac-checks.md, keep both lines). After the next feeds deploy that holds it: press Sync once more, it should take seconds.
11. Depth charts (T1910), READY: #1327 and #1330 are merged; it does not wait for the data build. On main: `scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files` (about 15 minutes, 330 MB), then `deploy/staging/charts.sh --dry-run`, read it, then without `--dry-run`. Then the phone look: the T1910 line of the Lines (two lines there have number 29).
12. T1977 holds a merge (branch fix/T1977-whitefish-tips-read-aloud, its pull request follows; needs a person who listens). iPhone, VoiceOver on, Vedder River, Rules, tap Whitefish. (1) App of now, swipe right through the sheet: the tips that tell lake from mountain whitefish are never read (the fault). (2) A build with the branch: the name row says "Lake whitefish, 1 of 2", a swipe up says "Mountain whitefish", the next swipes right read the tips; dots and swiping still turn the page. (3) Step 2 with TalkBack on Android. Tell the cloud the result.

## C. The one data build (for 1.1.0)
What is in it: `git show origin/notes:mac-data-build.md`. The steps, in order: `git show origin/notes:mac-build-steps.md`. It starts only when Dawson says so in this chat. The joined branch is ready since 12-25 (step 1 of the steps page); step 2 there says what may be done before he starts it.
## D. Release pass on a phone (blocks no merge, not before the build): its own page: `git show origin/notes:mac-phone-pass.md`.

## E. No hurry, after the data build
1. T1380: glossary row boxes, a data step. 2. T1645 step 3 comes as a PR later, with its own Mac test. 3. Delete bench/t1643-profile and bench/t1643-threads once #1205 is merged. Look at the commits first. #916 (docs, T1573 done) is open. The dependency PRs are read once per release (AGENTS W70).
4. After #1196 merges: the next production website build runs with `--production`; if it stops, run the command it prints, build again. After #1203 merges, on that build: a creek DFO closes to all fishing until August 31 no longer says "Open Jul 1–Nov 30" in its search text.
5. New code in our own tools: T1713 and T1716 run in 1.1.0 for the first time if they are on main by then (T1716: a wider card check, about a minute longer). #1209 (T1714, T1715: release and deploy tools) merges only AFTER v1.1.0 is tagged; then Dawson runs `deploy/staging/r2-lifecycle.sh` (it adds a rule that deletes pictures in `pr-shots/` after 14 days). T1713: before the next salmon map refresh look in `cu_tiles/`, then empty it; the next FWA and parcel download fetches its zip files once more, as expected.

## F. Dates and Dawson's own steps
- **January 1, 2027** (part 4 of the plan): about 1,700 waters close that day. If job W's website (date switches, T1739) or 1.1.0's is live by then, its pages change by themselves: only look at a few of those waters. If not, the production website is built again and deployed: from
  v1.1.0 if its website is live, else from v1.0.0 on the day itself (then A4). Claude builds and rehearses, Dawson deploys.
- **Before 1.1.0 goes to the stores:** Dawson runs `CONFIRM_PROD=canifishthis.ca deploy/prod/charts.sh` himself (depth charts, copied from staging). Claude rehearses it first with `--bucket <a non-production bucket> --dry-run`.
- January 12 (a worker with #1261 scores on the 12th, no longer on the 1st): read December's forecast score, lay it beside November's in T178, and ask Dawson again about the weights. Until then they stay equal (Dawson, 12-23).
- **By December 30, on staging, and in any case before January 1, 2027: the new monthly score (#1261, merged 12-24) runs once for November;** the feed drops November's readings on January 1.
  It needs a feeds worker built from the newest green main (24d5e5ea1 or newer; f564114c0 or newer for T1966). The one `deploy/staging/feeds.sh` run in the next item, from such a main, covers both; then only this call is left, from the repo root:
  `curl -s -X POST -H "Authorization: Bearer $(tr -d '\n' < app/workers/feeds/.run-token)" "https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/run/skill?month=2026-11"`
  Right: ok true, about 69,000 cases, months ["2026-11"], pooled rows 1, 2, 3, 4, 5 and 10. It sends Dawson one email. Write the answer into T178.
- **Feeds worker, in production by December 31, 2026, with #1202 in it, also if 1.1.0 is late:** else the old worker's January 1 forecast score compares nothing and says all is well. All merged: #1131, #1132, #1134, #1165, #1166, #1168, #1170, #1183, #1202, #1214. On STAGING since 12-23, checks passed (mac-1-1-0.md,
  "job 5"): 0 of 275 salmon places changed, 69,460 scored cases. More has merged since (#1262, #1219, #1225, #1261), and #1321 (T1903, T1904) and #1325 (T1932) must be in main first, else the December 31 deploy takes that small fix away again: is one still open on December 29, ask the cloud. So staging once more, from the newest green main (it must hold f564114c0, T1966), by December 30: first
  `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh`. REAL MESSAGES: feeds.sh runs gauges, dfo and inseason for real. News in them is emailed to Dawson or queued for his daily email, and a changed feed
  wakes every iPhone on staging. feeds.sh has no quiet way: run it once. A repeat by hand is quiet with `POST /run/dfo?dryNotify=1` (gauges, inseason too). Report what was sent.
  `offRecord` in obs.json names 1 to 3 gauges, not about 40: the 40 was a wrong count (38 of them send their level some minutes after their flow; two that are really off are missed, the cloud has it). Then production,
  the same two in deploy/prod/: Dawson runs them on December 31, not before, and WITHOUT the stocking job (T200, #1336; it merges only after that deploy; if it is on main already, stop and tell the cloud): from v1.1.0, or from a green main if there is no final tag (then
  `deploy/staging/feeds.sh` from that same commit first). Store phones are on 1.0.0: check that they still read its feeds.
  READY, Dawson's own step, by December 28 if he can: a small fix for production's feeds worker as it is now (San Juan flood forecast and two more: T1864, T1904, T1932), branch fix/T1864-on-v1.0.0 at 32c51ad91 (not 25248d2b6, that one is old). He has the command. Only from its own worktree at that commit, never from main (deploy/prod/feeds.sh does not check the branch); never merge the branch.
