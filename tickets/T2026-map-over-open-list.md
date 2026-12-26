# T2026 — The map stays in view over the open list of parts, and a turned Facts page stays in its place

Status: IN PROGRESS — built, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2026 | The map stays in view over the open list of parts, and a turned Facts page stays in its place | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r102-low-1 and r101-open-5 (2026-12-25). A river with parts opens from search with its list open: on an iPhone in Safari (390 x 664) the map
had 19 px, at 320 x 568 none. And turning an iPad or a phone put the Facts page back at its start: one column and two are two trees.

## Owner
- [x] 2026-12-25 — isbug-r102-low-1: yes to "The map keeps about a third of the window. The list still opens with the river." No note.
- [x] 2026-12-25 — isbug-r101-open-5: yes to "The page stays at the same place". No note.

## Built
- `water/partsRoom.ts`: an upright phone's map has a third of the window first, the list what is left (two names at least, 232 px at most), and "Show
  regulations" stays in view. Where that is short, the report link is not drawn while the list is open.
- Under 384 px of room below the header (a window about 530 high) the page is the short card that scrolls, as in a low window (T1687).
- `keptPlace.ts`: Facts remembers where the reader was, and the new scroller goes there. A turned browser moves the old scroller first, to follow its text in
  the new width; that move is not taken for the reader's.
- Not changed: two columns (T2024), and the map pane of a computer's page.

## Checked
- In Chrome on staging data, the Fraser with its list open. Map: 219 px at 390 x 664 (was 19), 204 at 360 x 640 (was 13), 132 at 320 x 568 (was 0; a third does not
  fit there), 271 at 390 x 844 (was 217), 127 in the short card at 360 x 520.
- Facts of the Chilliwack scrolled to 300: still 300 after 390 x 844 to sideways and back, 820 x 1180 to sideways and back, and to 1366 x 900 and back.
- `partsRoom.test.ts`, `T2026.kept-place.test.tsx`, the tests of the Map tab and Facts. Not tried on a phone or in Safari.
