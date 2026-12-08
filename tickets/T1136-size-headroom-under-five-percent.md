# T1136 — Size budgets with under 5% headroom: web conditions_open, web first_tap, water

Status: DONE (503b8e593) in batch 5b (b012/5b-feeds, 2026-12-07)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1136 | Size budgets with under 5% headroom: web conditions_open, web first_tap, water | DONE | 503b8e593 | — |

Source: the 0.10.0 chat, 2026-11-25 14:50 (the 0.10.0 release's size gates). Related: T905, T914, T1027.

Headroom left under the budgets on the 0.10.0 candidate: web `conditions_open` 2.8%, web `first_tap` 2.8%, water
3.4%. The next change of any size stops a release on a size gate.

Work: for each of the three, say what grew since 0.9.0 and by how much; then either cut it back (preferred: T914
is about the same bytes) or raise the budget with the reason written beside it. Nothing is raised silently.

Acceptance: each of the three has at least 10% headroom or a written reason. Severity: low (a release stop waiting
to happen). Model: Opus (with T914's lane). Size: S. Owner: no (a raised budget is shown to him).

## Findings (b012/5b)

Measured 2026-12-07 with `build.headroom()` (the gate's own numbers) on the live release r-cb33c6f1a341 (0.11.x) and, for
"since 0.9.0", on 0.9.0's r-0aec88ed3edb (old repo's data/release) and r-cdf4f2afe5fe. The budgets live in
`pipeline/deliver/release/contract.py` (WEB_BUDGET) and `build.py` (SIZE_GATES), emitted into `pack.generated.ts`.

Nothing grew since 0.9.0: every number is flat or slightly smaller. The headroom was already thin when the gates were
set (the last raise sized each gate to its release's number, not 10-15 % over).

| budget | 0.9.0 (r-0aec88ed3edb) | now (r-cb33c6f1a341) | headroom now | gate | new gate | headroom after |
|---|---|---|---|---|---|---|
| web conditions_open | 1,118,086 | 1,112,908 | 3.2 % | 1,150,000 | 1,250,000 | 11.0 % |
| web first_tap | 4,268,390 | 4,263,101 | 3.1 % | 4,400,000 | 4,800,000 | 11.2 % |
| water (file, gz) | 2,746,020 | 2,733,333 | 4.1 % | 2,850,000 | 3,050,000 | 10.4 % |

Decision: all three RAISED (shown to the owner), each with its reason written beside the number in contract.py / build.py.
A cut is not in this batch: each byte is a pipeline data file (conditions, flow-area, core, water, regs, salmon), not app/tools,
and T914 is about the first script's JavaScript evaluation, not these bytes. Follow-ups if a cut is wanted: T905 (salmon
head), a `water` column/dictionary trim, and conditions' per-gauge fields. Also seen, not in scope: `water-facts` sits at
3.4 % (241,393 of 250,000), the tightest file left; no ticket owns it yet.

Proof: `gate_problems` is empty and the three headrooms read 11.0 / 11.2 / 10.4 % on r-cb33c6f1a341 and r-b2770f72b495;
`pack.generated.ts` re-emitted; pytest (release gates, T796 pin updated to 4,800,000) and release-budget.test.ts green
(its live half skips: no release in the worktree).
