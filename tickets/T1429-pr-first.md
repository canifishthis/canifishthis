# T1429 — Pull request cycle, PR first (T1416 B)
Status: DONE — 32b3cac1a; timed in T1416.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1429 | Pull request cycle, PR first (T1416 B) | DONE | 32b3cac1a | — |

## Scope
B: open the PR at once, run before_pr beside its CI, enqueue only on PASS (F4). The AGENTS W47 line changes with it (owner's pick is the go-ahead).

## Acceptance
No check is dropped (W46). A code PR is timed after it merges.
