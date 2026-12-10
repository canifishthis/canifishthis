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

## State (2026-12-09 ~18:40 MST)
- 0.12.0 cut; release/0.12.0 at 7cbd7de7f (#727 notes, #729 T1425 alike lines; #728 the same fix on main, gate
  stopped for speed, rerun after). The candidate release is on staging R2. Then: the staging site, the release rerun
  (smoke + rc tag, merge-back PR), Play internal (`--no-rc-check`, owner "build early, check after") + 16 KB checks
  into T1261. The 12-07 lanes (#694, #695, #700, T1459) all merged.

## For the owner (to ask)
- His: T1421 upload (`appstore-screenshots-push.py` --check, --commit); A7 feeds worker to prod (T1374).
- Help: ZOOM_LINE is wrong on wide web windows (always zoom buttons). Retake its stale web "after" pictures.

## Next, in order
1. The ship order below. 0.12.1 starts with T1493 (a fast, obvious path, owner 12-09), then T1494-T1503 (UI bugs the owner found on the 0.12.0 build), then: flaky tests, T1376 pan
   lag + T1154 bench, T1386, T1164, medium tooling (T1166, T558, T1455 ...). T1191 naming rides a data build.

## The ship order (owner 2026-12-09)
- Staging + Play internal of 0.12.0 (this chat), then the owner tests. Then, his words: "We will not be release 0.12
  to prod. We will wait for 0.12.1 fixes because there are a few too many UI bugs rn". So 0.12.0 never goes to prod;
  0.12.1 (T1493 first, then T1494-T1503) goes to prod web and Play/iOS closed/open after his word (A7 his).
- Store shots (T1421) are taken from 0.12.1, after T1497 moves the credits; the 0.12.0 Android set is "before" only.
- A new chat audits CI/CD and writes the plan (T1493).

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Second Android emulator (owner 12-07): `n1_pixel_b`, `TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584`, lock
  `$HOME/.claude/heavy-job-4.lock`; its first install is a logged new user.
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.
- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
