# T2105 — The website on a computer and a tablet: one map, side by side

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2105 | The website on a computer and a tablet: one map, side by side | IN PROGRESS | — | its pull request; line 53 of the phone checks; the rest of ui-g-wide (below) |

Release: this release
Affects: web app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-wide-2: Which map should stand beside Facts on a computer? → "A: One Facts map" (2026-12-28)
- [x] 2026-12-28 — ui-wide-4: From what width should rules and map stand side by side? → "A: From 1100" (2026-12-28)
- [x] 2026-12-28 — ui-wide-5: What should replace the big button beside the rules? → "A: Nothing" (2026-12-28)
- [x] 2026-12-28 — ui-wide-1: On a computer, the mouse wheel gets stuck on Conditions. Should we fix this with the new words? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-wide-3: The search list drops to half height when you pick something. Should we fix this? → "Yes, fix it" (2026-12-28)
- [x] 2026-12-28 — ui-g-wide: Small repairs: computer and tablet. Do all of these? → "Yes, all" (2026-12-28)

## What was wrong
- **On a computer, Facts shows two maps of the same river.** The left side has a small map, and the big map stands
  right beside it. The first fact starts far down the page.
- **A tablet on its side gets a stretched page with no map.** The rules stand in a narrow column with empty space on
  both sides. A computer shows the map beside the rules.
- **On a computer, the biggest button does nothing.** “Show regulations for this part” is 728 pixels wide. When the
  rules are already open beside it, a press changes nothing.

## Work
- ui-wide-2: The big map becomes the Facts map with fish lines, numbers and Key; the small one goes away.
- ui-wide-4: Most tablets on their side and zoomed laptops get both; the map has at least 580 pixels.
- ui-wide-5: The button goes away, and the map gets about 60 pixels more.

- ui-wide-1: The wheel always moves the page. Ctrl with the wheel zooms the small map and the chart.
- ui-wide-3: Beside the map, the search list stays at full height. An upright phone keeps its half list.
- ui-g-wide: five small repairs.

## Built (2026-12-29)
- ui-wide-2: `DeskSplit` keeps the rules map and lays the Facts' own map (`WaterInfo`, `desk`) over it; the hidden one is inert. Both stay
  for the water, so a change of tab loads neither again. A water whose Facts have no map keeps the rules map.
- ui-wide-4: `DESK_FROM` 1100. An iPad held upright (1032 at most) keeps one side.
- ui-wide-5: no button in the pane; "Other parts of this water have different rules" lights the list for 1.5 s and gives it the keyboard.
- ui-wide-1: `leaveWheelToPage` (a map in a page that scrolls), `useChartWheel`; words "Ctrl and scroll to zoom. Point to read a value."
- ui-wide-3: `searchStaysTall`, the website only; an upright tablet under 1100 wide keeps its half list.
- The hidden one of the two maps takes no Back and no Escape (`PaneShownContext`): a list left open on Rules did, on Facts.
- ui-g-wide: Enter in search, beside the map: the water of that name, else the first row; again: it opens (`enterStop`). Escape closes the list of parts first; the fish buttons go on to a second line; the wide search list has no handle and no
  count of all waters; no Zoom buttons switch in a wide window; the word Key stays on a phone held sideways. The website only.
- Tests: `T2105.desk-facts.shell`, `T2105.search-height`, `T2105.wide-repairs`, `Search.keys.shell`, `SearchSheet.largeText`, `gestures.render`, `pageWheel.render`, `useMapInstance.errors`, `ConditionsChart`.

## Left (ui-g-wide)
- Layers and the calendar as side panels from 900 wide. Search right after the tabs for the keyboard. The list
  of spots held to 680 on an Android tablet (the app, not the website).

## After the bug hunt (2026-12-29)
- The Facts map's lock is as wide as the map (`infoMapLockAt`): on windows over about 2120 px the ends of a long lake were cut off.
- A list of parts that was closed stays closed when the window is made narrow and wide again.

## Acceptance
- Below 1100 wide a water's page does not change; the phone apps do not change.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
