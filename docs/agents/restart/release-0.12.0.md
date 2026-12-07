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
   files, one review round each, then `scripts/before_pr.sh --enqueue` (AGENTS W47; never `gh pr merge --auto`).
   No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-07 07:45 UTC, after the fourth 12-06 chat)
- Merged: #663 (T1418 layout C), #664, #666 (T1418 Report chips grow to 2x), #667 (T1450 emulator sync and
  power-off, T1451 Help read through Maestro), #668 (T1436: not a bug in the app; the test's own taps hit a leftover
  search list; `layers-tap` walks added).
- #671 T1418 land notes scroll past 1.3x (his pick, "keep today but the land notes scroll"): in
  `before_pr.sh --enqueue` from wt-T1418-land-notes. If it is not merged, read its log, rerun on a load flake. When
  merged, remove wt-T1418-land-notes and wt-restart-1207. Branch mock/T1418-rules-header stays local, never merged.
- Gates fail on vitest render timeouts when the 1-minute load is over about 16: start `before_pr.sh` below that.
- Noted, not fixed: iOS `toMap` may hit the same hidden-tab-bar fault (T1436 ticket); session.sh INT/TERM traps do
  not exit (T1450 ticket).

## For the owner (to ask)
- Small maps (gauge, facts): scale, attribution and watermark "done proper" (his words). The scale is absent (T1297
  his choice), so pictures of a scale on the small maps first, plus a gauge-map device shot, when a phone is free.
- A7, his: deploy the feeds worker to production (T1374 Owner block).
- Open offer: a throwaway second emulator so two phone jobs run at once (costs one Mapbox user).

## Next, in order
1. Land #671; ask the small-map question (pictures first).
2. T1449 ring follow-ups; T1421 store shots from the phones.
3. T1411 steps 4-6 (map speed incl. tile-size chain T1438-T1448 pick D; small UI; tooling, feeds worker, web).
4. Step 7 T1191 naming with T1425 (a data build, diff to owner), after T1196.
5. At the cut (owner's): release phone pass (T1073, T1196, T1338, T1354, T1317); release step 5 regs fixtures;
   T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
