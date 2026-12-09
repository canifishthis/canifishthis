# Batch 6 state (b012/6-naming)

- Updated: 2026-12-09 10:34 MST
- 2026-12-09 (handover chat): #721 MERGED 2026-12-08 22:48 MST. Main merged into b6 (clean). Data builds run in the MAIN
  checkout, detached at this branch's head (the worktree has no data). Dry-run 1 (03:14-04:25) stopped 8 times:
  (a) answers refused the Similkameen ST trout row: the T883 check compared species literally; fixed 509398bda (engine
  `_covers`: size-free rainbow holds steelhead) + test; (b) fresh-copy: T1191's 0.11 test vs batch 4's tile-keys/1 (0.12.0
  on purpose): test leaves it out; (c) atlas stale since 12-04 (main's inputs only): `build --atlas --promote` rebuilt
  through heavy.sh; (d) fast-fail vitest + 84 candidate failures: main checkout lacked polygon-clipping (pnpm install
  done) and the candidate was the old 12-04 r-b2770f72b495; (e) no release/0.12.0 (expected before the cut).
  Dry-run 2 (09:09-10:03): build OK, candidate r-5fdc1a49235d. Owner 2026-12-09: size gate "A: raise gate" (O11,
  T1472). Shown: binding diff (377 rules; 170 re-cut only, 207 on 20 gained / 7 lost lines, all main's atlas inputs +
  T1437 Newport Creek), E6 in the build, names (229 part names, 1,179 subtitles, 1 water name; dump tool in the chat's
  scratchpad: zz-names-dump.test.ts, never committed), side_why 7. Owner: "Within" wording as built + T1473; binding
  diff "B: maps of the big ones first" (Cheslatta, Rainbow, West Road, Liard) -> ask again before --accept-diff.
  Maps shown (T1474-files): West Road right; Cheslatta, Rainbow, Liard pieces, an R2 tributary wrongly get a
  neighbour's base rules. Owner: "Ship and ticket this for 0.12.1 ..." -> T1474; the binding diff is ACCEPTED for
  0.12.0 (the real staging run takes --accept-diff on the diff it writes).
- 2026-12-09 10:30 HANDOVER (this chat is long). Branch b012/6-naming is 107 commits ahead of origin (main merged in + 13 of its own), NOT pushed (push
  once, at the end). Main checkout ~/dev/personal/canifishthis is DETACHED at 52179b145 (an older b6 head) for the data
  builds: `git switch --detach b012/6-naming` before the next build; `git switch main` when batch 6 is done. Candidate
  on disk: r-5fdc1a49235d (data/release/CANDIDATE; LATEST stays r-cb33c6f1a341); the atlas was promoted 12-09.
  Fixed since dry-run 2 (needs the next dry-run to show): the doubled "(Region N boundary)" (27d1c3d0f).
  LEFT, in order:
  1. 21 app failures on the candidate (reports: data/generated/release/checks/r-5fdc1a49235d/tests/app.json):
     a. batch 4 keyed tiles: release-boot ("tile" fetched at open), release-budget x2 ("tile-keys" + "paint" at cold
        open), store.release (tile id pin d196885c... vs deb54c0d...): read T1446, intended -> update; else fix.
     b. names moved by T1191 (check each new string reads right, then update): stretch-names x2, seo/t1140.release x2,
        waterGroup.fixture (Chilliwack), ui waterMap x2, StepInPlace.shell (Skeena), WaterMapView ("Inside Skeena River
        Eco Reserve" is right now), Edges (label slot), sourceLine.fixture (glenn pins), regs-text-scale snapshot.
     c. likely defects: part-end-proof ("gnis:8634 part 5 has no place facts": the mutant needs place facts),
        release-tributary-lines (tagOf on null), twoRegions.fixture x2 ("gnis:26104 has 0 parts from region_line:5 to
        region_line:7A" in fixture release r-b9041ff01e9e: West Road's ends moved with the atlas; see T1474).
     d. check-size: one exception-map entry no longer needed.
  2. 11 golden pages change (list in the dry-run log; token f06c4369f58c will change after fixes): read each diff;
     only names/E6/decided steps may move; the real run takes --accept-fixtures <token>.
  3. pipeline data tier rc=1: data/generated/release/checks/r-5fdc1a49235d/tests/pipeline-data-tier.log.
  4. fast-fail alone (dry-run 2's vitest step timed out under load: 1,230 s vs 96 s alone at 04:33).
  5. Dry-run 3 (same command; deliver reruns ~20 min, atlas/reach/tiles cached), until only "no release/0.12.0" and
     the accepted binding diff are left. Show the owner the 66 fixed names if he asks.
  6. Self-check (W46), delete this file in the last commit (and names-dump.test.ts.txt), ONE push, before_pr.sh
     --enqueue; report; then the cut command, staging, internal tracks, phone pass as above.
  Names tool: tickets/T1411-files/names-dump.test.ts.txt -> copy as app/conformance/src/regs/zz-names-dump.test.ts
  (never commit it), run with NAMES_REL/NAMES_ITEMS/NAMES_OUT; "before" uses worktree ~/dev/personal/wt-names-011
  (v0.11.0, remove when done). Before dump + the change list from this chat were in its scratchpad (may be gone).
  Defects to fix: doubled "(Region N boundary)" in 66 part names; Will Creek "km 17.6 -> km 17.6". Then 23 candidate
  app failures, 11 golden pages, pipeline data tier, fast-fail rerun alone.
- Taken by: Claude (finishing chat, 2026-12-09 10:34); before: the handover chat (10:30); before that: the batch 4 chat handed this to a new chat (owner 22:00, "start a new chat to finish everything
  out"). PR #709 is draft, pushed, CI 29/29 green (16:20).
- Batch 4: PR #721 (b012/4-tiles), in the merge queue since 22:45 at c082b8cfa (main merged in: the feedback log
  took main's rows plus batch 4's F79-F85). Push check 13/13, before_pr PASS, independent review no defect. Watch it
  merge (`gh pr view 721`) and tell the owner. If the queue drops it: fix in ~/dev/personal/wt-b012-4, push (first
  `gh pr merge 721 --disable-auto`; the hook refuses a push while it is armed), wait until `gh pr view 721 --json
  headRefOid` shows the new head, then `scripts/before_pr.sh --enqueue`. One flake seen: WaterMapSplit.shell.test
  "regs fixture holds 0 releases" under load, the folder untouched; a rerun passed.
- Owner decisions 2026-12-08 evening (recorded in T1446 ## Owner):
  - "merge both then cut and do test": batch 4 and batch 6 merge without more phone runs; every phone picture and
    proof moves to the 0.12.0 phone pass after the cut (T1438-T1440, T1444, T1446, T1447, T1470, T1427 each say so).
  - The staging detour is dropped. release/0.12.0 was pushed for it, then deleted by the owner (ruleset 27831606
    is active again). The cut makes it fresh from main.
  - 22:00 the owner asked this chat to take it "all the way to cut then do staging release and internal releases":
    the old "no rc tag, no uploads, no internal track in batch 6" is lifted. The order:
    1. batch 4 merges; 2. batch 6 as below (the stop to show him the binding diff, names, side_why stays);
    3. both on main: give the owner the cut command, he runs it and types the version
       (`.venv/bin/python -m pipeline release --cut --dry-run` first, then `--cut`; docs/runbooks/release.md);
    4. from release/0.12.0: staging data release (`pipeline release --staging ... --accept-basemap
       basemap-48cccbd0ef77`, stage 7 runs deploy/staging/upload.sh + the smoke), the staging site;
    5. Play internal + TestFlight internal (docs/runbooks/release-by-hand.md, secrets.md); Play closed and prod
       stay the owner's;
    6. the 0.12.0 phone pass: every ticket's "left (Claude)" pictures and proofs; the review's one note: the offline
       banner after going online then offline while the app is in the background (T1470).
- Known from tonight: data/generated/gauges/hydat_daily exists (made from data/source/eccc/hydat.sqlite3 + the
  staging feeds index; upload.sh needs it). app/tools/smoke-staging.mjs presses Facts (fixed in batch 4). `rtk git
  commit` prints "ok" when the commit-msg hook refused: check `git log`. Push check: no tippecanoe skips, ui-native
  may not import react-dom, IN REVIEW needs a non-Claude step, headers <= 100 chars.
- Left local, not in 0.12.0: b012/4-forest (T1443/T1445, 0.12.1): push when the queue is quiet. Remove the
  wt-b012-4-banner and wt-b012-4-scroll worktrees after #721 merges (check their status first).
- Done (first half): T1196 app half (its pipeline line stays OUT of 0.12.0's data); T1191 facts + composer + map
  names + page inputs; T1199 pick D; T1425 proposal; T883 rest. See each ticket.
- Done (second half, 2026-12-08):
  - Owner answers: T1425 B in `sameNameLines` (fe52e6f71; sameName gone; where B still reads alike, tellApart's km
    line); side_why a printed warning, the build goes on; T1199 D on a reserve "No fishing in <reserve>." (28ff5636b).
  - Shared-name lines for every screen (`sameNameOfIndex`, ui `useSameNameLine`), km spans so alike parts read apart
    on the map (b2e61e30d); SEO part names on the composer + banner-level T1199 test (28ff5636b); web titles on the
    composer (4fbb737e6).
  - UI lane (b012/6-ui, merged): P3 place chips after the access tags, subtitle on the composer, the T1425 line under
    the name and on search rows (5846fb5ca, 0707f980e). Web pictures; phone pictures wait for a release with the facts.
  - Licence list: the phones save satellite for offline (7b64098e8; NOTICE + sources.generated.ts regenerated).
  - Decisions recorded in T1191: no legacy projection (0.11 reads the old columns); AREA_SHORT and MOUTH_WORDS are
    live inputs of the new path (kept); REVIEWED_INSIDE goes when 0.11 is retired.
  - Riders (owner 2026-12-08): T797 E6 taken (977956692, curated cowichan_river.r8, rides this data build). T1457
    NOT taken: a new release column plus app placement on three platforms (M) would grow the PR past one review; its
    Status says it waits for the next data build after 0.12.0.
- Owner picks 2026-12-08 (recorded in T1425 / T1191): search row A, closed chip red frame A; both as built.
- Independent Opus review done 2026-12-08 13:30 MST: four fixes (stem-only km spans, Python same-name key = the app's
  searchKey, card hook keyed by release, SEO description says the line once); two left on purpose (T1191 Decisions).
- Review follow-up: CI pinned the trout fixture's release id in test_t1191_place_facts.py (test_test_anchors): found
  by its folder now. The b012/6-ui and b012/6-facts branches and the wt-b012-6-ui worktree are removed (in this branch).
- Batch 4 facts (from its chat, 16:50): tiles promoted locally in ~/dev/personal/canifishthis/data/generated/tiles:
  keyed atlas tile version 58f9ee22e5725ed1.06ae56442ec6 (needs app 0.12.0, MUST_KNOW); basemap basemap-48cccbd0ef77,
  so this release needs `--accept-basemap basemap-48cccbd0ef77` (T1448). Batch 4 pushes once, at PR time.
- Owed: the data build when batch 4 (b012/4-tiles) has merged: merge main (regenerate the mini release if it moves),
  then through scripts/heavy.sh `.venv/bin/python -m pipeline release --staging --dry-run --build --rehearse-follows
  --accept-basemap basemap-48cccbd0ef77` (builds and checks, uploads nothing; docs/runbooks/release.md), then show the owner the binding diff (with E6), before/after names (~4,200 subtitles, ~330 names) and
  the side_why warning list BEFORE the cut; check a 0.11.x app reads the built release; phone pictures on it. Then the
  self-check (W46), delete this file in the last commit, before_pr.sh --enqueue only if
  nothing new needs his pick.
- Not done on purpose: data build (batch 4 not merged), parser, staging, rc tag, uploads, enqueue. No release to the
  internal testing tracks in batch 6 (owner 2026-12-08: that comes later).
- Traps: the commit-msg hook fails silently under `rtk git commit` before `scripts/worktree-setup.sh`; the pre-push
  hook waits on a machine-wide lock (10-20 min; while batch 4's lanes push, a wait can run out with "nothing was checked": retry; under
  heavy load vitest can end in a worker RPC timeout with every test passing: load, retry) and fails if knip finds an export with no caller; a network drop after
  the checks loses the push: retry. The mini release is regenerated, never hand-merged
  (`python -m pipeline.tools.mini_release --write`); it moves whenever facts.py or main's data code does.
