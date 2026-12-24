# T1865 — "Rising" and "rises then falls" agree with the line in the chart

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1865 | "Rising" and "rises then falls" agree with the line in the chart | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r40-storm-3, r40-storm-4).

## What was wrong
- After a storm that rose and fell inside a day, a gauge said "rising" while its water dropped. The word looked only at the reading a day before.
  On 2026-12-24 the Zeballos stood at 74 m3/s, with 121 six hours before and 26 the day before. 18 of 291 gauges were like that.
- Under Change, the short words of a forecast that goes both ways were always "rises then falls", also at Pemberton Creek, which was to fall by
  Saturday and rise to 9 times its flow on Tuesday.

## What changes
- `trendOf` (core `gaugePage.ts`): the word of the day stays only where the last six hours do not speak against it, nor the top (or
  the low) since: 10% off it, the water has turned (2 cm for a level). Else the reading has no such
  word. Flow and level both.
- `changeShort` (core `change.ts`): "falls, then rises to 9× (Tue)" where the low comes first.

## Owner
- [x] 2026-12-24 — Are these bugs, and may the words be as on the cards? Yes, to both, on the findings page.
