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

## State (2026-12-07 20:05 UTC, after the second 12-07 chat)
- Merged since the first chat: #679 (T1421 store shots), #681 (T1066), #683, #684 (T1264 map spot in the web address),
  #686 (T1363 canal lit only when every answer is whole).
- Gating or queued when this was written, one at a time (scratchpad logs `bp-*.log` are gone with the chat): #687
  (T1091/T733, queued; wt-T1091), #685 (T1266 cause 1; wt-T1266), #689 (T1377, T1111, T552 items 5+8, review fixed;
  wt-step5-c), #690 (step 5 proposals + the owner's picks; wt-step5-b), #688 (T1457 filed; wt-gap). Check each with
  `gh pr view N`; not queued: rerun `scripts/before_pr.sh --enqueue` from its worktree when the load is under 16
  (two gates at once at load 70 timed out vitest). When merged, remove the worktree and its local branch (also
  wt-step5-a, branch proposal/T1411-step5-a, carried by #690).
- T1421's framed set is copied into this checkout's gitignored `docs/app-integration/store/graphics/{phone,raw-phone}`.
- Owner answers 12-07 (in the tickets): T1266 A (engine wasm through the gate, extras wait behind a tap's answer in
  every mode; changes the pinned T254 "off low mode all at once" in `net.test.ts`) — build after #685 merges. T1363's
  gap filed as T1457 (data build). Step 5 picks: T797 A, T1403 A + new T1458 (units chosen on first open, pictures
  first), T1292 A, T1379 A, T1380 (glossary: today's inline link a bit bigger; Sources A), T1407 A (facts check of
  the two cross-region kokanee rows still owed), T1075 A, T1100 A. T883 has no look; T1303 needs a device measure
  and a waiting-colour look (pictures).
- #687 nit: the `regs-switch`, `switch` and `release-follow` benches still tap "Info" (now "Facts"): fix in tooling.
- #669 (T1438) and #670 (T1439) belong to another chat: leave them; T1440-T1447 wait for them.
- Not proven: T1066's workflow edits in Actions; #689's T1377 / T1111 on a device (phone proof owed).

## For the owner (to ask)
- T1421 upload, his: `appstore-screenshots-push.py` in T1421's Built section, `--check` then `--commit`.
- A7, his: deploy the feeds worker to production (T1374 Owner block).

## Next, in order
1. Land the five PRs above; phone proof of #689 (n1_pixel_mapbox / n1_iphone_mapbox, install over only).
2. Build the picked looks (ui lanes, 3-4 at once on disjoint files, once #690 merges): T797 E5 + T1075 + T1407
   (regs page), T1380 + T1100 (Sources), T1292 (Help), T1379 + T1403 item 4 (spot page, depth labels). T1266 A
   after #685. Then T1458 pictures, T1303 pictures.
3. Tile-size chain T1440-T1447 once #669/#670 land (order in T1324).
4. Step 6: tooling (the bench "Info" taps), feeds worker (T1130, T1166, T1353, T558), web and release; T1455.
5. Step 7 T1191 naming with T1425 (a data build, diff to owner), after T1196; T1457 and T797 E6 ride a data build.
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
