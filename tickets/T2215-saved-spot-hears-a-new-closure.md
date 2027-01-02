# T2215 — A saved spot hears a new in-season closure

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2215 | A saved spot hears a new in-season closure | IN PROGRESS | | The Mac's look on both phones, the merge |

Release: this release
Affects: both apps

Source: the bug hunt of 2027-01-02, two cards of the findings page (`hunt3-rules-spot-notices`, `hunt3-conditions-spot-notice`).

## Owner
- [x] 2027-01-02 — "Yes for fixing them", to the four serious bugs of that day, this one among them ("a saved spot misses a new closure").
  The cards' fix: "Hand the notices to the spot page, and never say “Best” on a day with a closure."

## What was wrong
- The spot's page said "Open today" on a river an in-season notice had closed, and when the notices were days old or had not come. T2098 built
  the check, but `Shell.tsx` drew the spot's page outside `InSeasonContext`, so it never saw a notice. Its tests handed the notices over themselves.
- The coming days (`useSpotRules`, T2035) never asked the notices, so a closed day could be "Best".

## What it does now
- The spot's page is inside `withInSeason`, as the map and the water pages are.
- `closedDaysAt` takes the notices in force on each coming day (`noticedDays`). On a part one covers, a day that is open by the book is "partly": no
  new word, and no "Best". A day the book closes still says "Closed". A notice still to come counts from its first day, for "Open today" too.
- **Any notice counts, not only "No fishing".** The app never reads a notice's words as an answer, and one worded in a new way would be missed. So a
  river with a notice on, say, its bait has no "Best" either, until the book holds the notice.
- While the notices are not read, or were last read more than 30 hours ago, no day is "Best", by the same rule as "Open today".

## Second review (2027-01-02, W69)
Three faults mended: "Open today" stayed when a known notice was put on the spot's water while it was open; a notice that could not be placed took
"Closed" from the days; a notice still to come took "Open today" away.

## Not covered
- A new notice nobody has linked to its water yet: the app cannot know which river it is on, so the spot says what it did. The bell lists it.
- A spot on a creek with no name keeps no water, so no notice can be asked (card `hunt3-rules-spot-best`, not answered).
- The stars and the word under them ("5.0★ Great") stay on a day with a notice. They tell of the weather and flow.
- By the edge of a split lake's other area the coming days ask the spot's own area alone (T2098's limit).

## Acceptance
- `Shell.spotNotices.test.tsx`: through the whole Shell with the app's own feed source. It fails with either half of the fix taken out.
- "(T2215)" in `spotRules.render.test.tsx`: the days before, in and after a notice, a notice on one stretch, notices not read.
