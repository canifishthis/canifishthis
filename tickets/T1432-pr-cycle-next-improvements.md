# T1432 — Pull request cycle, next improvements (after 0.12)
Status: POSTPONED — until 0.12.0 is out (owner 2026-12-05).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1432 | Pull request cycle, next improvements (after 0.12) | POSTPONED | — | after 0.12.0: re-measure, then put the options to the owner |

Source: owner 2026-12-05: "make ticket for future improvements to make on the pr development sysle (after 0.12)".
Background: T1416 (the audit, `T1416-files/audit.md`, and what A, B and C measured).

## Work
Re-time ordinary code PRs first; then bring whole options to the owner. Nothing here is picked yet, and no guard is
loosened (W46). Candidates, longest first:

1. The pre-push hook takes 6.5-12 min before a PR can open, and `before_pr` then runs the tests again. (#613, #616)
2. `before_pr` took 10-11 min on #613 and #616 against 7.5 on #608: find out why (`gate-history.tsv`,
   `heavy-history.tsv`).
3. The slowest app vitest CI shard is about 10 min: balance the shards or add one.
4. The merge queue still takes 5-6 min on a light run: app `gates` (3.3 min) and pipeline `check` (2 min).
5. The main push's CI runs the suites once more after the merge (audit: four runs per code PR).
6. Hardening: the green-mark lookup does not check which workflow uploaded the artifact (`scripts/ci_paths.py`).
7. `scripts/tests/heavy.test.sh` "owner file records the job's group" failed once under load (#608).

## Acceptance
A fresh timing of ordinary code PRs is written here; each fix the owner picks has its own ticket. The goal stays
under 20 min from the last push to merged.

Depends: 0.12.0 released. Size: M. Owner: yes (picks the fixes). Default: change nothing until he picks.
