# mac-build-steps: the one data build for 1.1.0, step by step (cloud, updated 2026-12-24 18:30Z; goes with mac-data-build.md)
BUILD FIRST, THEN MERGE. Not one pull request of the list is armed or merged before the build is clean. STOP: do not start before Dawson says so in the Mac chat.
What each pull request changes, and what to look at: `git show origin/notes:mac-data-build.md`. Heavy jobs one at a time (scripts/heavy.sh).
READY means: code written, second review done, `ci ok` green on its last commit, main merged in by its own thread, no answer from Dawson open.

1. All ready? In this order: #1135, #1141, #1224 (holds #1220), #1207, #1247 (T1645 step 2), #1275 (T1686 and T1848), #1256 (T1675, T1657, T1751), #1255 (T1676, T1752), #1181 (T1720 and T1722),
   #1233 (built on #1181, so after it; only the city rows Dawson accepted), #1264 (T1832, Frog, Katherine, Redfern and Squirrel Lakes; if ready), and last #1268 (T1753 to T1755; if ready;
   at ac41f1e62 or newer: older ones reuse #1233's lake numbers), then T1759 (with T1870) and T1871 (only after Dawson's look), once they have a pull request. Must be in: #1135, #1181, #1233.
   Rides only if ready: #1260 (T1647, all 1,602 reserves from the federal map; atlas and tiles), after #1255 and before #1181. Its source file is job 9 in part B.
   A late one of the others is left out. Already in main before the build, and so in the joined branch: #1299 (T1839). Check it: `gh pr view 1299 --json state` says MERGED.
2. DO NOT JOIN THE BRANCHES YOURSELF, and do not start step 3. Joined together they clash in 32 files, so the cloud joins them once the list is closed. Wait until this line names
   the finished branch on GitHub to fetch. Then check that it holds what step 1 names, and go on at step 3. For the cloud, how it is joined:
   `git fetch origin && git switch -c data/1-1-0 origin/main`, then `git merge --no-ff origin/<branch>` for each, in the order of 1. No squash.
   - Expected clashes: `app/packages/data/dev/mini-release` (#1141, #1181, #1233, #1255, #1256, #1268, T1759 and T1871 each touch it): pick no side, it is cut again in step 3.
     `tickets/T1600-files/cloud-mac-checks.md`: keep the lines of both; `data/source/pins.json` (#1260): keep both sides' files; both sides also in `RULINGS.md` (#1255 and #1256; #1268 with #1141: rows K12 and K13).
     `data/curated/waters/name_variants.json` (#1264 with #1233): both add entries at the end, keep all, each lake its own entry. `pipeline/docs/BOOK-QUESTIONS.md`
     (#1264 with #1224): keep #1224's lines, but drop the Frog Lake and Redfern Lake questions, they are answered.
     #1268: `cuts.json` with #1141 (Campbell River) and #1224 (Skookumchuck Creek): take #1141's and #1224's new entry, not the old "auto-proposal" text on #1268's side.
     `place/facts.py` and `test_t1191_place_facts.py` with #1181 and #1233: #1268's code, and both tests. `name_variants.json` with #1233 and #1264, and
     `added_lakes.geojson` with #1233 keep all entries, each lake its own. After the last merge the ids 26, 27, 28 and 29 each stand in added_lakes.geojson once.
     POLICY_VERSION: #1255's 61 stands over #1141's 60. Never settle a generated file by hand.
   - A clash in any other file: stop and tell the cloud.
3. After the last merge, make the generated files again (`P=.venv/bin/python`), read the diff, commit it on this branch by paths:
   `$P -m pipeline.tools.mini_release --write`, then `--check`; `$P -m pipeline.deliver.answers.model`; `$P -m pipeline.tools.emit.pack`,
   `$P -m pipeline.tools.emit.notice`, `$P -m pipeline.tools.emit.sources`; in app/: `pnpm style:build`, then
   `STYLE_GOLDEN=write pnpm exec vitest run tools/style-golden.test.ts`.
   If #1271 is merged: `$P -m pipeline.runtiming.parse` (seconds; it is NOT the LLM parser) so run peaks and dates agree, and commit timing.json. It reads
   data/source/psf/run_timing/run-timing.html, which T1831 takes out of git: the copy must be back in its place first.
   #1275: run the query in tickets/T1848-next-data-build-two.md on the bundle there is now. It finds two waters that flow into each other, where the build would stop late.
   Expect only Meadow Creek and its Diversion. Any other pair: tell the cloud before you build.
4. `scripts/fast-fail.sh`, then the full suites, Python and app: each pull request was only tested alone.
5. Build beside the live one, atlas and tiles too:
   `scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next --atlas`
6. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full <the run in data/generated/side/next/reaches/>`.
   Every water that moved must be in one of the pull requests' Lines. #1141: the log says "marshes read as lakes (P9): N", 45 plus the
   Okanagan oxbows. T1645: both new cuts on the Silver Salmon River are placed. #1181: the area-edge gate may stop on creeks along a
   wildlife area's line: each such stretch is Dawson's call. Anything else moves: push nothing, ask Dawson.
   #1207: show Dawson the Kootenay Canal's lines of the diff, and whether Rover and Bird Creeks change, and WAIT for his word before step 9.
7. On that build: `--with-data` and `-m slow` tests; the answers diff (Robb Lake releases bull trout Aug 15 to Oct 15); one marsh's
   card and map. #1135: `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json`. #1181:
   `.venv/bin/python -m pipeline.regs.local_closures --outside <bundle.sqlite>`, and the salmon size gate passes.
   #1260: read the reserve count the access tags check prints, write it into SHEET in pipeline/deliver/answers/access/check.py, commit; look at Kamloops 1,
   Skeetchestn and Skidegate 1 on the map. About 1,130 waters carry the reserve tag (860 before); the 32 that lose it are named in its ticket.
   T1871, if it is in: `scripts/heavy.sh trout-refresh 50 -- scripts/trout-refresh.sh --release <the side release of step 5>` (no LLM parser in it), and commit the trout fixture it writes.
8. Something is wrong with one of them: it is fixed on its OWN branch, that is merged into data/1-1-0, and you build again. Or make the
   branch again without it, and build again.
9. Clean: push `data/1-1-0` and open it as the ONE pull request that merges, then `scripts/before_pr.sh --enqueue` on it. Do not arm the others: the
   queue makes a merge commit, so GitHub marks each of them merged. What lands is then what was built.
10. After the merge, on main, promote the atlas that was built. No second atlas build:
    `.venv/bin/python -m pipeline.atlas.inputs --build data/generated/side/next/atlas/full_next` must say it "is current". Then
    `.venv/bin/python -m pipeline.atlas.promote data/generated/side/next/atlas/full_next --dry-run`, read it, then the same without `--dry-run`.
    If the first command says it NEEDS REBUILDING (main moved in between): build the atlas again on main.
11. Merge main into release/1.1.0 a second and last time (part 2 of the plan; rc.2 went out without the data), then rc.3 (#1247: the feeds worker goes before the data, the day in `live` of dfo_salmon/notices.json and a sync after). Until then nothing
    lands on main that 1.1.0 must not have: code structure fixes 1, 2 and 5, Dependabot, #1209 (that one waits for v1.1.0).
