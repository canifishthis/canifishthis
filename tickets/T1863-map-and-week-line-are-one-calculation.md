# T1863 — The week line under the map says what the map's colours say

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1863 | The week line under the map says what the map's colours say | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r40-storm-2).

## What was wrong
On 2026-12-24 the Klinaklini River was dark blue on the map for Monday, "far higher than normal". The line under the map said "normal". The line
had its own rule (T1189): only a gauge with a rank now could speak for a later day. The river's gauge (5,786 km2) was silent that morning, so a
creek of 23 km2 spoke for the whole watershed. 11 of 139 watersheds had such words. The Fraser at Mission never has a flow rank now, so the Lower
Fraser row could leave out the Fraser on any day.

## What changes
- `forecastGroup` (core `trust.ts`): each day is voted by every gauge with a number for it. It is the vote that colours the watersheds on the map
  (`basinStandings`), and a test holds the two equal for every watershed, day and quantity of a recorded feed.
- How sure a day is: the share of the watershed's gauges, by land and length of record, that have a number for it. All the gauges that speak on any
  day of the week count, not only today's. So when a big river stops forecasting on Tuesday, Wednesday is pale and a creek does not speak for it.
- Now is held to the same line. When only a creek has a number now, the sentence starts with the first forecast day: "Klinaklini River: high from
  Sun, very high from Wed". It does not set the creek's "low now" against the big river's days.
- The sentences "only other gauges forecast this day" and "only gauges with no reading today forecast this day" are gone: there is no such day now.

The card offered "forecast unsure" for these days. With one calculation the line can say the true words, so it says them.

## Owner
- [x] 2026-12-24 — Is this a bug? Yes: "We also need to make sure the code that generates colors is the same that produces the condition pages. Need to
  ujify it "
