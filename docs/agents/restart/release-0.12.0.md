# Restart: the 0.12.0 release (T1411)

The owner (2026-12-04): "we want the plan for what goes into 0.12 with the priority (mapbox switch + satellite
corridor stuff next) then etc etc this will ha[pen in the new repo". The plan and its order are ticket T1411; this
page says where to work and how to start.

## Where
- The new clone `~/dev/personal/canifishthis` (the same GitHub repo, `canifishthis/canifishthis`). The T1333 chat
  ended 2026-12-04; its main checkout stays on main: start every lane in a worktree off a fresh `origin/main`.
- A fresh worktree: `pnpm -C app install --frozen-lockfile --prefer-offline`, link `.venv` and `cache/maplibre` to the
  clone's (memory "worktree gate setup"), `git config core.hooksPath .githooks`. Run Python with `env -u VIRTUAL_ENV`
  so the old checkout's venv is not picked up.
- Push: the clone's `core.sshCommand` already names the personal key; elsewhere set `GIT_SSH_COMMAND="ssh -i
  ~/.ssh/id_ed25519_personal -o ServerAliveInterval=30"`. Push a new `tickets/ids` claim at once (two chats raced
  for T1402).

## Start
1. Read `AGENTS.md`, `CLAUDE.md`, then T1411 whole.
2. Map lanes: `docs/agents/restart/map-engine.md` and `docs/app-integration/T1155-files/head-to-head.md`. Lanes in
   worktrees, 3-4 at once on disjoint files. One review round per lane, the gate, `gh pr merge --merge --auto`
   (AGENTS W47). No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-04 23:45, handover from the first 0.12 chat)
- Merged: #592 taps fixtures, #593 corridors proposal first, #594 T1414 pins, #595, #597 step 1 Mapbox on the
  phones, #598 + #599 the speed audit (T1416) and the owner's pick C.
- Merging on their own (auto-merge set): #596 T1414 tests (the re-cut fixtures were taken out: release step 5 re-cuts
  them on the candidate); #600 the Mapbox wordmark bottom left, "Improve this map", the tester email (reviewed: MERGE);
  #601 + #602 new tickets T1417-T1421. If one goes red or conflicts, fix it in a worktree; do not redo it.
- T1382 (source publisher folders): its lane ran in `~/dev/personal/wt-T1382` (branch `feat/T1382-move` ->
  `feat/T1382-source-publisher-folders`). It moved the files in the main checkout's `data/source`, and its undo list is
  `/private/tmp/claude-502/s/298831540972/scratchpad/moves.tsv`. Its side build ran under heavy.sh (started 22:31; log
  `.../scratchpad/side-build.log`). The lane opens the PR itself, NOT enqueued, with its report (parity numbers, undo)
  in the description. The next chat runs one independent Opus review, then enqueues. If no PR shows by ~01:00, read
  the worktree and log before doing anything. Never redo the move, never remove wt-T1382 or delete the undo list.
- Worktrees to remove after their PR merges: `wt-T1414-tests` (#596), `wt-T1411-mapbox` (#600), `wt-intake`
  (#601-#603), `wt-T1382`.

## Next, in order
1. T1416 option C (the owner picked it 2026-12-04; `tickets/T1416-files/audit.md`): A quick wins, B PR-first
   (before_pr beside CI, enqueue on PASS), C the lighter merge queue. One PR each; B and C each add their line to
   AGENTS W47 (his pick is the go-ahead). Goal: a code PR from 37-52 min to under 20.
2. Then the 0.12 lanes from T1411: step 2 corridors as a PROPOSAL with pictures first; T1417 (iOS "min-max" badges),
   T1419 (Info map pan scrolls the page), T1420 (credits beside the logo, proposal first) as `ui` lanes, both engines;
   T1418 (largest text pass); T1421 (store shots with the Mapbox credits, after T1420); crashes, map speed, tooling;
   T1191 naming (with the region-boundary-in-brackets labels, owner 12-04).
3. At the cut (owner's): release step 5 re-cuts the regs fixtures; T1414's "At the 0.12.0 cut" list; check the Fort
   Nelson ~70 m move and the steelhead (+10/-2) in the binding diff.

## Rules from this chat
- Mapbox: the AVD `n1_pixel_mapbox` only, `install -r` only, never uninstall or `pm clear`, never
  TESTBED_MAPBOX_NEW_USER without his yes (monthly users stayed at 10). The token is never printed.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

## Owner steps
- T1378: satellite on every map, one whole-options question before that UI is built.
- The wordmark: picked B (bottom left), at the SDK size (Mapbox forbids restyling); shown 12-04.
- Step 2 corridors proposal; T1420 credits proposal: pictures, whole options.
- T1191 (step 7, the naming model): a data build, so a binding diff for him before the cut.
- T1373 (the 0.11.0 phone pass) and T1351 (large text, the map lock) are still his.
