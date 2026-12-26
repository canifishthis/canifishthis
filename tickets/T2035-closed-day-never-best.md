# T2035 — A closed day at a saved spot says "Closed" and is never the best day

Status: IN PROGRESS — built on fix/T2035-closed-day-not-best

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2035 | A closed day at a saved spot says "Closed" and is never the best day | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 111, card isbug-r111-weather-1 of the All findings page. Live in 1.0.0. Related: T2032 (the mark), T294, T1476.

## What was wrong
A spot on Spius Creek, seen on December 28, called Friday January 1 "Best", 5.0 stars, "Great". The same app's Rules say that day is closed to all
fishing, until September 30. Nothing in the spot's days looked at the rules. About 1,700 waters close on January 1.

## Owner
- [x] 2026-12-26 — yes, no note, to "A closed day says “Closed” and is never “Best”." The card's fix: "A closed day says “Closed” and gets no “Best”.
  The best day is then one of the open days." (isbug-r111-weather-1)

## What it does now
- `app/packages/ui/src/spotRules.ts` asks the Regulations page's own answer (`buildRegsPage`, and DFO's finfish closures) for each coming day,
  for who is fishing. No rule is written again there.
- A closed day says "Closed" under its stars, and in the box below in place of "Good". It is never "Best", and with no rated visit never the day
  closest to the visit. The best day is picked from the open days alone.
- A spot with no rated visit: a closed day's tile has no colour and says "Closed".
- A spot keeps its water, not its part (AGENTS 5). So every part whose box is within 500 m is asked:
  all closed: "Closed". Some closed: no word, and no "Best" that day. None near: all the parts of the water.
  A part closed all year counts only where it is the nearest one, or the only one: a side channel would else take "Best" from a whole river.
  A part with no rules in the book (tidal, outside B.C.) is never known to be closed, so near one a spot never says "Closed".
- Until the rules are read, or when they cannot be read (offline, not saved), no day is "Best". It is read again when the phone is back online.
- One new word on this screen, "Closed", from his card.

## Not covered
- The nearest part is an estimate (its ends and middle, joined by straight lines). On a hard bend a spot on a stretch closed all year can be read as
  on the open part beside it.
- A spot on a stream with no name keeps no water, so its rules cannot be asked: its days are as before.
- In-season notices of the Province are not part of the page's answer anywhere in the app, so not here.

## Second review (2026-12-26, W69)
It found a tidal spot called "Closed" from the rules upstream, no test of the DFO half, and the wait on a slow DFO feed: all three mended.

## Acceptance
- `spotRules.render.test.tsx`, and "(T2035)" in `visits.test.ts`, `SpotDays.test.tsx` and `SpotPages.render.test.tsx`.
- Tried in Chrome, 390 and 320 wide, on staging data with the clock at December 28: Friday "Closed", Thursday "Best". Not tried on a phone.
