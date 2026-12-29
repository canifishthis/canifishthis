# T2103 — Conditions: rising or falling, an unsure forecast, a lake's own reading

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2103 | Conditions: rising or falling, an unsure forecast, a lake's own reading | OPEN | — | the change (app) |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-water-1: Show if the river is rising or falling, on the river page? → "A: Own line" (2026-12-28)
- [x] 2026-12-28 — ui-water-2: How should the map's day row show an unsure forecast? → "A: Unsure only" (2026-12-28)
- [x] 2026-12-28 — ui-water-11: What should the row under Change show? → "A: One sentence" (2026-12-28)
- [x] 2026-12-28 — ui-water-12: What should a lake with its own gauge show first? → "A: Answer first" (2026-12-28)

## What was wrong
- **A river page does not say if the water is rising or falling.** The Keogh River went from about 20 to 73 cubic
  metres a second in one day. Its page never says that the water rises. You must read the chart.
- **The map shows an unsure forecast as if it were sure.** The map says “Chilliwack River: low from Tue until the end
  of Sat” in full colour. The river’s own page says that the app is not sure.
- **Under Change, the row of days still shows high and low.** On the map, blue is now “rising” and brown is “falling”.
  In the row below it, blue is still “high” and brown is “low”.
- **A lake with its own gauge starts with “NO ESTIMATE”.** The page starts with “NO ESTIMATE” and two more sentences.
  The real answer, “9.50 m, Normal”, comes far below.

## Work
- ui-water-1: An arrow and the word Rising or Falling, on its own line under the number.
- ui-water-2: Pale days, and the words say only that the forecast is unsure.
- ui-water-11: One sentence about the next 10 days. No row of days.
- ui-water-12: A box with the answer: normal, the colour bar and the water level.

## Acceptance
- The row of days and the river page never say it differently.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
