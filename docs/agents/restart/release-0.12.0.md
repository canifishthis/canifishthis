# Restart: the 0.12.0 release (T1411: the plan and its order; this page says where to work and how to start)

## Where
- `~/dev/personal/canifishthis` (repo `canifishthis/canifishthis`); its main checkout stays on main: every lane in a
  worktree off a fresh `origin/main`, with `pnpm -C app install --frozen-lockfile --prefer-offline`, `.venv` linked
  to the clone's, `git config core.hooksPath .githooks`; Python with `env -u VIRTUAL_ENV`.
- Push: the clone's `core.sshCommand` names the personal key. Push a new `tickets/ids` claim at once.

## Start
1. Read `AGENTS.md`, `CLAUDE.md`, then T1411 whole.
2. Map lanes: `docs/agents/restart/map-engine.md`. Lanes as the `ui` agent type in worktrees, 3-4 at once on disjoint
   files, one review round each, then `scripts/before_pr.sh --enqueue` (AGENTS W47; never `gh pr merge --auto`).
   No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-07 03:50 UTC, after the third 12-06 chat)
- Merged 12-06: #649, #655, #656 (corridor rings, picker A), #660 (T1449 ring follow-ups filed), #661 (T1418 part 1),
  #662 (T1450, T1451 filed). His answers on #656 (card words kept; a saved lake's card shows only "Satellite saved")
  are in `tickets/T1411-files/corridors-picker-proposal.md`.
- #663 T1418 layout C (wt-T1418-layout): main merged in, his answers recorded; in `before_pr.sh --enqueue`. When it
  merges, remove wt-T1418-layout, wt-T1418-answers, wt-T1418-proof.
- Lanes started in the third chat (read the branch or PR before starting any again):
  - T1436 layers-sheet tap opens the water under it: ui, wt-T1436-layers-tap, fix/T1436-layers-tap.
  - T1450 (sync before the emulator kill in session.sh) + T1451 (Help never idle on Android): wt-T1450-T1451-testbed,
    fix/T1450-T1451-testbed.
  - T1418 Report chips grow to 2x (his answer, build) + Rules-tab header at 2x: pictures of 2-3 looks only, on
    mock/T1418-rules-header; nothing built until he picks. wt-T1418-rules-header, feat/T1418-rules-header-chips.
- Each lane: check its work and pictures, one independent review, `gh pr ready`, then `before_pr.sh --enqueue` (the
  chat runs it). The Rules header looks go to him as images, then a dialog.

## For the owner (to ask)
- T1418 Rules-tab header at 2x: the lane's sheet of looks.
- Small maps (gauge, facts): scale, attribution and watermark "done proper" (his words). The scale is absent (T1297
  his choice), so pictures of a scale on the small maps first, plus a gauge-map device shot, when a phone is free.
- A7, his: deploy the feeds worker to production (T1374 Owner block).

## Next, in order
1. Land #663 and the three lanes; ask the Rules header and small-map questions.
2. T1449 ring follow-ups; T1421 store shots from the phones.
3. T1411 steps 4-6 (map speed, small UI, tooling); step 7 T1191 naming with T1425 (a data build, diff to owner).
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
