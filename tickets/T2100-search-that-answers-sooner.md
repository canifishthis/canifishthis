# T2100 — Search: the best match first, the answer in words, fewer steps

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2100 | Search: the best match first, the answer in words, fewer steps | OPEN | — | the change (app) |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-find-2: What should a tap on a water in search do? → "B: Tap twice" "Map is needed for a reason. Any water body with multiple parts should show map so a user can select the part they want to go to. So any with one part should go straight to regs." (2026-12-28)
- [x] 2026-12-28 — ui-find-6: In search, what comes first: towns or waters? → "A: Best match" (2026-12-28)
- [x] 2026-12-28 — ui-find-7: How should search say what the coloured dots mean? → "A: Word per row" (2026-12-28)
- [x] 2026-12-28 — ui-find-8: You search from Conditions. What should the water open on? → "A: Conditions" (2026-12-28)

## What was wrong
- **A water found in search takes too many taps to answer.** You type a lake, tap it, tap a small arrow, and tap “Show
  regulations for this part”. Only then you see Open or Closed.
- **Small places stand above the river that you typed.** For “fraser”, six places come first. The Fraser River starts
  three quarters down the screen.
- **In search, open or closed is only a small dot.** Each water has a dot 8 pixels wide, with no word. The key is
  hidden while you search.
- **Search from Conditions opens a page about rules.** On Conditions you search a river to see its water level. The
  page that opens has one big button: “Show regulations for this part”.

## Work
- ui-find-2: The first tap shows it on the map; a second tap, or the button Open, opens it.
- ui-find-6: A water with the exact name, then a town with the exact name, then the other waters.
- ui-find-7: Each dot has its word beside it.
- ui-find-8: A water with one part opens on Conditions; a longer river keeps its list, and the button says conditions.

## Acceptance
- A water with one part opens on the tab you came from; one with several parts opens on its Map with the list of parts.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
