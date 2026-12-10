# Restart: the 0.12.0 release (T1411: the plan and its order; this page says where to work and how to start)

## Where
- `~/dev/personal/canifishthis` (repo `canifishthis/canifishthis`); its main checkout stays on main: every lane in a
  worktree off a fresh `origin/main`, then `scripts/worktree-setup.sh` once inside it (links the clone's `.venv` and
  the feeds run tokens, runs the pnpm install, sets the hooks; run it again any time, it changes nothing); Python with
  `env -u VIRTUAL_ENV`.
- Push: the clone's `core.sshCommand` names the personal key. Push a new `tickets/ids` claim at once.

## Start
1. Read `AGENTS.md`, `CLAUDE.md`, then T1411 whole.
2. Map lanes: `docs/agents/restart/map-engine.md`. Lanes as the `ui` agent type in worktrees, 3-4 at once on disjoint
   files, a review round only if sensitive or large (W69), then `scripts/before_pr.sh --enqueue` (AGENTS W47; never `gh pr merge --auto`).
   No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-07 ~16:10 Pacific, after the third 12-07 chat)
- Merged: #685, #687-#693 (#692 T1266 A, #693 T1292 Help A); worktrees removed. #689 proof: T1377 DONE, T1111 iOS
  pull by hand left. Not proven: T1066's workflow edits in Actions.
- Gating when written: T1459 (ReelRegs; wt-reelregs) and T1460 (wt-z19: a z19 Esri 404 has no CORS header; the probe
  now decides, so the web's satellite stays on; owner pick A). Not queued: `gh pr create` if none, then before_pr
  --enqueue from its worktree at load under 16. Merged: remove worktree + branch.
- Step 5 lanes (their reports went to the ended chat: read the branch and the tickets):
  - #695 wt-s5-regs, feat/T797-T1075-T1407-regs-page. T1075 reviewed correct. Sent back: T797 E5 (others.ts:118-123)
    names the other fish when a size group holds more than the row's fish, and words or refuses `not_counting` /
    `then[].species` (W46); KeepBlocks.tsx:453 marginTop 2; T1407 owner A (recorded): a two-region row's line 1 is
    "On this lake: up to 10 kokanee a day." ("On this water: ..." when not a lake), lines 2-3 stay, one-region rows
    keep the three lines. Check whether those commits landed; finish what is missing, re-review only the new commits.
  - #694 wt-s5-sources, feat/T1380-T1100-sources. Review said not ready; sent back: publisher heading as in the picked
    picture `step5-a/T1380-sources-A.png` (larger heading with a rule, not SectionHead caps); heading words a plain
    publisher name (no "©", no citation); licence holders of pmtiles, @protomaps/basemaps, expo-in-app-updates from
    their upstream LICENSE; plain `<` sort in build-notices.mjs; one BREAK_ANYWHERE; licence names in plain words;
    the branch may carry pullRefresh.* from another ticket (rebase). Open: the Synopsis highlight box (pipeline), T1100
    item 3 (website page). Ask the owner whether composed MIT/BSD texts for those three packages are enough.
  - wt-s5-spot, feat/T1379-T1403-spot-page (T1379 A ring follows the tap; T1403 item 4 A one unit on depth lines): 2
    commits, no PR yet; was building on iOS (heavy-job-2.lock). Finish, PR.
  - Each lane: an independent review only if sensitive or large (W69), then before_pr --enqueue (the chat runs it).

## For the owner (to ask)
- His: T1421 upload (`appstore-screenshots-push.py` --check, --commit); A7 feeds worker to prod (T1374).
- Help: ZOOM_LINE is wrong on wide web windows (always zoom buttons). Retake its stale web "after" pictures.
- #694: are the composed MIT / BSD-3 licence texts enough for the three packages that ship no licence file?

## Next, in order
1. Land T1459, T1460, then #695, #694 and the spot page PR (above). Phone pictures of the step 5 looks, one batch.
2. T1458 pictures (units chosen on first open), T1303 pictures (device measure + a waiting colour); owner's pick.
3. Then the batches of T1411 "Scope split" (owner 12-07): each lane's brief, folders, gates and the no-PR handoff
   (branch `b012/<n>-<slug>` + its `state-b<n>.md`) are in `tickets/T1411-files/batches.md`. One PR per batch.
4. Moved to 0.12.1, first T1493 (a faster dev loop, owner 12-09), then: flaky tests, T1376 pan lag + T1154 bench, T1386, T1164, medium tooling (T1166, T558, T1455 ...).
5. Step 7 T1191 naming with T1425 (a data build, diff to owner), after T1196; T1457 and T797 E6 ride a data build.
   At the cut (owner's): phone pass (T1073, T1196, T1338, T1354, T1317); step 5 regs fixtures; T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Second Android emulator (owner 12-07): `n1_pixel_b`, `TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584`, lock
  `$HOME/.claude/heavy-job-4.lock`; its first install is a logged new user.
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.
- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
