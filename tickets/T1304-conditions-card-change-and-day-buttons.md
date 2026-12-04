# T1304 — Conditions card: a way back from Change, and day buttons that work
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1304 | Conditions card: a way back from Change, and day buttons that work | OPEN | — | after 0.10.0: reproduce A to C on staging, options with pictures to the owner, then build |

Owner 2026-11-29, on staging (0.10.0), for the next release: "in conditions when you have change selected on map and click on an item it opens in change mode in card but then there is no obvious way to switch back. And also the now forecast buttons are broken right now. First they jump around and second you can't select every forecast day the slide across doesn't move to see the other days and it overflows in a way that is ugly. We need to work on this ui flow."
Seen by him, not yet reproduced by an agent: A. map on Change (T1284), tap a water: the card opens in Change with no clear way back to a day (T1284 left the card's day list without Change on purpose). B. the card's Now / forecast buttons jump when one is picked. C. not every forecast day can be picked: the row does not slide, and it overflows.
Work: 1. reproduce A, B, C (phone width, web and emulator), with pictures; find when B and C came in. 2. the flow as one design: 2 to 4 whole options with pictures to the owner. 3. build the pick.
Acceptance: from a card opened in Change one obvious tap returns to a day; every forecast day can be picked at phone width; the row never overflows; no button moves when another is picked; pinned by a test.
Depends: T1284, T1283. Size: M. Owner: picks the flow. Default: n/a.

## Owner
- [x] 2026-12-04 — The flow (T1399 Q5, picture): "A: 4th segment + Key chip (Recommended)": Flow | Level | Temp | Change in
  one picker, shown in the card too, so tapping Flow is the way back; the key moves into the one Key chip. Built in T1399.
