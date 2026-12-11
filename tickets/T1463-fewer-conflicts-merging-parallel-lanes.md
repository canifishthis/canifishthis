# T1463 — Fewer conflicts and failed pushes when several lanes merge at once

Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1463 | Fewer conflicts and failed pushes when several lanes merge at once | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Source: owner, 2026-12-08: "so many conflicts merging multiple streams make a ticket for this with ways to improve it
and make it have less issues especially with generated files".

## What happened (2026-12-07/08, 0.12.0 batches 1-5a, five lanes and three orphan PRs at once)
Each line cost a human-visible delay or a rerun; none was a fault in the change itself.

| # | What | Where | Cost |
|---|---|---|---|
| A | Generated style files conflict: `app/packages/map/style/style.sha256` and `app/fixtures/map-style/composed.json` after #669 and #698 merged | #670 merging main | hand-resolve, `style:build`, `STYLE_GOLDEN=write` vitest, re-commit |
| B | A ticket rewritten on a branch while another lane added an owner note to the same ticket on main (`T1438`, batch 5a's App Store size note) | #669 merging main | hand-resolve; easy to drop the owner's note |
| C | Stacked PR (#670 on #669): after #669 merged, #670 was DIRTY against main and needed a second merge | #670 | a second merge + full gate |
| D | Machine push lock held 1200 s+ by another chat's hook; push failed with "nothing was checked" | #669 ×2, #694 (~2650 s waiting), #698 ×2 | 20 min per try |
| E | Hook failed on a race, not code: `tools/testbed-static.test.ts` walked `app/apps/` while `gradle-memory.test.ts` deleted its `mkdtemp` dir `app/apps/.t1058-*` (ENOENT) | #669 push | 20 min rerun |
| F | Hook failed with every test passed: vitest `Timeout calling "onTaskUpdate"` (worker RPC) at load ~100-230 | #669 push, #698 before_pr, two lanes' `pnpm check` | 20-25 min rerun |
| G | Two `before_pr.sh` runs in one worktree: the guards' pytest (no `--basetemp`) lost the shared `pytest-current` link (FileNotFoundError) | #694 | one run lost |
| H | A budget number crossed on CI only: gauge chart gzip, macOS zlib 326 736 B vs CI 327 800 B over 320 KiB; every open branch then failed until it merged main | #703, #695 | a CI round per branch |
| I | `before_pr --enqueue` refuses until pushed, so the full gate runs twice (pre-push hook, then before_pr) | every PR | 20-40 min |

## Ways to improve (pick per item; each is small)

1. **Generated files are not merged by hand (A).**
   - a. A `scripts/merge-main.sh` from a worktree: `git merge origin/main`; for each known generated path (a list in one
     file: style.json, style.sha256, composed.json, depth-satellite.json, any later one) take main's side, rebuild
     (`pnpm -C app style:build`, `STYLE_GOLDEN=write` the goldens), refuse if any other file conflicts or any
     `<<<<<<<` remains, then commit. Every lane uses it instead of `git merge`.
   - b. A local `.gitattributes` merge driver (`merge=regen`) does the same for plain `git merge`; the merge queue on
     GitHub never sees a conflict once the branch has main in it, so T1041's objection (GitHub has no driver) does not
     bite here. Needs per-clone config: `scripts/setup-worktree` sets it.
   - c. Commit fewer generated files: `style.sha256` can be computed by `check-style.mjs`, not stored; the golden
     `composed.json` (one file, every look) can split per look so two style changes rarely touch the same lines.
   - Mark them `linguist-generated` so PR diffs fold them.
2. **A ticket in flight has one writer (B).** Another lane writing to a ticket that an open branch rewrites puts its
   note in `Tnnn-files/notes-<lane>.md` (append-only, never conflicts), or the owner answer goes in the ticket's
   `## Owner` with one bullet per answer at the END of the file. `check-tickets` can name tickets an open PR touches
   (`gh pr list` file lists) so a lane sees it before editing.
3. **No stacked PRs (C).** One PR per dependent pair, or the second branch waits for the first to merge before it opens.
   If stacked, the chat that merges the first retargets and merges main into the second at once.
4. **The push lock waits for the right thing (D, I).** Let `before_pr.sh` run on an unpushed HEAD and record the pass
   for that tree (it already records "a push of this tree does not run these tests again"); then the push hook is a
   no-op and holds the lock seconds, not 20 minutes. Lock wait reports the holder's elapsed step so a chat can tell a
   stuck holder from a slow one.
5. **Tests that race their neighbours are fixed (E, G).** `gradle-memory.test.ts` makes its temp dir under `os.tmpdir()`
   (or testbed-static skips `.t*-` dirs); before_pr's guard pytest gets `--basetemp` like `pytest-chunked.sh`; before_pr
   takes a per-worktree lock so a second run refuses at once.
6. **Load is not a failure (F).** The hook and before_pr read vitest's run summary: all tests passed + only an
   `onTaskUpdate` RPC timeout = rerun that file set once, not FAIL. Or cap vitest workers by load (`heavy.sh` already
   knows the load).
7. **Budgets measured where they are enforced (H).** Size budgets read CI's figure (Linux zlib) or carry a margin for the
   macOS/CI gap measured once (~1 KB on 320 KiB); raising one is announced to open lanes ("merge main").

Plus a habit, no code: lanes merge main at least daily and right after any other lane's style or ticket-shared merge.

## Proof
Before/after over one batch day: count of hand-resolved conflicts in generated files (target 0), failed pushes with no
code fault (target 0), and mean push-to-enqueue time (the I item), from the chats' logs.

Severity: medium (hours of lane time per batch day). Size: M (items 1a, 4, 5 first). Owner: none until a pick is needed
(1c changes what is committed).
