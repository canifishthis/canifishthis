# T1862 — A big rise that comes before a big fall is said first

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1862 | A big rise that comes before a big fall is said first | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r38-tabs-1).

## What was wrong
On 2026-12-24 the Change page of the Wakeman River said "A big fall expected". The river was to rise to 7 times its flow on Sunday, and to fall
after that. The feed told only the end farther from today's flow, and the map painted the river as falling. 11 gauges were like that on that day.

## What changes
- Feed (`summaryOf`, `app/workers/feeds/src/gauges/change.ts`): where a rise to twice the flow or more comes on an earlier day than a big fall, the
  gauge's change is the rise and its day, with the new mark `thenFalls`. The map reads the same number, so it shows the rise. An app of today
  does not know the mark: it says "A big rise expected" and paints the rise.
- App (`riseThenFall`, core `changeWords.ts`): the headline says both, "A big rise by Sunday, then a fall". It is said where such gauges make half
  of the spot's answer or more, by the last of their days. The day is said as in the gauge's own sentence ("today", "by tomorrow", "by Friday,
  January 1").

The words are those of the owner's card. The feed worker needs no new release of the app: it helps when it is deployed.

## Owner
- [x] 2026-12-24 — Is this a bug, and may the headline say "A big rise by Sunday, then a fall", with the rise on the map? Yes, on the findings page.
