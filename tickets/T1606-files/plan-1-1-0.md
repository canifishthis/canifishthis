# T1606: the bigger 1.1.0 (plan)

Owner, December 22, 2026 (evening, Vancouver): "I think we might make 1.1.0 a much bigger release and add everything into it
even stocking?" Then his pick on the card "How big should 1.1.0 be?": "All fixes, stocking next" ("1.1.0 gets every finished fix,
the December book and the Mac data build. Stocking follows as 1.2.0.").

**Changed on December 24, 4:12 PM.** He wrote "Add into 1.1.0 with stocked" on the depth chart plan, and then picked "Both in 1.1.0" on the
card "When should depth charts and stocked lakes ship?". The card told him that the Saturday cutoff moves and that his bug fixes reach
anglers later. So depth charts (T1910 to T1912) and stocked lakes (T200) are in 1.1.0. The cutoff has no day: see part 3.
At 4:32 PM, asked about code structure fixes 1, 2 and 5 and told of their risk: "Yes we should add it". They are in 1.1.0 too.

**1.1.0-rc.1 does not become the final 1.1.0.** The dates and the two "leave out" lists below are Claude's proposals.

Owner on the dates, December 22: "dont worry about dates it will work out." So the dates are a working plan, not deadlines (Claude's
reading). Two things keep their day: the feeds worker by December 31, and January 1 on the website (part 4).

## Until the recut
- No `release --final 1.1.0`, no new rc, no production step and no store submission from release/1.1.0 as it is.
- `release/1.1.0`, `v1.1.0-rc.1` and `data/r-82fc4a03690c` stay on GitHub. Nothing is deleted or moved.
- Staging keeps rc.1's site: a push to main does not deploy while 1.1.0 has no final tag (`deploy/staging/ci-commit.sh`).

## 1. What goes in
Seen on GitHub December 24, 4 PM. Look again before each step. The cloud thread that runs the queue keeps the order to merge.

| Group | What | Waits for |
|---|---|---|
| On main | every fix merged since rc.1 was cut | nothing |
| **Depth charts in the app** | the chart on the Facts page (T1910), download by region (T1911), the chart on the map (T1912) | #1327, then #1330, then T1911; the chart files on staging (`deploy/staging/charts.sh`, Mac); a phone test |
| **Stocked lakes** (T200) | match file, daily job in the feeds worker, Facts section, map, alerts | building; his picks; a phone test; a feeds worker deploy after the one of December 31 |
| **Code structure fixes 1, 2 and 5** (T1793, T1794, T1795) | one place that answers salmon and game fish apart; one way to open a link, alert or gauge; the two big files split | building; the merge order in part 3; the phone pass |
| A Mac test first | #1270 (the update waits while you type) | the Mac builds both phone apps once from its branch |
| The one data build | one joined branch, `claude/project-thread-w6ola3`; what is in it and how it was joined: [data-join.md](data-join.md). All parts are in, T1923 too. He sees the Kootenay Canal's lines of the diff before the build is used | those, then the Mac |
| New in it: #1264 (T1832) | Frog Lake (5-6), Redfern Lake (5-15) and both Squirrel Lakes (6-1) get their rules, and Katherine Lake's rule moves to the right lake (5-15). He said yes to each | built and reviewed; green checks. It needs the new atlas |
| Also in it: #1224 | T1653, T1660 to T1664, and T1800 to T1803: the closure lines he answered. Being added: the Rubble Creek area and note, the thin ice and mercury warnings, twelve rule cards | that work, its review, its push. It needs the new atlas |
| Also in it: closures by other laws | #1181 (T1720 drinking water areas, T1722 five National Wildlife Areas), then #1233 (T1723: 13 lakes and ponds, 21 Mile Creek, Chilliwack's four nature areas, Lake Maxwell as no public access, dock and beach notes on seven waters; no note for Sardis Pond) | a full new atlas. The area-edge gate may stop on creeks along a wildlife area's line: each such stretch is his call |

**Left out if late** (none holds 1.1.0; a finished fix that lands a little after the cutoff is weighed, not dropped by rule):
T1665 (its list must be settled first), T1656 (he must see pictures first),
step 3 of T1645. (T1647, the federal reserves, #1260, is in since December 26.) A fix that waits for words may not go in with words he has not agreed to.

**Kept out on purpose:**
- #1209 (T1714, T1715): it changes the release and deploy tools. Merge it after `v1.1.0`. Without it, two checks are
  by hand: deploy the staging data worker before the data if `deploy/staging/data-worker.js` changed (it had not on December 22), and
  compare the release the production pages were built on with the live data before that website goes up.
- Dependabot PRs: never during a release (W70). #1136 #1140: our own tools, no need to wait for them.
- Audit findings he has not gone through: 1.2.0.

## 2. How 1.1.0 is cut again
**Merge main into `release/1.1.0`. Do not cut again:** `release --cut` refuses a branch that exists, and a new branch would mean
deleting the old one. The branch must also keep its record of rc.1's tile build, or preflight stops (`check_published_tiles`).

- **Version:** stays 1.1.0. The commits since v1.0.0 compute it (`feat` commits on top of 1.0.0), and no `v1.1.0` tag exists.
- **Release candidate:** the next tag is `v1.1.0-rc.2`. The tool counts from the newest rc on GitHub.
- **After the `v1.1.0` tag:** merge the release branch back into main at once; main says 1.1.0 already, so the staging site is no longer held until then.
- **Build numbers:** the branch has 63 for both phones, main has 60. The merge keeps 63, so the next store build is 64.
- **Only on the branch today:** the version commit, the five What's new bullets, rc.1's fixtures and tile record, versionCode 63, the
  feedback log (5f74f79f5) and two T1641 commits. All T1641 code is on main too. The feedback log no longer blocks: it is inside rc.2.
- **Tried in the cloud, December 25, with the data branch:** five files clash: `.github/workflows/staging-deploy.yml`, `app_reads.json`,
  `pipeline/tests/test_staging_deploy_workflow.py`, `tickets/T1493-faster-dev-loop.md` and `tickets/T1600-files/cloud-mac-checks.md`. Main's side is
  right in all five. If `changelog.ts` clashes too, the release branch's side is right (its bullets are newer). After it the version is 1.1.0, the release command's 200 tests pass
  and the ticket check passes. Not run: the full suites, and anything that needs the data or `pmtiles` and `rsync`.

On the Mac, once the data build is merged and main is green:
```
git fetch origin && git switch release/1.1.0 && git pull --ff-only && git merge --no-ff origin/main
git checkout --theirs <only the five files above> && git add <them> && git commit --no-edit     # another clash: stop and ask
.venv/bin/python -m pipeline.release_version                                                   # must say 1.1.0
```
Then, before the push:
1. Write `CHANGELOG.md`'s 1.1.0 entry again: `release_version.changelog_with(text, changelog_section("1.1.0", <day>, decide_at("HEAD")),
   "1.1.0")`, then `changelog_window`. The cut did this by itself; a merge does not.
2. New What's new bullets in `changelog.ts` for the bigger release. The owner clears the words. `node scripts/check-changelog.mjs`.
3. The release tools are not rc.1's any more: #1182 and #1210 (merged) make them stricter. Expected once: "NOT COMPARED" for three lists.
   Any other new stop (the card check, a river cut that could not be made, a gauge that moved) is a finding to read, never to skip.
4. Push. Main is merged in once more at the cutoff, for rc.3 (same steps). After that a late fix lands on main, then `git cherry-pick -x` (release-by-hand.md).

## 3. Order (a proposal; only December 31 and January 1 are days)
| Step | What | Who | Starts when |
|---|---|---|---|
| 1 | the website copy (`website-copy.md`), live before January 1 | Mac, owner | the Mac is on, in a morning |
| 2 | the other jobs of part B, and the feeds worker on staging by December 30, in production December 31 | Mac, owner | after 1 |
| 3 | the one data build beside the live one (`mac-data-build.md`), read the binding diff, merge it, promote its atlas | Mac | its list (part 1) is closed: each late one in, or left out |
| 4 | main into release/1.1.0 (part 2), rc.2 on staging: every fix and the new data, without the two features | Mac | after 3 |
| all along | depth charts and stocked lakes are built, reviewed and merged to main step by step; he picks the looks | cloud, owner | now |
| 5 | the chart files go to staging; the stocking job goes into the staging feeds worker | Mac | their pull requests are merged, and after December 31 |
| all along | the structure fixes merge in the order below | cloud | now |
| **6** | **The cutoff: both features and the three structure fixes are on main and work on staging. After it, only repairs** | everyone | the last one is in |
| 7 | main into release/1.1.0 again, rc.3; store builds; phone pass with charts, stocking and an alert | Mac, owner | after 6 |
| 8 | `release --final 1.1.0` on his word, the chart files in production (`deploy/prod/charts.sh`, he runs it) before the store submissions, the website and feeds worker of 1.1.0 | Mac, owner | he is happy with rc.3 |
| 9 | the new data in production, then the website built again on it and deployed | owner, Mac | 1.1.0 is at 100 % on Play and released in the App Store |

**What decides the cutoff:** the slower of the two features. Likely the chart on the map (each chart laid on its lake and looked at) or the
stocking alert, which needs a phone test. His picks of the looks come before both. The data build does not decide it and does not wait for them.

**Why the data build stays early:** it does not need the features, one long-lived branch goes stale each day, and the features are then tested
on the data they ship with. The match file of the stocked lakes is checked once more on that data. If the build is not clean, rc.2 goes out
without it and it comes in rc.3.

**The structure fixes** (agreed with their thread). They do not hold the data build or rc.2, only the cutoff.
- T1793 is #1319. Its thread tried it merged with the data branch: no clash. After the build, its test runs once on the new data.
- Then T1794, then T1795 one job at a time. T1795's update job waits for #1270 (`App.tsx`, a Mac test). Depth charts and stocking add only
  small lines to `Shell.tsx`; whoever merges second takes main in. No structure pull request merges after the phone pass starts.

**The feeds worker of December 31 must not hold the stocking job:** that pull request is merged after the deploy.

**A last day that is real:** the website copy's own dates end on March 31, 2027, with the book. 1.1.0's website must be live before that.

**A cost he should know:** by row 9 (his decision of December 19) the December book and every rule fixed in the data reach nobody until both stores have 1.1.0.

## 4. January 1
About 1,700 waters close that day, and a page opened from Google first shows the answer of the day it was built.

**Can 1.1.0 be live by then?** No: it waits for depth charts and stocked lakes. The website copy covers the day.

**The date switches** (T1739, #1216). Owner, December 22: "maybe all the date switches should be built in logic to the pages?" and "This will be
ready for Jan 1". Each page carries its own dated answers, shows the one for today and keeps saying "Today". "Checking today’s
rules" is left for after the book ends, and for 498 waters with rules by weekday or hour from the day after the build. It waits for no word
pick and no other pull request. A site built by December 31 with it needs no rebuild on January 1: it covers 120 days, never past March 31.
Tested by its own thread on production's data: 38 waters, 108 comparisons with freshly drawn pages, no difference. No whole site build yet.
His "checking for updates" sign is a separate, later pick and holds nothing.

**They go live first, before the data build.** Owner, December 22, on the card "Put a small website update live before the big
1.1.0?": "Yes, before the data build". It is today's live website plus two things: the switches and #1231 (T1743, closed lakes
that turn blue after Depth). Branch `fix/T1739-on-v1.0.0`, at 07e31d021, which also has T1745 (closed waters blue on their own Map
after Salmon). The website alone, by hand; he runs the last command. Steps: `T1606-files/website-copy.md`. 1.1.0's website goes
over it later.

Drawing a page takes up to twice as long with it. On the first staging build look at the job's time (it stops at 180 minutes; 37 to 45
before) and at `budget.json` (the 95th-percentile page must stay under 16 KB gzip; the estimate is 14).

**The website of 1.1.0.** Build it only from a main that holds #1388 (T1987, a list over the page limit). It is on main since December 25, with the mends for T800, T670 (#1395) and the smoke test (#1394).
Production still serves the old data then, so build its pages on production's release
(`r-b533cb47afd5` on December 22; read it again), not on rc.2's. Staging ran 1.1.0's site on that data once, before rc.1. Rehearse it:
`deploy/prod/site.sh --dry-run`, and open a few pages. Check first that production's feeds worker serves what the new site reads.

**The rebuild on January 1 is the fallback:**
- A website with the switches is live: its pages change by themselves. Look at a few waters that close that day; rebuild only if one is wrong.
- It is not live: build from `v1.0.0` in its own worktree, on the same data, on January 1 itself. Its build has no fixed clock, so do not
  make it the day before. It also has the empty-page bug: run the check in part A, step 4 of `mac-ready.md`; it must print nothing.
- Claude builds and rehearses, the owner deploys (A7): release-by-hand.md Step 7, item 6.

**The feeds worker goes to production by December 31 in every case**, also if 1.1.0 is late. Without #1202 (T1699) in it, the monthly
forecast score on January 1 compares nothing and says all is well. One deploy carries every merged worker change (the list is part F of
`mac-ready.md`), with #1202, now on main. Staging first, with that list's checks: rc.2's workflow deploys the staging worker.
Then the owner runs `CONFIRM_PROD=bc-fishing-feeds deploy/prod/feeds.sh`, from `v1.1.0`, or from a green main if there is no final tag
by December 31 (then `deploy/staging/feeds.sh` from that same commit first). **Right after it he runs `CONFIRM_PROD=canifishthis.ca deploy/prod/sync-inputs.sh`**, or the salmon notices FN0495 and FN0780 are not shown. 1.0.0 reads the new feeds (checked December 25, project files `bug-hunt/found/r98-oldapp.md`). Tell him first: on icy rivers 1.0.0 then says "no past years to compare" and loses its Flow and Forecast buttons there until 1.1.0.

## 5. After `v1.1.0`
Merge `release/1.1.0` back into main by PR, then #1209. Every ticket that shipped closes. 1.2.0 starts: the audits.
At the cutoff, set `Release:` on tickets that came in with late PRs: `this release` if the fix is in, `next release` if it is not.
