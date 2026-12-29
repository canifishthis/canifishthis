# T2098 — The spot page: a Rules button, today's answer and Add a visit

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2098 | The spot page: a Rules button, today's answer and Add a visit | OPEN | — | the change (app) |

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

## Acceptance
- Rules opens the part nearest to the spot and Back returns to the spot; a saved visit is in view and says so.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
