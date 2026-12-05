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

## State (2026-12-05 00:20)
- Merged: #592-#605: step 1 Mapbox on the phones (#597), the wordmark (#600), T1414 tests (#596; release step 5
  re-cuts the fixtures on the candidate), the speed audit + pick C (#598, #599), tickets T1417-T1424. #606 (T1425)
  merges on its own.
- T1416 option C: its own chat, worktree `wt-T1416-a` (`ci/T1416-quick-wins`). Do not touch its files.
- T1382: the lane in `~/dev/personal/wt-T1382` (side build at its last step, deliver, 00:15). It opens the PR on
  `feat/T1382-source-publisher-folders`, NOT enqueued, with parity numbers and the undo in its description. Undo list:
  `/private/tmp/claude-502/s/298831540972/scratchpad/moves.tsv`. Next: one independent Opus review, then enqueue. If
  no PR by ~01:30, read the worktree and `.../scratchpad/side-build.log` first. Never redo the move, never remove
  wt-T1382 or the undo list.

## Next, in order (after T1416 merges)
1. Proposals with pictures first, whole options: step 2 corridors; T1420 credits beside the logo; T1423 map app
   menu; T1424 spot pin zoom; T1425 same-name waters (counts first).
2. `ui` lanes, both engines: T1417 iOS "min-max" badges, T1419 Info map pan, T1424 spot tap, T1418 largest text,
   then the picked proposals; T1421 store shots after T1420. Then crashes, map speed, tooling (steps 3-6).
3. T1191 naming (step 7) with T1425 and the region-boundary labels: a data build, binding diff to the owner.
4. At the cut (owner's): release step 5 re-cuts the regs fixtures; T1414's "At the 0.12.0 cut" list; the Fort Nelson
   ~70 m move and the steelhead +10/-2 in the binding diff.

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
- After the 0.12.0 cut: `release-by-hand.md` Step 8's production-access rows (`releases.md`, "Fixed in", questionnaire; T1046). F61, F62, F78 and F86 read "0.12.0 (pending)".
