# T2032 — "Best" marks only a day that is really better

Status: DONE — merged 2026-12-26 (e0011e8fe99, PR 1428)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2032 | "Best" marks only a day that is really better | DONE | e0011e8fe99 | — |

Release: this release
Affects: both apps

Source: bug hunt round 101, card isbug-r101-open-3 of the All findings page. Related: T284 (the mark), T294 (days by your ratings), T1989.

## What was wrong
A saved spot with one visit of 1 star gave each of the next five days 1.0 star, marked today "Best", and said "Poor" on the card below. The mark
went to the first day with the highest number, with no look at equal days and no lowest limit. In 1.0.0 too.

## Owner
- [x] 2026-12-25 — "Yes, fix it: “Best” shows only on a day that is better than the others and has 3 stars or more." (isbug-r101-open-3, no note)

## What it does now
- Core `bestDate` (`app/packages/core/src/spotVisits.ts`): the one day with more stars than every other day, and at least 3. If two days share the
  highest number, neither is marked. If no other day has stars, there is nothing to be better than, so no mark.
- With no best day, the first day with a score is open under the tiles.
- Not changed: "Closest to your visit", for a spot with no rated visit. That is a likeness in per cent, not stars.
- No new words.

## Acceptance
- `spotVisits.test.ts`, `visits.test.ts` and `SpotDays.test.tsx`, "(T2032)".
