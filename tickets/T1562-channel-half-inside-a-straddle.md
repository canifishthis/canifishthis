# T1562 — Boundary waters: a side channel that joins a straddle at one end only

Status: OPEN — later (owner 2026-12-13: "add this as a future ticket to look into more"; not in 0.12.0)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1562 | Boundary waters: a side channel joining a straddle (a–b) at one end only | OPEN | — | look into how many there are and what the regs say; owner decides |

Release: future
Affects: data

Source: T1474 (PR #885). T1474 cuts a river at a (where a unit line meets it) and b (where it leaves); a–b is in both
units, and a side channel is in both only if it joins the river between a and b. A channel that leaves the river BEFORE a
(outside the straddle) and rejoins it BETWEEN a and b was built as one unit only (the one it lies in): both ends must
join between a and b (`A_JOIN_AT_A_OR_B_IS_BETWEEN` and the straddle in `pipeline/atlas/splits/straddle.py`).

## Work
Count these channels in a full atlas build (regions, MU groups, single MUs), draw the biggest few like
`tickets/T1474-files/t1474-after.png`, and check whether any regulation binds differently on them. Bring the owner the
count and pictures with two whole options (one unit as built / both units). Size: S.

## Owner
- [x] 2026-12-13 — Asked: "a side channel leaves the river BEFORE a (outside the straddle) and rejoins it BETWEEN a and
  b. Which regions does it get? Built today: only the one it lies in." → "One region but add this as a future ticket to
  look into more" (2026-12-13). T1474 keeps one region.
- [ ] 2026-12-13 — After the count and pictures: one unit or both?
