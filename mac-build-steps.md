# mac-build-steps: the one data build for 1.1.0, step by step (cloud, updated 2026-12-25 05:15Z; goes with mac-data-build.md)
BUILD FIRST, THEN MERGE. Not one pull request of the list is armed or merged before the build is clean. STOP: do not start before Dawson says so in the Mac chat.
What each pull request changes, and what to look at: `git show origin/notes:mac-data-build.md`. Heavy jobs one at a time (scripts/heavy.sh).
READY means: code written, second review done, `ci ok` green on its last commit, main merged in by its own thread, no answer from Dawson open.

1. All ready? In this order: #1135, #1141, #1224 (holds #1220), #1207, #1247 (T1645 step 2), #1275 (T1686 and T1848), #1256 (T1675, T1657, T1751), #1255 (T1676, T1752), #1181 (T1720 and T1722),
   #1233 (built on #1181, so after it; only the city rows Dawson accepted), #1264 (T1832, Frog, Katherine, Redfern and Squirrel Lakes; if ready), and last #1268 (T1753 to T1755; if ready;
   at ac41f1e62 or newer: older ones reuse #1233's lake numbers), then T1759 (with T1870) and T1871. T1874 and T1876 are joined too. Must be in: #1135, #1181, #1233.
   Rides only if ready: #1260 (T1647, all 1,602 reserves from the federal map; atlas and tiles), after #1255 and before #1181. Its source file is job 9 in part B.
   A late one of the others is left out. Already in main before the build, and so in the joined branch: #1299 (T1839). Check it: `gh pr view 1299 --json state` says MERGED.
2. DO NOT JOIN THE BRANCHES YOURSELF. The cloud joins them, settles every clash and makes the generated files again (they clash in 32 files). WAIT until this line names the
   finished branch on GitHub and its commit. NOT READY YET, one thing still goes in: T1923, the "Also called ..." names (Dawson, 12-24: "No we want it in 1.1.0").
   In already, besides step 1's list: T1648, T1688, T1857, T1858, T1869, T1880, T1881, T1883 to T1885, T1887, T1888, T1901, T1913, T1921, T1930 (the shallow part of lakes), T1931 (lake names for stocked lakes), T1940 to T1942 (where a creek's class comes from).
   When it is named: `git fetch origin`, switch to `data/1-1-0` made from that commit, and check that it holds what step 1 names.
3. Only what the cloud cannot do, because it needs the Mac's data (`P=.venv/bin/python`):
   - `$P -m pipeline.tools.mini_release --check` passes.
   - If #1271 is merged: `$P -m pipeline.runtiming.parse` (seconds; it is NOT the LLM parser) so run peaks and dates agree, and commit timing.json by its path. It reads
     data/source/psf/run_timing/run-timing.html, which T1831 takes out of git: the copy must be back in its place first.
   - #1275: run the query in tickets/T1848-next-data-build-two.md on the bundle there is now. It finds two waters that flow into each other, where the build would stop late.
     Expect only Meadow Creek and its Diversion. Any other pair: tell the cloud before you build.
   - #1339 (T1939), if the joined branch holds it: get the Province's fish records again, with a new column; the build stops without it: `PYTHONPATH=. $P data/fetch_data.py --layers fish_observations`.
     The file is then not the pinned one (`$P -m pipeline.tools.source_pins check` lists it; 382,527 rows before: far fewer now, stop). Pinning uploads about 134 MB: ask Dawson first, then docs/runbooks/refresh-sources.md, and commit pins.json. Never build on the unpinned file.
4. `scripts/fast-fail.sh`, then the full suites, Python and app: each pull request was only tested alone.
5. Build beside the live one, atlas and tiles too:
   `scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next --atlas`
   ONE STOP IS EXPECTED (T1940): the bundle check stops on two pins that are 0 today, the walks above Deena Creek and the Thompson River. Run
   `.venv/bin/python -m pipeline.regs.classified_waters --write-pins <bundle.sqlite>` and READ the diff: only counts of creeks that B.C.'s law adds may move, and `to_cut` becomes empty (T1876).
   Then commit it and go on. A drop to 0 for any other river is a fault: stop, tell the cloud. A stop for any other reason: the same.
6. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full <the run in data/generated/side/next/reaches/>`.
   Read it against the expected changes of ALL joined pull requests together: each list was written for its own branch alone, and one water can move for two reasons.
   Every water that moved must be in one of the pull requests' Lines. #1141: the log says "marshes read as lakes (P9): N", 45 plus the
   Okanagan oxbows. T1645: both new cuts on the Silver Salmon River are placed. #1181: the area-edge gate may stop on creeks along a
   wildlife area's line: each such stretch is Dawson's call. Anything else moves: push nothing, ask Dawson.
   #1207: show Dawson the Kootenay Canal's lines of the diff, and whether Rover and Bird Creeks change, and WAIT for his word before step 9.
7. The looks on `git show origin/notes:mac-build-looks.md` and at the end of `git show origin/notes:mac-after-build.md` (T1940). Then, on that build: `--with-data` and `-m slow` tests; the answers diff (Robb Lake releases bull trout Aug 15 to Oct 15); one marsh's
   card and map. #1135: `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json`. #1181:
   `.venv/bin/python -m pipeline.regs.local_closures --outside <bundle.sqlite>`, and the salmon size gate passes.
   #1260: read the reserve count the access tags check prints, write it into SHEET in pipeline/deliver/answers/access/check.py, commit; look at Kamloops 1,
   Skeetchestn and Skidegate 1 on the map. About 1,130 waters carry the reserve tag (860 before); the 32 that lose it are named in its ticket.
   T1940: `.venv/bin/python -m pytest -q -m needs_bundle pipeline/tests/test_phase3_rulings.py`, and `.venv/bin/python -m pipeline.regs.classified_waters --check` ends "B.C.'s own list (current to December 22, 2026) agrees".
   T1871: `scripts/heavy.sh trout-refresh 50 -- scripts/trout-refresh.sh --release <the side release of step 5>` (no LLM parser in it), and commit the trout fixture it writes.
8. Something is wrong with one of them: it is fixed on its OWN branch, that is merged into data/1-1-0, and you build again. Or make the
   branch again without it, and build again.
9. Clean: push `data/1-1-0` and open it as the ONE pull request that merges, then `scripts/before_pr.sh --enqueue` on it. Do not arm the others: the
   queue makes a merge commit, so GitHub marks each of them merged. What lands is then what was built.
10. After the merge, on main, promote the atlas that was built. No second atlas build:
    `.venv/bin/python -m pipeline.atlas.inputs --build data/generated/side/next/atlas/full_next` must say it "is current". Then
    `.venv/bin/python -m pipeline.atlas.promote data/generated/side/next/atlas/full_next --dry-run`, read it, then the same without `--dry-run`.
    If the first command says it NEEDS REBUILDING (main moved in between): build the atlas again on main.
11. BEFORE THE FIRST UPLOAD of the new data to staging (`deploy/staging/upload.sh`, also when the rc command runs it): look on GitHub that `feeds-runtiming.yml` ran once by hand from main and was
    green, with `upload` on and `allow_shrink` = "T1859: small ponds and creeks no longer count as spawning places". `gh run list --workflow feeds-runtiming.yml --limit 10`. No such run: STOP and ask Dawson, he starts it.
    Without it upload.sh stops: painted sections fall from about 433,000 to about 100,000, and its own job refuses a fall of more than 10 percent.
12. Ask Dawson, then merge main into release/1.1.0 (part 2 of the plan) and make rc.2 with the new data. Main is merged in once more for rc.3, after depth charts and stocked lakes work on staging. (#1247: the feeds worker goes before the data, the day in `live` of dfo_salmon/notices.json and a sync after). Until then nothing
    lands on main that 1.1.0 must not have: Dependabot, #1209 (that one waits for v1.1.0). Code structure fixes 1, 2 and 5 may go in now (Dawson, 12-24: "Yes we should add it").
    #1315 (T1872, a notice the book already holds is not shown), once merged, with this release: `.venv/bin/python -m pipeline.regs.inseason.resolve`, then `.venv/bin/python -m pipeline.regs.inseason.publish`.
    Both only write files on the Mac. Staging gets the file with the sync; the production sync is Dawson's.
