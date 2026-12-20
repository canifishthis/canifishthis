# T1638 — A regulations page reads 4 more SQLite calls than it did at T980 (T286 budget broken)

Status: IN PROGRESS — perf/T1638-regs-page-calls; the page is back to 26 / 30 / 29 calls (Norrish / Fraser / Cultus); left (Claude): PR to main, then the queue merges it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1638 | A regulations page reads 4 more SQLite calls than it did at T980 (T286 budget broken) | IN PROGRESS | — | left (Claude): PR to main, then the queue merges it |

Release: this release
Affects: both apps

## Cause
`make test-all` on main 3c3ddc1d5 failed T286 (`openCost.release.test.ts`, release r-b533cb47afd5): Cultus page 31
(budget 30), whole tap 45 (50). T980 recorded 24 / 28 / 27. The place facts (T1191, T1611) added 4 calls to every
named-water page, found by logging each call of the tap: a probe of the water's own row (T1611, to open the web slice
first), the `part_place` presence check, the `part_place` rows, and `display.areas`.

## Fix
`reads.ts`: the probe and the presence check are one read (the check a subselect of the water's own row; `sliceKeys`
still routes it by `item_ord`, the table named is whole in every slice). `display.areas` is a whole-once read like the
statics (`areaWords`), asked by `warmRegsStore`. Answers unchanged. Counts: page 26 / 30 / 29, whole tap 40 / 41 / 43.
The two left are the first tap's presence check and the water's rows (the check is once a store).
