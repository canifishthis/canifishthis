# T1426 — TestFlight 2026-12-05: five iPhone items (day buttons not highlighted, a table cell to highlight, endless scroll, a late key tab)

Status: PARTIAL (left (Claude): item 4, the endless scroll: not reproduced on the simulator 2026-12-30, under ## Item 4) — 0.12.0 carries 1, 2, 5; 3 declined

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1426 | TestFlight 2026-12-05: five iPhone items (day buttons, table highlight, endless scroll, key tab) | PARTIAL | c37703d40, e84b6d49f | left (Claude): item 4 (endless scroll): not reproduced on the simulator; open until it is seen again |

Release: this release
Affects: mobile app

Source: five TestFlight feedback items from one tester on 0.11.0 (51), iOS 26, 2026-12-05 (six with the "min max" one,
which is T1417). The items, in the tester's order:
1. A tapped day does not look selected, though its words change. (a day row; the same
   symptom as T1379 on the spot page: find which screen this is)
2. After "Pick a day" the other days can no longer be tapped and do not look selected. (a bug:
   the other day buttons stop answering after Pick a day)
3. A feature ask: when a condition is tapped, highlight the matching parameter in the table under "that day" and "last
   week".
4. A screen scrolls down with no end (a screenshot was sent: read it in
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

## Item 4, read again in the cloud (2026-12-29)
Owner 2026-12-29: "Build them now for rc 4". Not built: the cause is not proven, and a fix could not be checked without an iPhone.
- The lead (React Native keeping the keyboard's room on a reused scroll view) does not hold for the version the app is on: in 0.88.0
  `RCTScrollViewComponentView.mm` clears `contentInset` when a view is reused, and the keyboard's close sets it to 0. 0.12.0 had 0.88.0 too.
- Not ruled out: the page stays scrolled to where the longer edit page ended, when Save puts the shorter saved page in its place.
- On the Mac: `run-ios.mjs t1426` with `T1426_ITEMS=4` on rc 3's build (software keyboard on). It types a note, saves from the bar on the keyboard,
  and scrolls to the end, three ways. If a page ends blank: note which of the three, the scroll's `contentInset.bottom` and
  `contentOffset.y`, then fix. If none does, by script and by hand, the item closes.
- Tried on the Mac 2026-12-30 (rc 3's code, e44050cf8, iPhone 17 simulator, iOS 26.5, software keyboard): it did not appear in any try. Add a visit and Save, Edit and
  Save on the keyboard bar, Edit with the keyboard dragged away, long notes, folds opened, the last fold closed at the end.
  Not tested: a real iPhone, and going to the search or the problem report and back. It stays open.
- Found on the way: no "Save visit" bar above the keyboard right after a new spot is saved (T2155).
