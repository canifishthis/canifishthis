# Restart: the 0.12.0 release (T1411)

The owner (2026-12-04): "we want the plan for what goes into 0.12 with the priority (mapbox switch + satellite
corridor stuff next) then etc etc this will ha[pen in the new repo". The plan and its order are ticket T1411; this
page says where to work and how to start.

## Where
- The new clone `~/dev/personal/canifishthis` (the same GitHub repo, `canifishthis/canifishthis`). The T1333 chat
  ended 2026-12-04; its main checkout stays on main: start every lane in a worktree off a fresh `origin/main`.
- A fresh worktree: `pnpm -C app install --frozen-lockfile --prefer-offline`, link `.venv` to the
  clone's (memory "worktree gate setup"), `git config core.hooksPath .githooks`. Run Python with `env -u VIRTUAL_ENV`
  so the old checkout's venv is not picked up.
- Push: the clone's `core.sshCommand` already names the personal key; elsewhere set `GIT_SSH_COMMAND="ssh -i
  ~/.ssh/id_ed25519_personal -o ServerAliveInterval=30"`. Push a new `tickets/ids` claim at once (two chats raced
  for T1402).

## Start
1. Read `AGENTS.md`, `CLAUDE.md`, then T1411 whole.
2. Map lanes: `docs/agents/restart/map-engine.md` and `docs/app-integration/T1155-files/head-to-head.md`. Lanes in
   worktrees, 3-4 at once on disjoint files. One review round per lane, then `scripts/before_pr.sh --enqueue`
   (AGENTS W47; never `gh pr merge --auto` by hand). No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-05 16:21 UTC, after the T1411 night run)
- Merged overnight: fixes #622 (T1417), #625 (T1419, partial), #626 (T1424 part 1: not reproduced, proof added);
  proposals #619 (corridors), #620 (bottom of the map), #621 (Parking), #627 (spot zoom); #624 (T1425); #628 (T1416).
- T1416: #625 18.3, #626 17.1, #622 34.0 min from the last push (T1432 items 8-11). No cut, no staging.
- T1382 (#615) merged; never remove wt-T1382 or `/private/tmp/claude-502/s/298831540972/scratchpad/moves.tsv` unasked.

## Owner picks (2026-12-05, verbatim in each ticket's `## Owner`)
- Corridors B (outline, plain outside). The web keeps it while it is built and loses it later; the web is MapLibre with
  the one Esri satellite source.
- Map bottom A (the switch stays at the bottom), painted fish (T1428), T1420 by A. Parking C, the phone's own menu
  (picked after the reasons against it); no Parking menu on the web. Spot zoom D: pins from zoom 9, none further out.
- T1419's Android Mapbox flick gap: "Leave it".
- Told him, report only: heavy.sh gave rc=0 on a build-ios-sim.sh syntax error (cause not found); the dev server 404s
  /assets/fonts; web satellite "interpolationFactor is not a function"; Mapbox pins and P are about half size.

## Next, in order
1. Build the picks through `ui` lanes, web first, then the phone (Mapbox, the only phone engine since T1433): corridors B (T1411 step 2), T1431 A + T1428 + T1420, T1423 C, T1424 D.
2. T1418 largest text; T1421 store shots after T1420; then crashes, map speed, tooling (T1411 steps 3-6).
3. T1191 naming (step 7) with T1425 and the region-boundary labels: a data build, binding diff to the owner.
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list (Fort Nelson ~70 m, steelhead +10/-2).

## Rules from this chat
- Phones are Mapbox only (T1433). Spending Mapbox monthly users on tests is fine (owner 12-05; T1386's usage warnings
  guard): the default AVD / simulator may take fresh installs. The kept devices `n1_pixel_mapbox` and
  `n1_iphone_mapbox` stay reinstall only (never uninstall, `pm clear`, `simctl erase`); device runs share HEAVY_LOCK
  `$HOME/.claude/heavy-job-3.lock`. The token is never printed.
- Proposals: the first wave of pictures is the web app only; the phone follows his pick (owner 12-05).
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

## Owner steps
- T1378: satellite on every map, one whole-options question before that UI is built.
- T1373 (the 0.11.0 phone pass) and T1351 (large text, the map lock) are still his.
- After the 0.12.0 cut: `docs/runbooks/release-by-hand.md` Step 8's production-access rows (`releases.md`, "Fixed in",
  questionnaire; T1046). F61, F62, F78 and F86 read "0.12.0 (pending)".
