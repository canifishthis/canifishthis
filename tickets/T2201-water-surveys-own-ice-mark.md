# T2201 — A gauge that Water Survey marks as iced is in ice in the app too

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2201 | A gauge that Water Survey marks as iced is in ice in the app too | IN PROGRESS | | The merge and a staging deploy of the feeds worker |

Release: this release
Affects: both apps

## Owner
- [x] 2027-01-02 — on a card, "Use Water Survey's own ice mark for gauges in the app?": "Yes, in 1.1.0" ("The app's look and words stay as they are").

## Why
The worker guessed ice from cold water and a high reading (T1845, T2085), as the files that it reads do not mark ice. Water Office's web service does: each flow has a grade, and 10
is "ICE: data for which ice conditions and processes may have caused backwater". On 2027-01-02 it marked 43 of 427 gauges. The guess had found 20 of them, and 8 of the other 23
ranked in the highest quarter for the season.

## What it does now
- Each gauge run also asks Water Office for the flows of the last six hours: 6 requests, 1.4 MB. A gauge whose newest flow has grade 10 gets the same `ice` as before, whatever its rank.
- Its word marks no gauge whose water is measured warmer than 1 °C, and none from May to September: a mark left on must not hide a flood.
- No grade is no sign of open water, for many iced gauges have none. The old rules go on and end a mark as before.
- Where a request fails, the last run's mark stands in for a day (`ice_last.json`, private). Where no temperature came at all, Water Office is down and is not asked again.
- Code: `app/workers/feeds/src/gauges/iceTold.ts`, `iceGate` in `publish.ts`. No new key or word in the feed, so the 1.0.0 app reads it too.

## Tested
- Live on 2027-01-02 against staging's index: 61 gauges in ice before, 84 now, all 43 among them.
- `gauges.ice.test.ts` and `gauges.robust.test.ts` "(T2201)".

## What follows from it
- A gauge in ice has no rank, so the creeks around it take their flow from fewer gauges, as with every iced gauge.
- Once marked, a gauge stays so until its water, or a neighbour's, is measured above 1 °C, also if Water Survey takes its mark off earlier.

Size: S.
