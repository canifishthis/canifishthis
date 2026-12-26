# T1606: the order of the one data build (for 1.1.0)

**Build first, then merge. Never the other way.** The build waits until every pull request below is READY. Not one of them merges, or
is put in the queue, before the build is clean: each says "before merge" in its own Mac test. The commands and what to look at stay on
the Mac's page, `mac-data-build.md` on the `notes` branch. This page is the order. It is Claude's; no step needs a new decision.

READY means: the code is written, its second review is done, `ci ok` is green on its last commit, main is merged in by its own thread, and
it waits for no answer from the owner.

**December 24, night:** everything is joined ([data-join.md](data-join.md) is the newest list). So the cloud did steps 1 and 2: the Mac starts at 3.

**First, on the Mac (T1939):** `PYTHONPATH=. .venv/bin/python data/fetch_data.py --layers fish_observations`. The build
needs its new column, and stops without it. Then check the row count (382,527 before; far fewer: stop), ask Dawson (the pin uploads about 134 MB), pin it by
`docs/runbooks/refresh-sources.md`, and commit `pins.json` with the file's `.source.json`. Never build on the unpinned file.

**Then, right before the build (T1686, T1827; found by the bug hunt, December 25):** make the past water levels again, or the side build runs for hours and stops at its
end with "side clim.json differs from the live one". On the branch, on the same day as the build:
`cp data/generated/gauges/feeds/clim.json data/generated/clim.before-1-1-0.json` (not in the feeds folder: an upload would take it along), then
`.venv/bin/python -m pipeline.gauges.feed.climatology --out data/generated/gauges/feeds/clim.json`. That stop came already? Run these two, then the build line WITHOUT `--atlas`.

1. **Ready, in this order:** #1135, #1141, #1224 (it holds #1220), #1207, #1247 (T1645 step 2), #1275 (T1686 and three more
   fixes; run the query in its ticket on today's bundle before the build), #1256 (T1675, T1657, T1751), #1255 (T1676, T1752), #1181 (T1720 and T1722), #1233 (the city rows he
   accepted), #1264 (T1832, Frog, Katherine, Redfern and two Squirrel Lakes), #1268 (T1753, T1754, T1755), then two branches
   with no pull request yet: `fix/T1759-river-parts-in-order` (T1759, T1870) and, on top of it, `fix/T1871-inches` (T1871, only after the
   owner's look at its list). What must be in: #1135, #1181 and #1233. The others go without if they are late. T1648 (lake depths, on top
   of #1275) stays out until he says yes; then it goes last.
   T1647 rides too (#1260, his pick "federal", December 23): all 1,602 reserves from the federal map. Its file is pinned (December 25) and it is
   on the data branch. New atlas and tiles. The access tag check expects 1,080 to 1,320 parts with the reserve tag (an estimate) and may stop at the
   release step, after the atlas: the number it prints goes to the cloud, the measured count goes into `SHEET`, and only the later steps run again.
2. **All joined at once, December 24 (a trial, nothing kept): far more files clash than two at a time.** 32 besides the mini release,
   most at #1181, #1233, #1255, #1260 and #1268, some in code (`salmon.ts`, `words.ts`, `KeepTab.tsx`, `area_splits.py`, `cache.py`,
   `gear.py`). So (Claude's proposal) the cloud joins them when the list is closed, runs the tests that need no data, and gives the Mac the
   finished branch on GitHub ([data-join.md](data-join.md)). The Mac then starts at step 3. The rest of this step is for whoever joins them.
   **One branch, `data/1-1-0`:** origin/main, then merge them (merge commits, no squash) in the order of step 1, #1181 before #1233 (it is built on #1181).
   Expected clashes (tried in the cloud, December 22, with the six that are on GitHub): #1141, #1181, #1224, #1233, #1256 and #1268 each cut the mini release again
   (`app/packages/data/dev/mini-release`). Do not pick a side: cut it once more on this branch after the last merge. In
   `tickets/T1600-files/cloud-mac-checks.md` keep the lines of both, and in `RULINGS.md` both sides. POLICY_VERSION is #1255's 61, over #1141's 60. A clash in a generated file is never settled by hand.
   #1264 clashes in two more files (tried December 23): `name_variants.json` with #1233 (both add new entries at the end: keep all, each lake
   its own entry) and `BOOK-QUESTIONS.md` with #1224 (keep #1224's lines, but the questions on Frog and Redfern Lake go: both are answered).
   #1268's new lakes are 28 and 29 in `added_lakes.geojson` (since ac41f1e62; before, they shared 26 and 27 with #1233's city lakes). After the
   last merge check that 26, 27, 28 and 29 each stand there once. Its other clashes: `cuts.json`, take
   the new entry of #1141 and #1224; `RULINGS.md`, both rows; `place/facts.py` with #1181, take #1268's code and keep both tests
   (#1181's tests pass on it); `name_variants.json`, keep all entries.
   A clash in any other file: stop and tell the cloud. After the last merge run the generators again, and read their diff:
   `python -m pipeline.runtiming.parse` if #1271 is on main (not the LLM parser; it needs `run-timing.html`, which #1254 takes out of git:
   put it back in its place on the Mac first) and commit `timing.json`;
   `python -m pipeline.tools.mini_release --write` then `--check`; `python -m pipeline.deliver.answers.model`;
   `python -m pipeline.tools.emit.pack`, `emit.notice` and `emit.sources`; in `app/`: `pnpm style:build`, then
   `STYLE_GOLDEN=write pnpm exec vitest run tools/style-golden.test.ts`. Then the full suites: each was only tested alone.
3. **Build it beside the live one**, atlas and tiles too, and run the checks: binding diff, answers diff, `--with-data` and slow tests.
   #1207 moves 144 ponds: the owner sees the Kootenay Canal's lines of the binding diff before the build is used. With T1871, run
   `scripts/trout-refresh.sh --release <the side release>` after the build.
   Every water that moved must be in one of the pull requests' lines. The area-edge gate may stop on creeks along a wildlife area's line:
   each such stretch is the owner's call.
4. **Something is wrong with one of them:** fix it on its own branch, merge that into `data/1-1-0`, build again. Or leave it out: make the
   branch again without it and build again.
5. **Clean: `data/1-1-0` is pushed and becomes the ONE pull request that merges.** Never merge the others one by one: each would clash
   in the mini release and need its checks again, and what lands would not be what was built. It holds their commits, so with a merge
   commit GitHub marks each of them merged.
6. **Promote the atlas that was built, do not build a second one:** after the merge, on main,
   `python -m pipeline.atlas.inputs --build data/generated/side/next/atlas/full_next` must say it "is current". Then
   `python -m pipeline.atlas.promote <that folder> --dry-run`, read it, then without `--dry-run`. If the first command says
   it needs rebuilding, build the atlas again on main.
   It also reads code files, packages and config: so no other atlas code lands on main between the build and the merge.
7. **Main goes into `release/1.1.0` a second and last time** (rc.2 went out without the data), then rc.3. So until this step nothing
   lands on main that 1.1.0 must not have: Dependabot, #1209 (that one waits for `v1.1.0`).
8. **Shipping order, because of #1247,** on staging for rc.3 and again in production: the feeds worker that holds it, then the data release,
   then that release's day in `live`, at the top of `data/curated/dfo_salmon/notices.json`, once for each of the two places, and a sync.
   **In production fill `live` only when a feeds worker that holds 5cfe4ceed (#1247) is live there:** an older one ends the only closure warning of phones on 1.0.0 after 30 days (bug hunt r105).
   If the worker that goes to production by December 31 does not hold #1247 yet, the worker is deployed once more before the data.

9. **Before the first upload of the new data to staging (T1859, T1939):** the run timing job `feeds-runtiming.yml` must have run once by hand from main
   with `upload` on and `allow_shrink` = "T1859: small ponds and creeks no longer count as spawning places". Dawson starts it (asked in the map
   and gauges thread). Painted sections fall from about 433,000 to about 100,000, and `deploy/staging/upload.sh` starts the same job without that
   reason: it would refuse, and the upload would stop. Check on GitHub that his run was green, before `upload.sh`.

The Mac's own page with every command: `mac-build-steps.md` on the `notes` branch.
