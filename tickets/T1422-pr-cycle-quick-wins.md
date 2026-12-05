# T1422 — Pull request cycle, quick wins (T1416 A)
Status: IN PROGRESS — owner picked T1416 option C (2026-12-04); this is its A part.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1422 | Pull request cycle, quick wins (T1416 A: F1 F2 F3 F6 F7) | IN PROGRESS | — | build, review, merge; then time one code PR |

Source: `T1416-files/audit.md` section 8.

## Scope
- F1 the pre-push hook skips the tests `before_pr` just passed on the same tree.
- F2 `before_pr` runs the cheap repo-wide guards first and stops on them.
- F3 pipeline CI's tests run in 4 shards.
- F6 heavy.sh and `before_pr` keep a line of run times each. F7 old `before-pr.*` folders are removed.

## Acceptance
No check is dropped (W46): each moves, is shared or is sharded, and a test pins it. A code PR is timed after it merges.
