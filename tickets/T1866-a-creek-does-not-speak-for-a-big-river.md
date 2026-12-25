# T1866 — A creek's forecast does not stand for the big river it flows into

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1866 | A creek's forecast does not stand for the big river it flows into | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r38-tabs-3).

## What was wrong
- On 2026-12-24 the Harrison's own gauges had no forecast. The app took the forecast of the Chehalis, a creek with 8% of its land, and said
  "A big rise expected. The app is fairly sure of the forecast." The Pitt and the Okanagan had the same.
- The app said "fairly sure" also where the Province's two forecasts of one gauge speak against each other.

## What changes
- `forecastFits` (core `trust.ts`): under a day ahead or Change, gauges on other waters answer only where they measure a fifth of the water's
  land or more together. Else: "No forecast for this river. The gauges with a forecast measure only a small part of its land." Under it, each
  creek's own forecast stands under its own name, and the map gives it no share. The map has no colour there. On the real release and that
  day's feed: 34 of about 12,200 kinds of place.
- `apart` (the feeds worker's `gauges/change.ts`, an optional key of the feed): on a day ahead, the two flood forecasts stand 4 times or more
  apart. Under Change, their highest or lowest flows in the days that both reach stand so far apart, or one doubles and the other halves. The app then says "The app is not sure of this forecast."
  and leaves out how sure it is. On that day's feed: 27 of the 120 gauges that have both, under Change.

## Not changed
- Today's answer from a creek: a reading is ranked against past years, and the page says which gauges it comes from.

## Owner
- [x] 2026-12-24 — Is this a bug, and may the page say "No forecast for this river", with the creek's forecast under its own name? Yes, on the
  findings page.
