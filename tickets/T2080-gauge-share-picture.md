# T2080 — A gauge's share picture: the sentence is whole, and a flow has no scale below 0

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2080 | A gauge's share picture: the sentence is whole, and a flow has no scale below 0 | IN PROGRESS | — | the merge |

Release: this release
Affects: web app

Source: bug hunt round 115 (r115-since-1) and share-zero-1 of the All findings page. Related: T2028, T2051.

## Owner
- [x] 2026-12-27 — "we also need to fix the rest of the bugs"; on the findings page yes, no note (day not known), to "The sentence takes two
  lines." (r115-since-1) and "The scale of a flow never goes below 0, and it stays close to the reading." (share-zero-1)

## What was wrong
- A gauge with no reading said "The live feed has no reading for this…": the line was cut to its column.
- A flow that did not change all week got a scale one m³/s each way, so a small creek showed "-0.5, 0, 0.5".

## What it does now (`app/workers/feeds/src/gauges/card/card.ts`)
- The sentence takes as many lines as it needs.
- `rangeOf`: a flow that did not change gets a tenth of itself each way (0 to 0.1 for a dry creek), and no flow's scale starts below 0.
- Kept: a level's scale, and a gauge whose own flow readings are below 0 (the tide turns the river).
- `CARD_REV` is 6: the feeds worker draws every picture once more after its deploy.

## Acceptance
- "(T2080)" in `app/workers/feeds/test/cards.test.ts`; both pictures looked at.
