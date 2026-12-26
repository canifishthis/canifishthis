# mac-build-steps: the one data build for 1.1.0, step by step (cloud, updated 2026-12-26 08:10Z; goes with mac-data-build.md)
BUILD FIRST, THEN MERGE. Not one pull request of the list is armed or merged before the build is clean. STOP: do not start before Dawson says so in the Mac chat.
What each pull request changes, and what to look at: `git show origin/notes:mac-data-build.md`. Heavy jobs one at a time (scripts/heavy.sh).

1. THE BRANCH IS READY: `claude/project-thread-w6ola3` at 1cfedef88 (it replaces 73a9a7f3b and every older one; joined, reviewed and tested in the cloud, 12-25). It holds #1135, #1141, #1224, #1207, #1247, #1275, #1256, #1255, #1181, #1233, #1264, #1268, #1339,
   T1759, T1870, T1871, T1874, T1876, T1648, T1688, T1857, T1858, T1869, T1880, T1881, T1883 to T1885, T1887, T1888, T1901, T1913, T1921, T1923, T1930, T1931, T1940 to T1942, T1947, and main up to 637b3637c (12-26) (the structure fixes #1319, #1351, #1354, #1356, #1359 too), #1366, #1368 (T1959), T1974, T1978, T1986, T2008 (#1399), #1398, T2021 (#1413), T1910's facts (#1415), and the mends #1388, #1394, #1395, #1414 and #1418; #1427; #1247's last fix, 5cfe4ceed; and since 12-26 #1260 (T1647, the federal reserves, its file is pinned) and main up to e0011e8fe. Started from an older commit already? Stop and tell the cloud. How: tickets/T1606-files/data-join.md on it.
2. DO NOT JOIN ANY BRANCH YOURSELF. `git fetch origin claude/project-thread-w6ola3 && git switch -c data/1-1-0 1cfedef88`. Has the cloud's branch moved past that commit? Build 1cfedef88 all the same, unless this page names another.
   Before Dawson starts the build, after job W, you may do: the fish records fetch and the count of step 3 (#1339; from a worktree at 1cfedef88, main's code lacks the column; the pin waits for Dawson's yes, its commit
   goes on data/1-1-0).
   It carries app version 1.1.0 on purpose: do not change it.
3. Only what the cloud cannot do, because it needs the Mac's data (`P=.venv/bin/python`):
   - `$P -m pipeline.tools.mini_release --check` passes.
   - `$P -m pipeline.runtiming.parse` (seconds; it is NOT the LLM parser) so run peaks and dates agree, and commit timing.json by its path. It reads
     data/source/psf/run_timing/run-timing.html, which T1831 took out of git: the copy must be back in its place first.
   - #1275: run the query in tickets/T1848-next-data-build-two.md on the bundle there is now. It finds two waters that flow into each other, where the build would stop late.
     Expect only Meadow Creek and its Diversion. Any other pair: tell the cloud before you build.
   - #1339 (T1939): get the Province's fish records again, with a new column; the build stops without it: `PYTHONPATH=. $P data/fetch_data.py --layers fish_observations`.
     The file is then not the pinned one (`$P -m pipeline.tools.source_pins check` lists it; 382,527 rows before: far fewer now, stop). Pinning uploads about 134 MB: ask Dawson first, then docs/runbooks/refresh-sources.md, and commit pins.json. Never build on the unpinned file.
4. First `.venv/bin/python -m pytest -q --with-data pipeline/tests/test_t1647_federal_reserves.py` (4 pass). Then `scripts/fast-fail.sh`, then the full suites, Python and app. `app/tools/gauge-page.release.test.ts` expects 11 tide gauges: it is red until the new build is used, and must be green in step 7.
   The release tests T800 and T670 (G8) are mended and must pass. Any failure is a finding.
5. Just before the build: `git fetch origin main && git diff --stat HEAD...origin/main -- pipeline data scripts project_config.py`. It must print nothing. It prints a file? Merge main in first, make the mini release again
   (`$P -m pipeline.tools.mini_release --write`, then `--check`), commit, run step 4 again: so one atlas build is enough. Then, on the same day as the build, make the live gauge file new first. Without it the build runs for hours and stops at its very end:
   `cp data/generated/gauges/feeds/clim.json data/generated/clim.before-1-1-0.json`
   `.venv/bin/python -m pipeline.gauges.feed.climatology --out data/generated/gauges/feeds/clim.json`
   Then build beside the live one, atlas and tiles too:
   `scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next --atlas`
   That stop ("side clim.json differs from the live one") came already? Run the two clim lines, then the build line WITHOUT `--atlas`: with it, the whole atlas is built again. Any other stop is a finding: tell the cloud. "water runs down" (T1959): tell the cloud the creek it names.
   AFTER THE BUILD (T1940; the build itself does not stop for this): `.venv/bin/python -m pipeline.regs.classified_waters --check --bundle data/generated/side/next/deliver/bundle.sqlite` names two pins that are 0 today, the walks above Deena Creek and the Thompson River. Then the same with `--write-pins data/generated/side/next/deliver/bundle.sqlite` in place of `--check --bundle ...`, and READ the diff: only counts of creeks that B.C.'s law adds may move, and `to_cut` becomes empty (T1876). Then commit it. A drop to 0 for any other river is a fault: stop, tell the cloud.
   FIRST THING AFTER THE RELEASE STEP: read the size of the `core` file. The limit is 1,650,000 bytes and the cloud's estimate is about 1.64 million, so it is close. Over the limit: STOP and tell the cloud, never raise the limit.
   The release step also writes one new small file, `age-closed` (T2008, about 180 bytes); the build stops if no angler closure names an age: tell the cloud. After the release the web walk's pin is cut again: line 46 of the Lines.
   A STOP THAT MAY COME at the release step (T1647): the access tag check expects 1,080 to 1,320 parts with the reserve tag, an estimate. Send the cloud the number it prints. Never change the 10 %, and do not build the atlas again for it.
   Write down the size of `access-tags` (about 216,000 to 240,000 bytes, limit 260,000), of `water-parks` (limit 10,000 bytes) and the table `other_name` (T1923: 272 rows, 264 waters; more than ten missing stops the build).
6. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full <the run in data/generated/side/next/reaches/>`.
   Read it against the expected changes of ALL joined pull requests together: each list was written for its own branch alone, and one water can move for two reasons.
   Every water that moved must be in one of the pull requests' Lines. #1141: the log says "marshes read as lakes (P9): N", 45 plus the
   Okanagan oxbows. T1645: both new cuts on the Silver Salmon River are placed. #1181: the area-edge gate may stop on creeks along a
   wildlife area's line: each such stretch is Dawson's call. Anything else moves: push nothing, ask Dawson.
   #1207: show Dawson the Kootenay Canal's lines of the diff, and whether Rover and Bird Creeks change, and WAIT for his word before step 9.
7. The looks on `git show origin/notes:mac-build-looks.md` and `git show origin/notes:mac-after-build.md`, and tickets/T1800-files/mac-checks.md (#1224, long: it has more STOPS). Then, on that build: `--with-data` and `-m slow` tests; the answers diff (Robb Lake releases bull trout Aug 15 to Oct 15); one marsh's
   card and map. #1135: `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json`. #1181:
   `.venv/bin/python -m pipeline.regs.local_closures --outside <bundle.sqlite>`, and the salmon size gate passes.
   T1940: `.venv/bin/python -m pytest -q -m needs_bundle pipeline/tests/test_phase3_rulings.py`, and `.venv/bin/python -m pipeline.regs.classified_waters --check` ends "B.C.'s own list (current to December 22, 2026) agrees".
   T1647, looks: Kamloops 1 (new tint and name); Deadman River (has the tag now); Haida Gwaii (two tints and names lie over each other: right); Tla'amin land (still no tint: right); one credit line says "No-access land and treaty land (OpenStreetMap)". It moves no fishing rule in the binding diff.
   T1793: in app/, `RELEASE_DIR=<the new release> pnpm exec vitest run tools/both-answers.test.ts`.
   T1871: `scripts/heavy.sh trout-refresh 50 -- scripts/trout-refresh.sh --release <the side release of step 5>` (no LLM parser in it), and commit the trout fixture it writes.
8. Something is wrong with one of them: it is fixed on its OWN branch, that is merged into data/1-1-0, and you build again. Or make the
   branch again without it, and build again.
9. Clean: run the check at the start of step 5 again. It prints nothing: merge main in (app changes only). It prints a file: ask the cloud before you merge main, it can make the atlas old. Push `data/1-1-0` and open it as the ONE pull request that merges, then `scripts/before_pr.sh --enqueue` on it. Do not arm the others: the
   queue makes a merge commit, so GitHub marks each of them merged. What lands is then what was built.
10. After the merge, on main, promote the atlas that was built. No second atlas build:
    `.venv/bin/python -m pipeline.atlas.inputs --build data/generated/side/next/atlas/full_next` must say it "is current". Then
    `.venv/bin/python -m pipeline.atlas.promote data/generated/side/next/atlas/full_next --dry-run`, read it, then the same without `--dry-run`.
    If the first command says it NEEDS REBUILDING (main moved in between): build the atlas again on main.
11. BEFORE THE FIRST UPLOAD of the new data to staging (`deploy/staging/upload.sh`, also when the rc command runs it): look on GitHub that `feeds-runtiming.yml` ran once by hand from main and was
    green, with `upload` on and `allow_shrink` = "T1859: small ponds and creeks no longer count as spawning places". `gh run list --workflow feeds-runtiming.yml --limit 10`. No such run: STOP and ask Dawson, he starts it.
    Without it upload.sh stops: painted sections fall from about 433,000 to about 100,000, and its own job refuses a fall of more than 10 percent.
12. THE WEBSITE OF 1.1.0 is built only from a commit that holds #1388 (T1987): this branch and main hold it since 12-26. Ask Dawson, then merge main into release/1.1.0 (part 2 of tickets/T1606-files/plan-1-1-0.md: five files clash, main's side is right in all five) and make rc.2 with the new data. Main is merged in once more for rc.3, after depth charts and stocked lakes work on staging. (#1247, on staging: the feeds worker goes before the data, the day in `live` of dfo_salmon/notices.json and a sync after. In PRODUCTION: fill the `live` day only once a feeds worker that holds 5cfe4ceed is live there; 1.1.0's worker does). Until then nothing
    lands on main that 1.1.0 must not have: Dependabot, #1209 (that one waits for v1.1.0). Code structure fixes 1, 2 and 5 may go in now (Dawson, 12-24: "Yes we should add it").
    #1315 (T1872, a notice the book already holds is not shown), once merged, with this release: `.venv/bin/python -m pipeline.regs.inseason.resolve`, then `.venv/bin/python -m pipeline.regs.inseason.publish`.
    Both only write files on the Mac. Staging gets the file with the sync; the production sync is Dawson's.
