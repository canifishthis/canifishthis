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

## State (2026-12-06 evening UTC, after the second 12-06 chat)
- Merged 12-06: #646 (live Mapbox detail pictures in the corridor save window; "The picture did not load. Check your
  internet." approved). #650 T1434 (About long press opens the Developer card, phones only) is in the merge queue.
- Open (the PR body says what is left; worktree `~/dev/personal/wt-<ticket>`):
  - T1418 #649 draft (largest text, wt-T1418): review fixes, an Android run, check, then `before_pr.sh --enqueue`.
    Its ticket holds his 12-06 answers; a follow-up PR builds them after #649 merges: a shorter search hint, the day
    sheet's Earlier/Today/Later in view, the salmon tag reads "DFO" always, the search pick name wraps between words
    and its Open button scrolls clear of the sticky header. Menus at large text need a wider look (his words).
  - T1435 #652 (owner pick A, wt-T1435-build): the SDK (i) off, a printed credit line by the logo, tap opens our card.
    Review round done and fixed (1229b6451); left: the phone pictures in the PR body, then `before_pr.sh --enqueue`.
    Close #648 (the proposal PR) once #652 merges.
- Lanes in the 12-06 chat may still be finishing #649 and #652; read the PRs before starting either again.

## For the owner (asked; answered 12-06, build or redraw now)
- Corridor picker round 2 (`tickets/T1411-files/corridors-picker-v2.png`, mock branch mock/T1411-picker-proposal in
  wt-T1411-corr-mock): A picked, drag two rings on the river ("From x km to y km" under the map, whole river first).
  He also asked for an example picture of each detail (Standard / Close-up); show that look before building it.
- T1418 water Map tab at large text (mock/T1418-map-layout in wt-T1418-mock): "Cap 2x, new pictures": both phones
  cap text growth at 2x; redraw A (map 40%, card scrolls), B (steps on the map), C (short card + "More about this
  water") at 2x on both phones, then ask; it applies from 1.3x, the default size unchanged.
- A7, his: deploy the feeds worker to production (T1374 Owner block).

## Next, in order
1. Land #649 and #652. Build corridor A (ring drag) as a ui lane; pictures of the Standard / Close-up examples and
   the T1418 2x layouts, then ask. T1436 (a tap on the layers sheet may open the water under it).
2. Build those picks; T1421 store shots from the phones after T1435 is in.
3. T1411 steps 4-6 (map speed, small UI, tooling); step 7 T1191 naming with T1425 (a data build, diff to owner).
4. At the cut (owner's): release step 5 regs fixtures; T1414's cut list.

## Rules
- Phones are Mapbox only (T1433); the web gets only web features (corridors, spots, Parking phone-only, by file).
- Kept devices `n1_pixel_mapbox`, `n1_iphone_mapbox`: reinstall only (never uninstall, `pm clear`, `simctl erase`,
  `--fresh`). The token (`~/.canifishthis/mapbox-token`) is never printed. Device locks (split 12-06): Android
  `$HOME/.claude/heavy-job-3.lock`, iOS `$HOME/.claude/heavy-job-2.lock`.
- Handover: when the chat gets long, say so, update this page by PR, give the owner a ready-to-paste prompt.

- Owner steps: T1378 (one question first), T1373, T1351; after the cut `docs/runbooks/release-by-hand.md` Step 8.
