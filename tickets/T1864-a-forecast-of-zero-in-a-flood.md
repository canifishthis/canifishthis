# T1864 — A forecast of 0 for a river in flood is left out

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1864 | A forecast of 0 for a river in flood is left out | IN PROGRESS | — | the pull request, then a deploy of the feed worker |

Release: this release
Affects: both apps

Source: the bug hunt (r40-storm-1), live on 2026-12-24.

## What was wrong
The San Juan River ran at 367 m3/s, in flood. For Saturday the app said "Far lower than normal", fairly sure. The River Forecast Centre's CLEVER
model held the river at exactly 0 from Friday 7 AM. COFFEE said 297. The two are joined as a product, so the small number won. Four gauges on
running rivers had such hours that day: San Juan, Little Wedeene, Koksilah, Wakeman.

## What changes
`zeroDays` (feed worker, `gauges/change.ts`). On a river that runs now, CLEVER is left out of:
- a day in which it has an hour of exactly 0;
- the day that falls into it or climbs out of it, where the day ends (or starts) under a tenth of its highest hour;
- a day alone between two such days.

The other model speaks alone on those days. Where there is none, the day has no rank. The expected change is made from the same days.
On that day's files: the San Juan is "far higher" from Friday to Monday (364, 307, 316, 262 m3/s) and has no forecast after. The Wakeman keeps
its big rise on Sunday.

The first rule is the one on the owner's card. The other two were needed for Change: it still said "a big fall", from the hours just before the 0
and from one day between two zeros.

Not changed: a CLEVER chart still draws the line as it came, on 0. COFFEE's own zeros are on creeks that are nearly dry.

It goes live when the feed worker is deployed. No new app is needed.

## Owner
- [x] 2026-12-24 — Fix the wrong Saturday forecast on the San Juan River now? "Yes, fix it now"
