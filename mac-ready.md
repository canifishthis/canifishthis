# mac-ready: every job that waits for the Mac, in order (cloud, updated 2026-12-22 19:35Z; replaces the 12-19 list)
Dawson, 2026-12-22: "We need to make sure all the Mac items get compiled for the Mac to do later."
Never the parser (A1). Production, CONFIRM_PROD and store steps are Dawson's (A7). Heavy jobs only by scripts/heavy.sh, and
none while the release holds the checkout (rule 18), so A comes first. Before each step look at the PR again: it may have moved.
Arm a PR: `git fetch origin <branch> && git worktree add -B <branch> ../arm-N origin/<branch> && (cd ../arm-N &&
pnpm -C app install && scripts/before_pr.sh --enqueue)`. "Lines" = tickets/T1600-files/cloud-mac-checks.md, on main or the PR's branch.
## A. The 1.1.0 release chat only (state: rc.1 out; restart page mac-1-1-0.md)
1. The final tag is refused today: release/1.1.0 differs from rc.1 by more than build numbers. That is the feedback log
   (5f74f79f5) AND the two T1641 commits (1a9eb1866, aa0923413). Reverting the log alone is not enough: plan an rc.2.
2. Ask Dawson which of these go into rc.2. On main, not on the branch: #1148 frozen river pages on phones; #1150 the same page with no
   jump; #1146 the staging smoke (without it the smoke fails on a good site). Not merged: #1147 the Vedder link; from #1151 only
   e67c7605c (a water page without its rules stops the build).
3. No fix written: "Closed to all fishing until May 1, salmon included" is wrong on 237 of 274 river parts
   (app/packages/core/src/regs/withSalmon.ts:106-118). Ask Dawson: fix before 1.1.0, or not.
4. If e67c7605c is not taken, check the finished site build. This must print nothing:
   `find app/dist/seo-prod/water -name index.html.gz -exec sh -c 'gunzip -c "$1" | grep -c "data-testid=\"regs-scroll\"" >/dev/null || echo "$1"' _ {} \;`
5. Still owed from mac-1-1-0.md: T733 two more quiet runs; T1506 result into its ticket; T1594 on iOS; the old-app gate; phone
   shots (T1206 gauge spans, T1611 closure line, T1559 sheets, T1633 badge, T1469, T1510); close T1641 and T1642; `make test-all`
   (ask Dawson first). After the final tag: merge release/1.1.0 back into main by PR.
6. Dawson's: clear the five What's new bullets; a BSD notice page for zstd; production. The zstd data goes to production only
   once 1.1.0 is live in BOTH stores.
## B. Short Mac tests, then arm (the commands are in each PR's "Test on the Mac")
1. #1132 salmon notices (T1645), FIRST, other work waits on it: from its branch `deploy/staging/feeds.sh`, then
   `deploy/staging/sync-inputs.sh`, one DFO run; Kuthai and Atlin Lakes show the banner. This also puts #1131 and #1134 on staging.
2. #1136 Reports tab (T558): the review tool with the real token files, then its two data tests.
3. #1140 compressed sources (T1089): one dry run, one real pin and fetch; commit pins.json on the branch; sizes into T1089.
   After merge: pin the big files again (docs/runbooks/refresh-sources.md). Deleting old copies needs Dawson's yes, file by file.
4. #1139 gauge and tidal paths (T1455): data tests, a side atlas and reach run; the binding diff must be empty. Do it BEFORE C,
   while the live run still matches main.
## C. One data build for the next release (Dawson picked "Yes, fixes you already ruled on", 2026-12-22)
Ready PRs: #1135 December book, #1141 three late rulings (both T1179). T1645 step 2: the cloud opens its PR once #1132 merges.
No code yet (T1659-T1665 are planned in #1159; Dawson may take any out). New atlas: T1656 the Creston area's bass and perch rule stops
at its edge; T1659 six ponds close with their river, and 42 ponds he marked "stream". Maybe atlas: T1660 South Atnarko closes from
Tenas Lake down; T1664 Seeley Creek stops at the lake. No atlas: T1653 no set lines on six lakes; T1657 set lines allowed on
Nilkitkwa Lake; T1661 closed-end warnings on Weaver and Kootenay Lakes; T1662 the Morgan and Little Mitten rules move to the right
lakes (after #1135, same file); T1663 one lake trout over 50 cm in Gwillim and Muncho. T1665 closures of upper creeks go on above the
lake: reach run and a count first; if Dawson has not settled that list, build without it. Wait for the rest, build once, arm none before.
Optional, never hold the build for it: #1181 (T1720) drinking water areas closed by bylaw, no new atlas; its checks are in its branch's Lines.
0. Can be done now, T1660's code waits on it: in the live reach run (data/generated/reaches/full) read why the rule
   atnarko_bella_coola_rivers.r2 (cut south_atnarko_river__tenas_lake) closes nothing there. Write the reason into T1660.
1. One local branch, never pushed: origin/main plus all of these. (#1135 and #1141 merged together clean on 12-22.) 2. `scripts/fast-fail.sh`, then `scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next --atlas`
3. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full <the run in
   data/generated/side/next/reaches/>`. Only the waters in the PRs' Lines may move; T1656: only waters that touch the Creston area. #1141: the log says "marshes read as lakes (P9): N", 45 plus the Okanagan oxbows. T1645: both new cuts
   on the Silver Salmon River are placed. Anything else moves: arm nothing, ask Dawson.
4. On that build: `--with-data` and `-m slow` tests; the answers diff (Robb Lake releases bull trout Aug 15 to Oct 15); one marsh's card
   and map. For #1135 also `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json`.
5. Clean: arm them, but T1656 only after Dawson has seen before and after pictures of Goat River and Corn Creek. Not in this build: stocked lakes (T200), audit findings.
## D. Release pass on a phone (blocks no merge; on the first build or staging deploy that holds the change)
1. The Lines, section 3: #1145 fresh install on iPhone and Android, and an update over 1.0.0; #1148 and #1150
   /water/chilliwack-river in a phone's browser; #1153 the date set to April 5, 2027; #1147, #1137 and #1111 once merged.
2. Dawson's phone pass: tickets/T1600-phone-pass-checklist-0-12-0.md.
3. 21 suspected bugs to try on a real phone, tab Bugs of Dawson's findings page: https://claude.ai/artifact/2cVBQabdgwAMJ2utwAP55N
## E. No hurry
1. Section 1 of the Lines: no result was found for #1084 (time one gauge feed write) and #1086 (the review app on a copied root). 2. T1637 test bed: small map and corridor scenarios fail on both phones. T1380: glossary row boxes, a data step.
3. T1645 step 3 and the reuse of a website build (T1643) come as PRs later, each with its own Mac test.
4. Delete bench/t1643-profile and bench/t1643-threads once #1151 and the next T1643 PR are merged. Look at the commits first. #916 (docs, T1573 done) is open. The dependency PRs are read once per release (AGENTS W70).
## F. Dates and Dawson's own steps
- **January 1, 2027:** build and deploy the production website THAT day. About 1,700 waters close, and water pages first show the
  build day's answer. Claude builds and rehearses (release-by-hand.md Step 7 item 6); Dawson deploys.
- Production feeds worker for #1131, #1134 and #1132: Dawson, with the next release or sooner. For #1132: `deploy/prod/feeds.sh`, then `sync-inputs.sh`.
