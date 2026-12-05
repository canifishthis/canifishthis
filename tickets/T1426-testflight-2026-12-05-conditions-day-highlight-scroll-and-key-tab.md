# T1426 — TestFlight 2026-12-05: five iPhone items (day buttons not highlighted, a table cell to highlight, endless scroll, a late key tab)

Status: OPEN — WAITS ON THE OWNER'S TRIAGE (owner 2026-12-05: "feedback goes through me before anything"): no work until he picks which items to act on; filed from `pipeline reports` 2026-12-05; none reproduced yet

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1426 | TestFlight 2026-12-05: five iPhone items (day buttons, table highlight, endless scroll, key tab) | OPEN — 0.12.0 | — | reproduce each on iPhone (0.11.0 build 51); fix; prove on both engines |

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

## Work
Read the five items and screenshots in App Store Connect > TestFlight > Feedback (the list view cuts long lines). Reproduce
1, 2 and 4 on an iPhone build; 3 and the second half of 5 are owner looks (ask with pictures, whole options). Rule 34
(aria-selected) and AGENTS 34c (the ui agent type) apply.

## Acceptance
Each item is fixed or answered on its row in `docs/play-production-access/feedback-log.md`; the day buttons show the
selected one and stay tappable; emulator and iPhone proof on both engines. Size: M. Owner: yes for 3 and 5.

## Owner
- [ ] 2026-12-05 — which of these items to act on, and when: "not all that feedback will be used but a lot is
  important. feedback goes through me before anything." Show each item with its screenshot, one row at a time.
