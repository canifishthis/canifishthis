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
   worktrees, 3-4 at once on disjoint files. One review round per lane, then `scripts/before_pr.sh --enqueue`
   (AGENTS W47; never `gh pr merge --auto` by hand). No cut or staging until 0.12 is complete; the cut is the owner's.

## State (2026-12-05 16:21 UTC, after the T1411 night run)
- Merged overnight: fixes #622 (T1417), #625 (T1419, partial), #626 (T1424 part 1: not reproduced, proof added);
  proposals #619 (corridors), #620 (bottom of the map), #621 (Parking), #627 (spot zoom); #624 (T1425); #628 (T1416).
- T1416: #625 18.3, #626 17.1, #622 34.0 min from the last push (T1432 items 8-11). No cut, no staging.
- T1382 (#615) merged; never remove wt-T1382 or `/private/tmp/claude-502/s/298831540972/scratchpad/moves.tsv` unasked.

## Morning: the owner's questions, in this order (pictures in chat right before each dialog)
1. Corridors: `tickets/T1411-files/corridors-proposal-*.png`; `corridors-proposal.md` "The question".
2. Bottom of the map, two questions: `tickets/T1431-files/bottom-proposal*.png`, `bottom-fish.png`, `bottom-proposal.md`.
3. Parking: `tickets/T1423-files/parking-proposal*.png`, `parking-proposal.md`. The pictures say "Close"; T41 keeps
   one close word ("Done") for every sheet unless he says otherwise.
4. Spot zoom: `tickets/T1424-files/zoom-proposal.png`, `zoom-proposal.md`.
5. T1419 Android Mapbox fast flick still scrolls the page: native requestDisallowInterceptTouchEvent per engine, RNGH
   Native on the engine's own map view, or leave it.
Report only: T1425 counts (`T1425-files/counts.md`); heavy.sh gave rc=0 on a build-ios-sim.sh syntax error (cause not
found); the dev server 404s /assets/fonts; web satellite "interpolationFactor is not a function"; "2-7" is the
basemap's zone label; Mapbox spot pins and P are about half MapLibre's size. Record each answer verbatim in that
ticket's `## Owner` (T1411, T1431, T1423, T1424, T1419) by PR, the same turn.

## Next, in order
1. The morning questions above; then build the picked proposals through `ui` lanes, web first, then both phone
   engines (Mapbox proof on n1_pixel_mapbox and n1_iphone_mapbox).
2. T1418 largest text; T1421 store shots after T1420; then crashes, map speed, tooling (T1411 steps 3-6).
3. T1191 naming (step 7) with T1425 and the region-boundary labels: a data build, binding diff to the owner.
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list (Fort Nelson ~70 m, steelhead +10/-2).

## Rules from this chat
- Mapbox: only the AVD `n1_pixel_mapbox` and the iOS sim `n1_iphone_mapbox` (owner 12-05), reinstall only, never
  uninstall, `pm clear` or `simctl erase`; never TESTBED_SIM or TESTBED_MAPBOX_NEW_USER on a Mapbox run; device runs
  share HEAVY_LOCK `$HOME/.claude/heavy-job-3.lock`. The token is never printed.
- Proposals: the first wave of pictures is the web app only; the phone follows his pick (owner 12-05).
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

## Owner steps
- T1378: satellite on every map, one whole-options question before that UI is built.
- T1373 (the 0.11.0 phone pass) and T1351 (large text, the map lock) are still his.
- After the 0.12.0 cut: `docs/runbooks/release-by-hand.md` Step 8's production-access rows (`releases.md`, "Fixed in",
  questionnaire; T1046). F61, F62, F78 and F86 read "0.12.0 (pending)".
