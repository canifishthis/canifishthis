# T1430 — Pull request cycle, lighter merge queue (T1416 C)
Status: IN PROGRESS — owner picked T1416 option C (2026-12-04).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1430 | Pull request cycle, lighter merge queue (T1416 C) | IN PROGRESS | — | build after T1429 |

## Scope
C: when the merge group's tree is the very tree the PR's CI passed, only the guards run again (F5). The AGENTS W47 line changes with it.

## Acceptance
No check is dropped (W46). A code PR is timed after it merges.
