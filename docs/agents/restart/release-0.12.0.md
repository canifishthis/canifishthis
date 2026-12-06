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

## State (2026-12-06 09:30 UTC, after the 12-06 chat)
- Merged 12-06: #641 (files T1435), #642 (T1421 terms; owner pick "Shoot from the phones"), #644 + #647 (all six
  corridor answers in T1411's Owner block and `tickets/T1411-files/corridors-save.md`), #645 (T1420 done; T1423's
  words approved), #643 (T1374 crawler-only kinds; T1375 rule-book race).
- Open, each stopped mid-way (the PR body says what is left; worktree `~/dev/personal/wt-<ticket>`):
  - T1434 #650 draft: a long press on More > About's version row opens the Developer card (LAB_ON only); the walks
    open it that way and read the offline banner from `app/packages/core/src/net.ts`. Android banner and map-lab
    steps pass. Left: Android `offline` re-run, Android `feeds` (with R2), iOS `offline` (commands in the PR),
    an unfiltered `pnpm -C app check`, review, gate.
  - T1418 #649 draft: four fixes for the largest text, Android before pictures, scenario `largest-text`. Left: the
    Android after run (command in the PR), the iOS pass (scenario kept untracked in wt-T1418/.keep-T1418, as
    knip rejects it until run-ios.mjs lists it), review, gate; five owner items in the ticket with pictures.
  - #646 draft (T1411 corridors, wt-T1411-corr): live Mapbox detail pictures replace the USGS jpgs;
    `IMAGERY_SAVED_PRIVACY`. Android walk 10/11: the offline step searched "Cowichan River" with no connection and
    found no row (scenario fault), so the offline sentence is unseen. Left: that step, the iPhone walk, review, gate.
  - Corridor picker proposal: branch mock/T1411-picker-proposal (never merge; wt-T1411-corr-mock) and the plan on
    #646 (corridors-picker-proposal.md): A one "Offline maps for this water" row in a tighter Map card opening a
    two-handle km slider; B a map-rail save button then an in-place "From x km to y km" slider; C least change.
    Pictures and a workflow strip per option are owed (the owner wants the workflow shown and simple).
  - #648 draft (T1435 logo + text credits): Mapbox terms cited, options A-D in its proposal.md (A: printed line in
    the scale card, SDK (i) removed). No pictures yet; the mock is local branch mock/T1435-credits (never merge;
    not pushed, as the push hook rejects mock code).

## For the owner (not picked; ask by dialog with pictures, AGENTS and memory "How to ask")
- T1435: the logo + text credit look (A-D), after its pictures on both phones.
- Corridors: the picker + Map card + workflow (A-C), after its pictures.
- T1418's five largest-text items (Upstream breaks mid-word, cut search hint, day buttons under the fold, salmon
  tag off the edge, part name cut at two lines), pictures in #649's T1418-files.
- New words on #646: "The picture did not load. Check your internet."
- A7, his: deploy the feeds worker to production now #643 is in (T1374 Owner block).
- Report only: T1375's MapWorkerMissing is unsettled; next step is reporting the worker's own error.

## Next, in order
1. Finish T1434 and T1418 (gate, enqueue); finish #646; pictures for #648 and the corridor picker, then ask.
2. Build the two picks; T1421 store shots from the phones after T1435 is built.
3. T1411 steps 4-6 (map speed, small UI, tooling); step 7 T1191 naming with T1425 (a data build, diff to owner).
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
