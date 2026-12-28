# T1793 — One function gives a water's answers, salmon and game fish apart

Status: DONE — merged 2026-12-25 (0c19de329, PR 1319)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1793 | One function gives a water's answers, salmon and game fish apart | DONE | 0c19de329 | — |

Release: this release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 1 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"
- [x] 2026-12-22 — Dawson, on the first wording ("one place decides open or closed"): "One open or closed makes no sense they are 2
  different rulesets... Can have no salmon but yes game fish. Not vise versa theo game fish closure means salmon closed too."
- [x] 2026-12-24 — Dawson, told that fixes 1, 2 and 5 are a risk before the release and that the cutoff may move: "Yes we should add it"
  (they go into 1.1.0)

## Work

1. One core function takes a water, a day, the book's rules and the DFO feed, and gives BOTH answers: salmon and game fish.
   Each follows its own rules. A closure of all game fish closes salmon too; a salmon closure never closes game fish.
2. The water page, a fish's page, the map, search and the website read it.
3. A test asks all five for the same water and day and compares them, with salmon closed and game fish open among the cases.

Checked first, on staging release r-82fc4a03690c, every stretch with rules of its own (905,854) on 366 days: a full day
closed to game fish is always closed to salmon too, with no exception. Closures for part of a day are the one gap
(bug r6-combos-2: four waters in late August).

## Built

- `@app/core` `answers.ts` (was `rowStatus.ts`): `sectionAnswers` gives a stretch's two answers, `waterAnswers` a whole water's (the search
  row's dots). DFO's closure of all fishing is read in one place (`finfishWords`), under the map, the row, the page, its fish and the website.
- `app/tools/both-answers.test.ts` asks the page, its Salmon card, a fish opened from it, both map views, the search row and the website about
  the same stretch on six days: the whole mini release, the same with an invented DFO closure of all fishing, and the named release (a sample,
  and every water DFO closes to all fishing on one of the days). `answers.test.ts` holds the row where a water's stretches differ. Fourteen
  faults put in on purpose were each caught. The readers share the lowest reads (`finfishWords`, `statusOn`), which have their own tests.
- Two changes, both to match the map, neither on any water of r-82fc4a03690c today (19,797 waters on 10 days, old against new, by the second
  review): on a day DFO closes all fishing in tidal water, the search row no longer says "closed" there, as the map and the page say neither;
  and a water all in no-access land with such a stretch says "No access" in the Salmon view, where it said nothing.
- Read on that release: no page holds stretches of which only some are closed by DFO (12 days of the year), so page and map agree there.
