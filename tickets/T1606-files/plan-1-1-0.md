# T1606: the bigger 1.1.0 (plan)

Owner, December 22, 2026 (evening, Vancouver): "I think we might make 1.1.0 a much bigger release and add everything into it
even stocking?" Then his pick on the card "How big should 1.1.0 be?": "All fixes, stocking next" ("1.1.0 gets every finished fix,
the December book and the Mac data build. Stocking follows as 1.2.0.").

**1.1.0-rc.1 does not become the final 1.1.0.** The dates and the two "leave out" lists below are Claude's proposals.

Owner on the dates, December 22: "dont worry about dates it will work out." So the dates are a working plan, not deadlines (Claude's
reading). Two things keep their day: the feeds worker by December 31, and January 1 on the website (part 4).

## Until the recut
- No `release --final 1.1.0`, no new rc, no production step and no store submission from release/1.1.0 as it is.
- `release/1.1.0`, `v1.1.0-rc.1` and `data/r-82fc4a03690c` stay on GitHub. Nothing is deleted or moved.
- Staging keeps rc.1's site: a push to main does not deploy while 1.1.0 has no final tag (`deploy/staging/ci-commit.sh`).

## 1. What goes in
Seen on GitHub December 23, 1:30 AM. Look again before each step. The order to merge is kept by the cloud thread that runs the queue.
The owner answered every card on the findings page by December 23, 1:11 AM. So only small word picks that come out of those answers are
still open (that night: the short text under "Rising", and where 21 Mile Creek's closure ends; the recommended line is built). None holds 1.1.0.

| Group | What | Waits for |
|---|---|---|
| On main | every fix merged since rc.1 was cut, from #1146 to #1221: with #1132 #1167 #1168 (their Mac test is done), #1202 and the date switches #1216 | nothing |
| Finished, his words are in | #1163 #1164 #1175 #1177 #1185 #1189 #1194 #1197 #1204 #1211 #1219 #1222 #1226 #1227 #1229 #1231 #1232 #1234 #1237 #1238 #1239 #1241 #1242 #1243 #1245 #1246 #1249 #1250 #1251 #1252 #1253 | green checks and the queue |
| Finished, no words | #1147 (one-part river link), #1223 (T1741, T1742: a map line that was missing or cut) | the same |
| Behind another one | #1203 after #1164; #1178 after #1175 and #1243, then T1672; #1244 (T1747); T1820 after #1194 and #1244; T1688's looks and T1740 after #1219 and #1226; #1225 (one gauge program) after #1219; T1737 (privacy page) after #1222 | that one |
| Built, no pull request yet | T1674, T1679, T1822 (a "Land" group in the map key), T1761 (alerts when notifications are off) | their own threads |
| New: his answers of December 23 | being built now: rules and salmon (seven answers, such as "Catch and release" for Squamish chum), map and gauges (switches that do nothing, five gauge bugs), alerts and updates (eight), website, search and phone (the boat list, location only on a tap, "okanagan lake kelowna") | code, a second review, the queue; each goes in if it is merged by the cutoff |
| The one data build | #1135 #1141 #1207 (143 river ponds), #1224 (below), #1247 (T1645 step 2), #1256 (T1675, T1657, T1751), #1255 (T1676, T1752), #1264 (T1832), #1268 (T1753 to T1755: Hamber Park's tag, two reservoirs as lakes, river names in full), T1686 with three more fixes (branch `fix/T1848-next-data-build-two`, no PR yet) | the Mac, `mac-data-build.md`. None merges alone |
| New in it: #1264 (T1832) | Frog Lake (5-6), Redfern Lake (5-15) and both Squirrel Lakes (6-1) get their rules, and Katherine Lake's rule moves to the right lake (5-15). He said yes to each | built and reviewed; green checks. It needs the new atlas |
| Also in it: #1224 | T1653, T1660 to T1664, and T1800 to T1803: the closure lines he answered. Being added: the Rubble Creek area and note, the thin ice and mercury warnings, twelve rule cards | that work, its review, its push. It needs the new atlas |
| Also in it: closures by other laws | #1181 (T1720 drinking water areas, T1722 five National Wildlife Areas), then #1233 (T1723: 13 lakes and ponds, 21 Mile Creek, Chilliwack's four nature areas, Lake Maxwell as no public access, dock and beach notes on seven waters; no note for Sardis Pond) | a full new atlas. The area-edge gate may stop on creeks along a wildlife area's line: each such stretch is his call |

**Left out if late** (none holds 1.1.0; a finished fix that lands a little after the cutoff is weighed, not dropped by rule):
T1665 (its list must be settled first), T1656 (he must see pictures first), the regions tile rebuild of T1688 (he said yes), T1647
(federal reserves, #1260), T1832, any new answer not built by then, step 3 of T1645. A fix that waits for words may not go in with words he has not agreed to.

**Kept out on purpose:**
- #1209 (T1714, T1715): it changes the release and deploy tools. Merge it after `v1.1.0`. Without it, two checks are
  by hand: deploy the staging data worker before the data if `deploy/staging/data-worker.js` changed (it had not on December 22), and
  compare the release the production pages were built on with the live data before that website goes up.
- Code structure fixes 1, 2 and 5: they merge only after main is in release/1.1.0 for the last time, with the data. 3, 4 and 6 may go in if merged by the cutoff.
- Dependabot PRs: never during a release (W70). #1136 #1140 #1257: our own tools, no need to wait for them.
- Stocked lakes (T200), and audit findings he has not gone through: 1.2.0.

## 2. How 1.1.0 is cut again
**Merge main into `release/1.1.0`. Do not cut again:** `release --cut` refuses a branch that exists, and a new branch would mean
deleting the old one. The branch must also keep its record of rc.1's tile build, or preflight stops (`check_published_tiles`).

- **Version:** stays 1.1.0. The commits since v1.0.0 compute it (`feat` commits on top of 1.0.0), and no `v1.1.0` tag exists.
- **Release candidate:** the next tag is `v1.1.0-rc.2`. The tool counts from the newest rc on GitHub.
- **Build numbers:** the branch has 63 for both phones, main has 60. The merge keeps 63, so the next store build is 64.
- **Only on the branch today:** the version commit, the five What's new bullets, rc.1's fixtures and tile record, versionCode 63, the
  feedback log (5f74f79f5) and two T1641 commits. All T1641 code is on main too. The feedback log no longer blocks: it is inside rc.2.
- **Tried in the cloud, December 22:** two files clash, `pipeline/tests/test_staging_deploy_workflow.py` and
  `tickets/T1493-faster-dev-loop.md`. Main's side is right in both. After it the version is 1.1.0, the release command's 200 tests pass
  and the ticket check passes. Not run: the full suites, and anything that needs the data or `pmtiles` and `rsync`.

On the Mac, once the cutoff has passed and main is green:
```
git fetch origin && git switch release/1.1.0 && git pull --ff-only && git merge --no-ff origin/main
git checkout --theirs <only the two files above> && git add <them> && git commit --no-edit     # another clash: stop and ask
.venv/bin/python -m pipeline.release_version                                                   # must say 1.1.0
```
Then, before the push:
1. Write `CHANGELOG.md`'s 1.1.0 entry again: `release_version.changelog_with(text, changelog_section("1.1.0", <day>, decide_at("HEAD")),
   "1.1.0")`, then `changelog_window`. The cut did this by itself; a merge does not.
2. New What's new bullets in `changelog.ts` for the bigger release. The owner clears the words. `node scripts/check-changelog.mjs`.
3. The release tools are not rc.1's any more: #1182 and #1210 (merged) make them stricter. Expected once: "NOT COMPARED" for three lists.
   Any other new stop (the card check, a river cut that could not be made, a gauge that moved) is a finding to read, never to skip.
4. Push. From here nothing merges main in again, but for the data build (once, for rc.3): a late fix lands on main, then `git cherry-pick -x` (release-by-hand.md).

## 3. Order and dates (a proposal)
| When (Vancouver) | What | Who |
|---|---|---|
| now to Sat Dec 26 | build his newest answers, merge the fixes | cloud |
| the first free half day, before the data build | the website copy: tests, two builds, rehearsal, then live (`website-copy.md`) | Mac, owner |
| **Sat Dec 26, 6 PM** | **The planned cutoff. After it, only repairs, and a finished fix that is worth it** | everyone |
| Sun Dec 27, or later (below) | the one data build, beside the live one (`mac-data-build.md`); read the binding diff | Mac |
| Mon Dec 28 | merge the data branch; promote the atlas it built; merge main into release/1.1.0 (part 2) | Mac |
| Mon Dec 28 night | rehearse, then `release --staging --push`: this makes rc.2, and GitHub deploys the staging site and feeds worker | Mac |
| Tue Dec 29 | store builds 64 to the internal testers; phone pass (`mac-phone-pass.md`); the owner looks at staging | Mac, owner |
| Wed Dec 30 | `release --final 1.1.0` on his word, then the store submissions | Mac, owner |
| Thu Dec 31 | the production website and feeds worker | owner |
| Fri Jan 1 | look at the pages; if the date switches are not live, build and deploy the website again (part 4) | Mac, owner |

**The day of the data build moves with the closures.** Owner, December 22, on the wildlife areas: "we want them in this release.
same with municipal ones once we go through them". There is one build, so it starts only when #1181 and #1233 are ready. December
27 is now the earliest day, and both are built; the build now waits for green checks and the other pull requests in it. Claude's
proposal: the build waits for them, and rc.2 goes to staging on December 28 without the data, so the other fixes are tried
meanwhile. The data then comes in rc.3, and the final tag, the store builds and the website of 1.1.0 move by the same days.
January 1 does not wait: the website copy in part 4 covers it. **Ready means built, reviewed and green, not merged:** the build
comes first, then all of them merge at once. The exact order: `T1606-files/data-build-order.md`.

**If the data build is not clean by Mon Dec 28 noon:** do not arm its PRs. Make rc.2 from main without them, so the app and website
fixes go on. The data then comes in rc.3, or he decides to ship without it.

**A cost he should know:** he decided on December 19 that the new, smaller data goes to production only once 1.1.0 is live on Google
Play AND the App Store. So the December book and every rule fixed in the data reach nobody until both stores have it.

## 4. January 1
About 1,700 waters close that day, and a page opened from Google first shows the answer of the day it was built.

**Can 1.1.0 be live by then?** The website: possible, only if every date above holds. The phones: do not count on it. Review takes days
that are not ours, over a holiday, and the iPhone's 1.0.0, submitted December 16, was still in review on December 22 (owner). The
new data: no, it waits for both stores.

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

**The website of 1.1.0, December 31.** Production still serves the old data then, so build its pages on production's release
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
by December 31 (then `deploy/staging/feeds.sh` from that same commit first). The phones in the stores are 1.0.0: check they still read its feeds.

## 5. After `v1.1.0`
Merge `release/1.1.0` back into main by PR, then #1209. Every ticket that shipped closes. 1.2.0 starts: stocked lakes and the audits.
At the cutoff, set `Release:` on tickets that came in with late PRs: `this release` if the fix is in, `next release` if it is not.
