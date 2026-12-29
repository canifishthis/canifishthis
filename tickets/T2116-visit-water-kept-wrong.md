# T2116 — A visit keeps no wrong or empty water numbers for good

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2116 | A visit keeps no wrong or empty water numbers for good | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt n2-1, n2-2 and n2-3, 2026-12-29.

## Owner
- [x] 2026-12-29 — "Yes, fix it" on the findings page, for all three: "keep the number, and do not say high or low" (ice), "use no reading that is
  so old" (a silent gauge), "ask again later" (last fall).

## What was wrong
- In frost, a visit written down some hours later said "Very high", while the river's page gives no answer because of ice.
- The refresh of a visit filled in a reading of a gauge that had been silent for more than 8 hours. The save itself refuses one.
- For days the archive has not published yet, the gauge estimate and the week before the visit were stored as "nothing" for good.

## What it does now
- A gauge that the feed marks with ice ranks no hour of that day. The flow is kept.
- The refresh takes a reading by the same age rule as the save.
- A day the archive has not published yet, at most two years back, is asked again every two weeks, with no line and no button on the page. That is
  the estimate where no gauge of it had a flow, and a day of the week before. (`unpublished`: when it was asked last. The estimate keeps
  its gauges beside it, because an estimate without a flow no longer knows which gauge leads.)
- Whether a gauge is in ice could not be read: no hour of it is ranked yet, and it is asked again.
- Left: a visit already stored as "nothing" stays so. Visits of a PAST day in ice are still ranked (T1845: no file says which past days had ice).

## Acceptance
- [x] New tests in `hourFlow.test.ts`, `dayFlow.test.ts`, `leadup.test.ts`.
