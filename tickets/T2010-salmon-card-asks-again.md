# T2010 — Lost salmon rules come by themselves

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2010 | Lost salmon rules come by themselves | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r89-joined-5` (bug hunt round 89).

## The bug
Vedder River on a weak line: the salmon file is lost, then the line is good and the file comes. The notice about DFO's closures goes by itself (T1972),
but "The app could not load Salmon rules" stayed until "Try again" was pressed. The card asked again only on the button, or when the device had been offline.

## Built
- The card asks again by itself after 15 seconds, then less and less often, and at once when the device comes back online (`useAskAgain`, `useRetried`:
  the same as the closures, T1972, and access information, T1976).
- The line stays until the card is in, so it does not come and go with every try.
- How the line looks is T2012.

## Owner
- [x] 2026-12-25 — isbug-r89-joined-5: yes. Note: "Make the it didn't load look better too"
