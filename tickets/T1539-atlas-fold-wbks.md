# T1539 — Atlas build: sectionizer._fold_wbks cost

Status: OPEN — waits for the owner's pick (a new speed item, not on the T1530 list)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1539 | atlas build: `sectionizer._fold_wbks` (~59 s profiled over 18 calls) | OPEN | — | owner pick; profile its callers, then an algorithm change with byte parity |

Release: next release
Affects: repo only

Source: T1530 atlas lane, 2026-12-11: `_fold_wbks` costs about 59 s profiled across 18 calls in the main atlas
build (the profile of main 1c32ddc32, `T1530-files/ranked.md`). Not on the owner's T1530 pick, so left.

## Work
1. Read which work each of the 18 calls repeats (the T1530 N1 pattern: an index rebuilt from scratch each call?).
2. If one is: keep it across calls, or narrow the work; build beside live with byte parity.

## Acceptance
Its profiled time lower; atlas outputs equal (graph.pkl by content). Size: S. Owner: picks it.
