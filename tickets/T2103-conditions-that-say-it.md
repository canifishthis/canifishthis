# T2103 — Conditions: rising or falling, an unsure forecast, a lake's own reading

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2103 | Conditions: rising or falling, an unsure forecast, a lake's own reading | IN PROGRESS — built, in its pull request | — | the merge; a look on a phone |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-water-1: Show if the river is rising or falling, on the river page? → "A: Own line" (2026-12-28)
- [x] 2026-12-28 — ui-water-2: How should the map's day row show an unsure forecast? → "A: Unsure only" (2026-12-28)
- [x] 2026-12-28 — ui-water-11: What should the row under Change show? → "A: One sentence" (2026-12-28)
- [x] 2026-12-28 — ui-water-12: What should a lake with its own gauge show first? → "A: Answer first" (2026-12-28)
- [x] 2026-12-28 — ui-water-10: The river in the row of days changes when the Key opens. Should we fix this? → "Yes, fix it"
- [x] 2026-12-28 — ui-water-13: After Change, the Level tab still shows the change. Should we fix this? → "Yes, fix it"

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

## Built (2026-12-29)
- ui-water-13: Level or Temp after Change goes to Now (`conditionsOptionPress`). A picked day is still kept.
- ui-water-10: the river is asked for by the days and the bar, without the open Key (`useMapRoom` `footCover`).
- ui-water-2: a day is pale where gauges with a marked forecast hold half of the vote, or where its word would change without them
  (`GroupForecastDay.doubt`). Both marks the river's page calls "not sure" count: far from the reading, and two forecasts apart.
- ui-water-11: one sentence, by the value and the headlines of the map and the page. It ends ", forecast unsure" by the same rule, and says
  "no forecast" where the map has no value. Where the forecasts stop before ten days, "In the next 10 days." is left out.
- ui-water-1: Rising, Steady or Falling by the gauge page's own rule. None on tidal level, on water that has turned, on an old reading, or
  under Change, whose headline has the same words.
- ui-water-12: the box, only for a current level that is ranked. Any other day, an unranked level or a flow gauge in a lake stays as it was.

## Not in it
- Under Change, a big rise that comes before a big fall is "a big rise expected" in the sentence; the river's page adds "then a fall".
- The folded list of watershed days on a river's page still names days in full where the map's row is now pale: it needs the owner's pick.
- Not counted: how many watersheds turn pale. Not checked: a lake with two gauges of its own, and any of it on a phone.
