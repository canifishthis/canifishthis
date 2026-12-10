# T1493 — A faster, cheaper dev loop (first in 0.12.1)

Status: OPEN — 0.12.1, first (owner 2026-12-09)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1493 | faster dev loop: one test run per tree, gates that run side by side, fewer manual steps | OPEN | — | all 9 items |

Source: owner 2026-12-09, verbatim: "Anything else that would be token saving with minimal impact? Ideally make top
of 0.12.1 list making workflow more efficient. Like we should be able to develop much faster right now so many
things make development super slow". T1492 (reviews only when sensitive or large, AGENTS W69) was the first step.

## Measured (~/.cache/canifishthis/gate-history.tsv, 2026-12-05 to 12-09, 174 runs)

- A full `before_pr.sh` takes 656 s on a PASS and 715 s on a FAIL, on average. A docs-only one takes 16 s.
- Gates ran 4-6.5 hours a day (12-05 262 min, 12-06 300, 12-07 387, 12-08 324). They run one at a time: two at once
  made `WaterScreen.sources.test.tsx` pass its 40 s timeout (2026-12-09).
- 36 of 123 full runs failed (429 minutes). 21 were the app suite alone; 24 of the 36 passed on the same branch
  within the hour. Some were real fixes, so this does not count the flakes: item 2 starts by counting them.
- 0.12.0 staging took 4 release runs: preflight goldens read LATEST, the binding diff stop, `hydat_daily` missing
  in a fresh clone (found at upload, stage 7), then duplicate SEO titles found only by `site-all.sh`.

## What to do, largest saving first

0. **One pipeline, not eight overlapping gates** (owner 2026-12-09: "I feel there are too many gates and steps that
   do similar things. We should have the testing / release / everything all be more streamline"). One change today
   (#729, the T1425 cherry-pick) went through: the pre-push hook's changed-area tests (18:09-18:18); `before_pr.sh`,
   which ran the same changed-area steps again (294 s) and then the whole app suite and pipeline tier; CI; then the
   release's preflight fast-fail (43 steps), its follows stage (the `*.release.test.ts` suite, 1297 s on 12-09),
   `release-gate.sh` and the Play build's precheck (rc tag, changelog). First write one table of every gate: what
   it runs, its time, and what it proves that no other gate does. Then cut to one place per proof: a tree that
   passed is never re-tested, and each later step only checks what is new to it (data, the bundle, the device).
   The owner picks the cut from that table (options A-D).

1. **One test run per tree.** The pre-push hook, `before_pr.sh` and CI each run the suites. T1422 lets the hook skip
   what a full PASS proved, but the usual order is push first, then the gate. Record every PASS (hook or gate) by
   git tree hash; the other one skips suites that tree already passed. CI stays independent. About 10 min a PR.
2. **Gates that run side by side.** Count the flakes first: rerun the failed trees in `gate-history.tsv`. Then fix
   the app tests that time out under load (per-test timeouts, slow tests, a vitest worker cap per gate), so two
   lanes' gates run at once instead of queueing.
3. **Release-branch PRs through `--enqueue` too.** Today a `release/*` PR needs `--title --number`, then a hand
   `gh pr merge --match-head-commit <headRefOid>` (a wrong SHA cost a turn on 12-09).
4. **A PR title's ticket id resolves from `origin/main`.** #724 and #725 failed their commits check (two gates)
   because T1480's file was on main but not on their branch.
5. **One command for a fresh worktree:** `scripts/new-worktree.sh <branch> <base>` (git worktree add, `pnpm
   install`, `.venv` link, hooksPath). A fresh worktree's first commit fails on the commitlint hook without it.
   `requirements.txt` must name every tool's package: the 0.12.0 Play precheck failed on `google.auth` (pinned in
   `constraints.txt`, no longer pulled in; installed by hand 2026-12-09).
6. **The release catches missing inputs in preflight:** `hydat_daily` (and every other stage-7 input) is checked at
   stage 1. The site's own refusals (SEO duplicate titles) run in the follows stage. A rerun resumes at the stage
   that stopped, not at preflight.
7. **Short summaries instead of long logs.** A release log ran to 555 KB (release-3). Each stage writes one summary
   line to a small file the chat reads; the full log is for a failure only.
8. **The docs budgets stop costing a turn per rule.** AGENTS.md sits at 450/450 (W69 needed a reflow); CHANGELOG is
   T1490. Ask the owner: a new rule replaces an old one, or archive old rules to a page.

Each item ships on its own, with its gate; item 0's table first, then items 1 and 2.
