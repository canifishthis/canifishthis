# T2086 — An empty weather answer for a visit is asked again

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2086 | An empty weather answer for a visit is asked again | IN PROGRESS | — | the merge |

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

## What it does now
- An answer with no values is not saved as weather. The visit says "not recorded" and shows Refresh, with the words it already had.
- A visit up to 5 days old asks the forecast service, as the week before does. An older one asks the archive first, and the forecast
  service (up to 92 days back) only for an hour the archive left empty. A value that is there stays.
- A visit saved with an empty answer, also by 1.0.0 or put back from a backup, is asked for again. So is one empty hour beside full ones.
- The asking ends. After 92 days only the archive can answer, and its empty answer is then settled and not asked again. Until then the
  tries are those the app already makes: on opening, then every 10 minutes while the app is on the screen.
- A failed ask (no signal, service down) settles nothing.

## Acceptance
- A test that fails today and pins this: Weather that is not there yet stays open and is asked for again. The week before the visit already
  works like this.
- "(T2086)" in `weather.test.ts` (10 tests) and `visits.test.ts` (a visit moved to another day): they fail on the old code.
- Not checked: the real weather service, which cannot be reached from the cloud. Its lines in `T1600-files/cloud-mac-checks.md` does that.

Size: S.
