# T1429 — Pull request cycle, PR first (T1416 B)
Status: IN PROGRESS — owner picked T1416 option C (2026-12-04).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1429 | Pull request cycle, PR first (T1416 B) | IN PROGRESS | — | before_pr --enqueue and the W47 line |

## Scope
B: open the PR at once, run before_pr beside its CI, enqueue only on PASS (F4). The AGENTS W47 line changes with it (owner's pick is the go-ahead).

## Acceptance
No check is dropped (W46). A code PR is timed after it merges.
