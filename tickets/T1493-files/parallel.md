# T1493 — Many agents developing and merging at once (owner 2026-12-09)

Owner: "make sure we make it easy to have parallel agents merging and developing with new ci/cd structure". Today
lanes block each other in four places: local gates queue one at a time on the Mac (two at once made tests time out),
shared files conflict (T1463), repo-wide budgets collide (T1228), and a release freezes the main checkout (AGENTS 18,
T1161). The plan removes each; this page is the rule set a lane follows. Steps refer to plan.md § 4.

## A lane's life

1. **Start:** `make lane NAME=<x> TICKET=Tnnn`: a worktree from origin/main (source only; data/, .venv, keystore,
   cache linked: no 50 GB copy), its own branch, the ticket claimed by an atomic ref (`claim/Tnnn`; a race fails at
   once), and a warning when an open PR already touches the files the ticket names (`make lanes` lists every open
   lane, its PR and its files). Steps 5, audit2.md.
2. **Work:** `make check` (≤3 min, the tests the change reaches) as often as wanted; heavy jobs (builds, emulator,
   phone-shot) through heavy.sh, which runs as many as memory allows and queues the rest. No lane runs a whole suite.
3. **Ship:** `make pr`: push, open the PR, wait for CI, enqueue. CI runs every lane's PR at the same time on GitHub;
   the Mac is not involved, so lanes never wait for each other's gates. Steps 1-3.
4. **Merge:** the merge queue tests each PR on top of the others ahead of it and merges in order; a lane never rebases
   by hand to win a race. A PR that fails in the queue is removed and the lane gets `make why-red`. Step 2 picks the
   batch size from step 0's numbers.
5. **Stay current:** `make sync` (fetch, rebase on origin/main, `make check` on what moved) before more work on a
   long branch; never a stacked PR (T1463).
6. **End:** the PR merges, `make clean` removes the worktree and its temp files.

## What stops lanes colliding

- **Generated files are never hand-merged:** CI regenerates them (style hashes, composed JSON, views, ledger) and
  fails on a difference; `make setup` installs the `merge=regen` driver locally (G18).
- **Tickets have one writer:** the lane that claimed it. Owner notes and other lanes' notes append to the ticket's
  `Tnnn-files/notes.md`, never rewrite the ticket (T1463).
- **No shared counters in PRs:** line budgets per file or entry, totals report-only (budgets.md); the changelog and
  version are written by the release from commit subjects, not per PR (W48); ticket ids by ref;
  restart notes on the `notes` branch (owner 12-09, plan § 7.10).
- **Disjoint lanes by design:** a batch is cut into 3-4 lanes with disjoint file sets (credit-efficient structure);
  `make lanes` shows an overlap before it becomes a conflict.
- **The release does not freeze main:** `make rc` runs from its own worktree on a tag or `release/x.y`, so other lanes
  keep merging; only heavy jobs yield to the release's heavy.sh lane (AGENTS 18 narrowed: the main checkout is no
  longer the release's). Steps 6, 8.
- **Device slots:** two Android emulators (n1_pixel_mapbox, n1_pixel_b) and the iOS simulator are heavy.sh lanes;
  phone-shot queues for one.

## Limits and proof

- Lanes at once: bounded by the Mac for heavy jobs (heavy.sh decides) and by GitHub's runner concurrency for CI
  (superseded runs cancelled, step 2); a cap of 20 worktrees (audit2.md).
- Proof (after steps 1-5): four lanes open, check and merge PRs the same afternoon with no hand conflict resolution,
  no lane waiting on another's gate, and the queue's red rate under 5 %.
