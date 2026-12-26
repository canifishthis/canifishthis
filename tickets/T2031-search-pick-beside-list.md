# T2031 — On a tablet or a computer, a water picked in search is not under the list

Status: IN PROGRESS — built on claude/T2031-list-cover

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2031 | On a tablet or a computer, a water picked in search is not under the list | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 97, card isbug-r97-desk-1 of the All findings page. Related: T1735 (the same on a phone), T48 (the list as a panel), T856 (the
rail over the map), T1630 (the water's page at the same widths).

## What was wrong
From 720 px wide the list of results is a panel of 440 px over the lower left of the map, and the map was told that nothing covers it. On an
upright iPad 32 to 50 % of a long river or lake was under the list, and a town's pin at its edge or under it; at 1440 px up to 23 %. In 1.0.0 too.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r97-desk-1 (no note). The card's fix: tell the map how wide the list is, so it puts the water in the free part;
  under about 900 px do as on a phone

## What it does now
- From 900 px wide (`LAYOUT_BREAKPOINTS.tablet`): the pick is framed right of the panel (`MapCover.left`). Narrower: above the list, as on a phone.
- The river is measured against that free part too (`uncovered`), and the computer's rail at the left is counted once: the map's camera already
  moves off it.
- A window halved in one step frames the pick again when the list has moved under it (`useCoverRefit`), unless the reader has moved the map.
- The web and the phone app read the same rule (`searchCover` in `SearchSheet.tsx`).
- With it, one line of T1630: `WindowWidthContext` is set in the split only, as its comment says ("a pane"), not at every width.
- No new words, no new look.

## Acceptance
- `ladder.test.ts` "(T2031)": the box lies right of the panel. `T2031.search-cover.test.ts`: the widths. `Search.shell.test.tsx`: what the map is told.
  `useCoverRefit.render.test.tsx`: framed again once, only when the cover changes.
- Tried in Chrome on staging data at 700, 768, 820, 900, 960, 1180, 1280 and 1440 px: ten rivers and lakes, 0 % under the list; four towns, the
  pin clear. Not tried on a real tablet.
