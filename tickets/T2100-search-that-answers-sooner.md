# T2100 — Search: the best match first, the answer in words, fewer steps

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2100 | Search: the best match first, the answer in words, fewer steps | IN PROGRESS | — | its pull request; line 52 of the phone checks |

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

## Built (2026-12-29)
- ui-find-2: `Hit` (the picked row and its button "Open" both open), the picked row at the list's top at every text size, where the list
  gets shorter. A quick double tap used to land on another water once the sheet moved: for 0.4 s after a pick a tap on that same place opens the picked
  water (`SECOND_TAP_MS`); every other place, and the panel's cross, works as always. Aloud, the picked row is the water's name and its button "Open …".
- One part or several is what the water's Map lists (`searchPartOf`): parts the screen joins are one, a split lake's areas several. A boundary place
  asks the same (`placePartOf`).
- ui-find-6: `resultGroups`; "Show all 6 places" is a step of `searchStep`. What was typed exactly, and
  whether a water was found by its letters, is `queryIndex`'s answer: "near hope" and "prince geor" have their town on top.
- ui-find-7: the key's words in the row, dots 10 px. With another day picked, closed names it as the key does ("Closed Jan 5"), and the open
  answers are their dot alone, on screen and aloud (`dotWord`; bug hunt u1-6): search shows no day on a phone, nor on Conditions.
- ui-find-8: `tabView`, `WATER_MAP_WORDS.show`.
- Tests: `T2100.search.shell`, `SearchSheet.day`, `searchPart`, `place`, `search`, `Search.keys.shell`, core `search` and `waterNav`.

## After the bug hunt (2026-12-29)
- 53 waters have one part with book rules and a tidal stretch (Tlell River: its lowest 5.8 km). They open on their Map as before, which shows where the part is; only waters with no tidal stretch go straight to the rules (`SearchPart.map`).

## Acceptance
- A water with one part opens on the tab you came from; one with several parts opens on its Map with the list of parts.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
