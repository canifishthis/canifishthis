# T1426 — TestFlight 2026-12-05: five iPhone items (day buttons not highlighted, a table cell to highlight, endless scroll, a late key tab)

Status: OPEN — triaged by the owner 2026-12-08: all five items in 0.12.0 (lane `b012/4-tiles`); item 3 pictures first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1426 | TestFlight 2026-12-05: five iPhone items (day buttons, table highlight, endless scroll, key tab) | OPEN — 0.12.0 | — | 1, 2, 4: reproduce on main, fix; 3: web pictures, his pick, build; 5: measure on Mapbox, fix; both engines |

Source: five TestFlight feedback items from one tester on 0.11.0 (51), iOS 26, 2026-12-05 (six with the "min max" one,
which is T1417). The items, in the tester's order:
1. "The other days don't get highlighted when I click on them, but their descriptions change." (a day row; the same
   symptom as T1379 on the spot page: find which screen this is)
2. "Once I click 'pick a day' I'm no longer able to click the other days, like the buttons don't get highlighted." (a bug:
   the other day buttons stop answering after Pick a day)
3. A feature ask: when a condition is tapped, highlight the matching parameter in the table under "that day" and "last
   week".
4. "When I scroll down, it scrolls forever into the abyss": a screen with no end (a screenshot was sent: read it in
   TestFlight; find the screen)
5. On opening the app the game-fish and salmon icons take a moment to show, only the "key" tab is there at first; the
   tester also thinks the earlier arrangement was better (the second sentence is cut off in the report list: read it in
   TestFlight).

TestFlight feedback ids (cited so `python -m pipeline reports` reads them as ticketed): 1 `ANYWiuepbITJPrcQDL5aRaM`,
2 `ADWt4DbbW5a79EWhHAdbyOk`, 3 `ALGn42p_ecETCPDGWjNorQ0`, 4 `AAha1hop39fKx6BpJc-VMtI`, 5 `ADgDThy5BwNJIyHAnhfxBHU`; the
"min max" one, `ADg-iSAQxzEOrsBHPZQQntA`, is T1417's (feedback-log F78).

## Work
Read the five items and screenshots in App Store Connect > TestFlight > Feedback (the list view cuts long lines). Reproduce
1, 2 and 4 on an iPhone build; 3 and the second half of 5 are owner looks (ask with pictures, whole options). Rule 34
(aria-selected) and AGENTS 34c (the ui agent type) apply.

## Acceptance
Each item is fixed or answered on its row in `docs/play-production-access/feedback-log.md`; the day buttons show the
selected one and stay tappable; emulator and iPhone proof on both engines. Size: M. Owner: yes for 3 and 5.

## Owner
- [x] 2026-12-05 — which of these items to act on, and when: "not all that feedback will be used but a lot is
  important. feedback goes through me before anything." Show each item with its screenshot, one row at a time.
  → 2026-12-08 (dialog, no screenshots: they are in TestFlight): items 1+2 → "Fix in 0.12.0 (Recommended)" (reproduce
  on main first; T1379 #698 may have fixed the spot page's half; the Pick a day lock-up is its own bug). Item 3 →
  "Pictures now, build in 0.12.0" (web pictures A-D, his pick, then build on both engines). Item 4 → "Fix in 0.12.0
  (Recommended)". Item 5 → "recheck fix if slow. but make sure that we want all the ui buttons and menus to
  automatically switch as soon as you click on the new tab then the map will follow after" (on a tab tap the buttons,
  menus and key switch at once; the map's restyle follows; the arrangement stays).
