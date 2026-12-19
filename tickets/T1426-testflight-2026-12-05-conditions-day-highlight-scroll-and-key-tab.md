# T1426 — TestFlight 2026-12-05: five iPhone items (day buttons not highlighted, a table cell to highlight, endless scroll, a late key tab)

Status: PARTIAL (left (Claude): item 4, the endless scroll, after 0.12.0; its lead is under ## Result) — 0.12.0 carries 1, 2, 5; 3 declined

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1426 | TestFlight 2026-12-05: five iPhone items (day buttons, table highlight, endless scroll, key tab) | PARTIAL | c37703d40, e84b6d49f | left (Claude): item 4 (endless scroll), after 0.12.0 |

Release: this release
Affects: mobile app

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
- [x] 2026-12-08 — Item 3 look (web pictures Today | A row lit | B row lit + scroll | C one cell, shown in chat, batch 4)
  → "Today: no change": tapping a condition tile does nothing; item 3 is not built.

## Result (batch 4, 2026-12-08)
- Items 1 and 2: the iPhone keyboard bar (`KeyboardBar.native.tsx`) sat over the day buttons and took their taps after
  "Pick a day"; it now sits in a zero-size holder that takes no touches (c37703d40, test mutation-checked; iPhone
  checked 2026-12-08).
- Item 5: the Game fish | Salmon strip draws at once, not after the salmon read (e84b6d49f); the arrangement stays.
- Item 3: declined by the owner (no change).
- Item 4 is NOT fixed in 0.12.0 (the owner merged the batch without more phone runs, 2026-12-08). The iPhone run saw
  the visit page scroll on into blank space; the lead is the ScrollView's keyboard inset
  (`automaticallyAdjustKeyboardInsets` in `PageFrame.tsx`) left after the keyboard closes. Feedback F82 stays open.
