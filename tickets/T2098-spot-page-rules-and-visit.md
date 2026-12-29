# T2098 — The spot page: a Rules button, today's answer and Add a visit

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2098 | The spot page: a Rules button, today's answer and Add a visit | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-spots-2: How should a saved spot lead to its rules? → "B: Rules + today" (2026-12-28)
- [x] 2026-12-28 — ui-spots-5: Where should the Add a visit button be? → "A: At the bottom" (2026-12-28)

## What was wrong
- **A saved spot has no way to its rules.** The page of a spot has Map, Parking and Share. To read the rules you must
  open the map and hit the thin river line.
- **Add a visit is small text, a full screen down.** The link is under the forecast and a tall box. After a save, the
  page goes to the top and does not say that it was saved.

## Work
- ui-spots-2: The same buttons, and one line under the name says Open today or Closed today.
- ui-spots-5: The button stays above the tabs while you scroll.

## What it does now
- **Rules** opens the water's Rules at the part nearest to the spot (`WaterOpener.spotRules`); where only tidal water
  reaches the spot (the Fraser at New Westminster), at its tidal part, as a tap on the map there; beyond the border there is no button (`spotOffBook`). Back and × return to the spot, and × says its
  name. An edit or a visit's page opened while the part is still looked up ends that look-up: no water opens over typed words. Parking is there only when a parking place is saved; four buttons stand two by two.
- **Open today / Closed today** (`spotTodayAt`, beside the coming days' closures and from the same page). It is said only when every part near
  the spot has the same answer. Closed: nothing may be fished, salmon included. Open: the Rules page says open; one kind may still be closed.
  No line: closed for game fish while salmon is open or not known, a part that is tidal or outside B.C., closed to this angler alone, a
  closure on a part no map draws, one side of the river closed (the Kitimat by its hatchery),
  no fishing for game fish at some hours of the day (the Slocan, noon to midnight; a night closure keeps the line: core `closedAtDayHours`), land nobody may enter, an in-season notice, DFO's closures not read in time, a book that has ended.
  A split lake's other areas in reach are asked too: another answer there, no line. **Limit:** the coming days (`closedDaysAt`, T2088) still ask
  the spot's own area alone, so by the edge of a closed area a day can be marked best. The line's room stays when no answer comes.
- **Add a visit** is a full button under the page, also on a spot opened over a water (back is the spot; the water is left, as by Rules). After a save the page opens at the visits, under "Visit saved" (`useKeepInView`).
- Built on T2088 (its days, `barredOf`, `regsLapsedOn`) and T2097; guards: the tests named "(T2098)", `useKeepInView.test.tsx`,
  `Shell.visitSaved.test.tsx`, `Shell.spotRules.test.tsx`.

## After review (2026-12-29)
- No "Open today" when the in-season changes were last read more than 30 hours ago: a closure posted since is not in the app (`useSpotToday`, `inSeasonOldAt`).

## Acceptance
- Rules opens the part nearest to the spot and Back returns to the spot; a saved visit is in view and says so.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
