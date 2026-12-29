# T2083 — A DFO page that could not be read is told, and one new row holds no region

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2083 | A DFO page that could not be read is told, and one new row holds no region | OPEN | — | the fix (feeds worker, app) |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-dfo-held, hunt-dfo-small on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- No “last checked” warning when a DFO page opens but the app cannot read it. When DFO rebuilds a region’s salmon page and the app cannot
  follow it, the app keeps the old rules but still marks the page as checked today. In a test, a full closure posted on October 29 was still
  missing on November 20, and the map and the water page gave no warning. Only small words on the Salmon card said that the region could not
  be read.
- One new or reworded DFO row can stop salmon updates for a whole small region. If the number of places on a DFO page changes by more than a
  fifth, or more than a quarter are unknown, the app stops taking that region’s changes. Regions 4, 5A, 7 and 8 list only one to three
  places, so one added row is enough. DFO did reword the places of Regions 5A and 7 in August 2025.

## Work
- Keep the time of the last page that was really used, and let the map, the water page, the Salmon card and More all show that time. Tell
  you again each day while a region is held.
- Stop a region only when several places change, not one or two. Keep the stop for a page that really looks broken.

## Acceptance
- A test that fails today and pins this: The “DFO closures last checked” warning counts from the last day the rules were really read.
- A test that fails today and pins this: One new or reworded row is read as in the big regions: known places stay up to date, and the new
  place is listed as not on the map yet.

Size: S.
