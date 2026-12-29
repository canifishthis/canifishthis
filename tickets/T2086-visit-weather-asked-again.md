# T2086 — An empty weather answer for a visit is asked again

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2086 | An empty weather answer for a visit is asked again | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-weather on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A visit from a few days ago can keep an empty weather box for good. For a visit more than 36 hours old, the app asks the weather archive.
  If the archive has no values for that day yet, the app saves the empty answer as the weather and never asks again. Example: you fish on
  Saturday with no signal and open the app on Monday.

## Work
- An answer with no values does not count as weather. Visits already saved that way are asked for once more.

## Acceptance
- A test that fails today and pins this: Weather that is not there yet stays open and is asked for again. The week before the visit already
  works like this.

Size: S.
