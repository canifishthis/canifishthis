# T1304 — Conditions card: a way back from Change, and day buttons that work

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1304 | Conditions card: a way back from Change, and day buttons that work | OPEN | — | after 0.10.0: reproduce A to C on staging, options with pictures to the owner, then build |

Owner 2026-11-29, looking at 0.10.0 on staging (for the next release): "in conditions when you have change selected on
map and click on an item it opens in change mode in card but then there is no obvious way to switch back. And also
the now forecast buttons are broken right now. First they jump around and second you can't select every forecast day
the slide across doesn't move to see the other days and it overflows in a way that is ugly. We need to work on this
ui flow."

## Seen (not yet reproduced by an agent)
- A. Map on Change (T1284), tap a water: the card opens in Change, and the card has no clear way back to a day
  (T1284 left the card's day list without Change on purpose, so the card shows a state it cannot set or leave).
- B. The card's Now / forecast buttons jump around when one is picked.
- C. Not every forecast day can be picked: the row does not slide to show the other days, and it overflows.

## Work
1. Reproduce A, B and C on staging (phone width, web and the emulator); pictures of each; find when B and C came in.
2. The flow as one design: 2 to 4 whole options with pictures to the owner (how the card shows and leaves Change;
   one fixed-size day row that scrolls or fits; what the map and the card share).
3. Build the picked option; a test pins that every day is reachable and that picking one moves no other button.

## Acceptance
From a card opened in Change, one obvious tap returns to a day. Every forecast day can be picked at phone width; the
row never overflows its card; no button moves when another is picked.

Depends: T1284, T1283. Size: M. Owner: picks the flow (step 2). Default: n/a.
