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

## State (2026-12-06 05:15 UTC, after the 12-05 picks chat)
- Merged 12-05: the four picks, #632 (T1423 Parking C; spots and Parking off the web, by file), #633 (T1431 A, T1428
  fish, T1420 credits row), #634 (corridors B drawn), #635 (T1424 spot zoom D); #637 corridors saving (T1411 step 2
  done); T1433 done: #636 phone MapLibre removed, #639 each map in its own folder (`map/src/web/` MapLibre,
  `map/src/native/` Mapbox), the phone map split into hooks by job, a test that no web file reaches a phone bundle
  and no phone file the web; #638 files T1434. No cut, no staging.
- Device walks, known failures not yet fixed: the © long press is gone on Mapbox (T1434: no way into the Developer
  card; the iPhone "Simulate offline" steps ran online); the offline-banner steps expect the old words (T1343's text
  is right); the tap cue is about 330 ms against 150 (Mapbox confirms single taps late).
- T1382 (#615) merged; never remove wt-T1382 or `/private/tmp/claude-502/s/298831540972/scratchpad/moves.tsv` unasked.

## For the owner (look questions and words, not picked)
- Corridors: six questions in `tickets/T1411-files/corridors-save.md` "Look questions" (the Layers row, new words,
  Stop deletes, "Part of it" ends, the detail pictures, one or two details); the faint grey "still downloading"
  outline; "Satellite saved: less sharp at this zoom". The privacy words (IMAGERY_KEPT_*) do not yet say saved
  corridors keep satellite on the phone.
- T1420: an open Key lifts the credits row (`tickets/T1431-files/after-web-360-key-open.png`); © is now ink and
  underlined. T1423: the privacy page and Play listing words; the multi-app sheet not yet seen on a device.
- Report only, older: heavy.sh gave rc=0 on a build-ios-sim.sh syntax error; the dev server 404s /assets/fonts; web
  satellite "interpolationFactor is not a function"; Mapbox pins and P are about half size; map trace-geometry
  `ATLAS_MAX_Z = 14` is stale (the atlas tops at 13).

## Next, in order
1. T1434 (a phone way into the Developer card; S) with the offline-banner step words, so the walks run clean.
2. T1418 largest text; T1421 store shots after T1420; then crashes, map speed, small UI, tooling (T1411 steps 3-6).
3. T1191 naming (step 7) with T1425 and the region-boundary labels: a data build, binding diff to the owner.
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list (Fort Nelson ~70 m, steelhead +10/-2).

## Rules from this chat
- Phones are Mapbox only (T1433). Spending Mapbox monthly users on tests is fine (owner 12-05; T1386's usage warnings
  guard). The test bed defaults to the kept devices `n1_pixel_mapbox` and `n1_iphone_mapbox`: reinstall only (never
  uninstall, `pm clear`, `simctl erase`, `--fresh`); the clean-app scenarios refuse there and run on another device
  (`TESTBED_AVD=n1_pixel`). Device runs share HEAVY_LOCK `$HOME/.claude/heavy-job-3.lock`. The token
  (`~/.canifishthis/mapbox-token`) is never printed; every phone build needs it.
- The web gets only web features (owner 12-05): corridors, spots and Parking are phone-only, by file, with tests.
- Proposals: the first wave of pictures is the web app only; the phone follows his pick (owner 12-05).
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

## Owner steps
- T1378: satellite on every map, one whole-options question before that UI is built.
- T1373 (the 0.11.0 phone pass) and T1351 (large text, the map lock) are still his.
- After the 0.12.0 cut: `docs/runbooks/release-by-hand.md` Step 8's production-access rows (`releases.md`, "Fixed in",
  questionnaire; T1046). F61, F62, F78 and F86 read "0.12.0 (pending)".
