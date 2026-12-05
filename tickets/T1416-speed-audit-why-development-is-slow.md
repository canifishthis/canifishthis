# T1416 — Speed audit: where a pull request's time goes, and what to change
Status: OPEN — A, B and C merged 12-05 (24634e09f, 32b3cac1a, 07e2f0504); under 20 min is not shown yet.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1416 | Speed audit: where a pull request's time goes, and what to change | OPEN | 24634e09f 32b3cac1a 07e2f0504 | time an ordinary code PR; if over 20 min, put the next fix to the owner |

Source: owner 2026-12-04: "what makes everythign take so slow could I have another agent look at speeding stuff up
development speed is at a crawl currently...". Measure and propose only; nothing is changed by this ticket.

Read `T1416-files/audit.md` first: the numbers, each with its source, the ranking and the fixes F1-F7.

## What it found, in short
- A code PR takes 37-52 min from its last commit to merged (592: 42, 594: 37, 597: 52); a docs PR takes 3.
  Today's merged PRs: median open-to-merge about 28 min for code (`gh pr list`).
- The same two suites run four times per code PR: `before_pr` (9-17 min), the PR's CI (10-13), the merge queue's CI
  (11-13, the same workflows again), the main push's CI (after the merge). CI had 0 red in 23 PR runs: the local gate
  catches first, so each later run only confirms.
- `pipeline check` is one job of 12 min (Tests 623 s on a 4-vCPU runner); the app is 4 shards at 8-9 min.
- The machine is CPU-bound, not memory-bound: load 12-13 on 18 cores; the same app suite took 252-309 s alone and 560-627 s
  beside two other gates.
- About 9 `before_pr` runs a day fail, each on a real repo guard, found at minute 5-10 of the run.
- Not measured: heavy.sh queue waits and pauses (no history is kept); lane transcripts.

## Options (the owner picks one)
| | what | saves per code PR | risk |
|---|---|---|---|
| A | pre-push skips what before_pr proved; guards first in before_pr; shard `pipeline check`; histories | 10-14 min | none |
| B (recommended) | A + open the PR first, run before_pr beside CI, enqueue only on PASS (one AGENTS line) | 20-24 min | none |
| C | B + the merge queue runs only the guards when main has not moved since the PR's CI | 30-35 min | low |
| D | C + CI as the only whole-suite run | +1-5 min over C | CI goes red more; not recommended |
T1410 (the data build, 91-108 min per full build) is separate and per release; T1409's tier speedup is done.

## Owner
- [x] 2026-12-04 — Pick option A, B, C or D from `T1416-files/audit.md`. A needs nothing from you; B changes one AGENTS line
  (before_pr runs beside the PR's CI, enqueue only on PASS); C changes what the merge queue re-runs. → "C. B + lighter
  merge queue" (2026-12-04): build A + B + C; the AGENTS W47 line for B and C is his word.

## Acceptance
Each picked fix is its own ticket; after it, the same PR path is timed again from `gh pr view` and the result written in Done.
No guard is loosened (W46): a fix only moves, shares or shards a check.

## Done: what the three PRs measured (2026-12-05)
These are the CI PRs themselves, not ordinary code PRs. Times from `gh pr view`, gate-history.tsv and the run pages.

| PR | PR open to merged | last push started to merged |
|---|---|---|
| #608 (A, old path) | 20 min | not measured |
| #613 (B) | 16 min | about 23 min |
| #616 (C) | 16 min | about 29 min |

- Before: 37-52 min from the last commit. The goal of under 20 is not met by these.
- Still the long parts: the pre-push hook 6.5-12 min (before the PR can open); `before_pr` 10-11 min on B and C
  (7.5 on A; not looked into); the slowest app vitest CI shard about 10 min; the merge queue 5-6 min.
- Light queue seen working on #616: pipeline tests, app vitest and bundles skipped; about 5 min, the guards' own time
  (app `gates` 3.3 min).
- Left open from C's review, optional: the green-mark lookup does not check which workflow uploaded the artifact.

