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
- Outside git: `docs/repo-move/OUTSIDE-GIT.md` lists every tool, key and file a machine needs. The Mapbox token is
  `~/.canifishthis/mapbox-token` (never printed or committed). The old checkout's `.env` is not needed (Gemini keys
  only, OUTSIDE-GIT.md).
- The old checkout `~/dev/personal/BC-freshwater-fishing-regulations` stays until the owner says (T1333 step 7). Its
  loose ends were checked on 2026-12-04: nothing left there that only lives there (T1411 "Checked before the move").

## Start
1. Read `AGENTS.md`, `CLAUDE.md`, then T1411 whole.
2. Step 1 (the Mapbox switch) is one lane, the map-engine lane: read `docs/agents/restart/map-engine.md` (how that
   chat ran the trial; its "MapLibre stays the default" scope is replaced by the owner's go, T1155) and
   `docs/app-integration/T1155-files/head-to-head.md`. Step 2 (satellite corridors) follows in the same lane.
3. Beside it, 2-3 more lanes from steps 3-6 that touch other files (crashes; small UI as the `ui` agent; tooling).
4. One review round per lane, the gate, `gh pr merge --merge --auto` (AGENTS W47). No cut or staging until 0.12 is
   complete; the cut is the owner's.

## Lanes (2026-12-04 21:30)
- Step 1 Mapbox: `feat/T1411-mapbox-phone-engine`, worktree `~/dev/personal/wt-T1411-mapbox`; the wordmark spots
  come back as pictures for the owner.
- T1414 tests: `fix/T1414-tests-after-t1399`, worktree `~/dev/personal/wt-T1414-tests`; #594 (the pins) covers its
  source_registry and steelhead tests; the steelhead list (+10/-2, owner-accepted) shows in the binding diff.
- T1382: starts when #594 merges (both touch the `bathymetry_pdfs` pins). Re-key `pins.json`, never re-pin: the sha
  keys stay, and per-file pinning of the 2,685 PDFs takes about 5 h.
- Step 2 (satellite corridors) is a proposal with pictures before any build (T1411 step 2, owner 12-04).
- Handover: when this chat gets long, it says so, updates this page and gives the owner a ready-to-paste prompt.

## Owner steps
- T1378: satellite on every map, one whole-options question before that UI is built.
- The Mapbox wordmark spot: a look, with pictures.
- T1191 (step 7, the naming model): a data build, so a binding diff for him before the cut.
- T1373 (the 0.11.0 phone pass) and T1351 (large text, the map lock) are still his.
