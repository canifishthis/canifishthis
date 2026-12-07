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

## State (2026-12-07 17:10 UTC, after the first 12-07 chat)
- Merged: #671 (T1418 land notes scroll), #672, #673 (T1453 each pytest chunk its own `--basetemp`), #674 (T1448 a
  release refuses a changed basemap unless `--accept-basemap`), #675 (T1449 ring press targets wait out a camera
  move), #676 (T1435 done: owner "D: Keep today", small maps draw no scale), #677 (T1112 `scripts/worktree-setup.sh`),
  #678 (T1454 the overrides path follows the curated root at call time), #680 (T1456 the calendar gate's JS scan
  skips hidden folders).
- In the merge queue when this was written: #681 (T1066 HYDAT check and DFO cache readers; wt-T1066-feeds) and #679
  (T1421 store shots from the phones; wt-T1421-phone-shots, gating). If either is not merged, read its log
  (`gh pr checks`), rerun `before_pr.sh --enqueue` from its worktree on a load flake. When merged, remove the worktree
  and its local branch, and wt-restart-1207b.
- T1421: owner answers recorded (frame 06 kept as is; Lindell Beach and the Change chip kept). The framed set is on this
  Mac only (gitignored, made by the T1421 lane). The upload is his (For the owner).
- #669 (T1438) and #670 (T1439) belong to another chat (wt-T1438, wt-T1439, its side build on lock 3): leave them.
- Filed, not started: T1455 (about 50 module-scope CURATED/GENERATED path constants fixed at import; review-app ones
  first, then a scanner). A vitest suite (`tools/testbed-static.test.ts`) can also hit the `.t1058-*` temp copy race
  that T1456 fixed in the pipeline scan: file it if it fails a gate.
- Not proven: T1066's workflow edits have not run in Actions; the `hydat-check` notice sits in the email's Gauge
  stations section.
- Gates: start `before_pr.sh` when the 1-minute load is under 16; a vitest render timeout above that is load.

## For the owner (to ask)
- T1421 upload, his: the `appstore-screenshots-push.py` command in T1421's Built section, `--check` then `--commit`;
  Play uses the `play-phone` folder of the same set.
- A7, his: deploy the feeds worker to production (T1374 Owner block).

## Next, in order
1. Land #681 and #679 (above).
2. T1411 step 4 map speed (T1266, T1264, T1091, T733, T1363; T1440-T1447 of the tile-size chain once the other
   chat's T1438/T1439 land, order in T1324).
3. Step 5 small UI: pictures and his pick before any look is built (web first).
4. Step 6: tooling, feeds worker (T1130, T1166, T1353, T558), web and release; T1455.
5. Step 7 T1191 naming with T1425 (a data build, diff to owner), after T1196.
6. At the cut (owner's): release phone pass (T1073, T1196, T1338, T1354, T1317); release step 5 regs fixtures;
   T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Second Android emulator (owner 12-07 "we want the second emulator extra user is okay"): `n1_pixel_b`,
  `TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584`, lock `$HOME/.claude/heavy-job-4.lock`; its first install is a logged new user.
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
