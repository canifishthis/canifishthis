# T1485 — More: the "Refresh data" line runs to the screen's right edge on a phone-width screen

Status: IN REVIEW — 0.12.1 (owner 2026-12-09); owner: see ## Owner (the built fix, pictures in the ticket's files)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1485 | More: the "Refresh data" line runs to the screen's right edge on a phone-width screen | IN REVIEW | 0ea944a75 | review; pictures T1485-files/after-more-360.jpg (box right edge 344 of 360, was 360) |

Source: T1481 UI sweep, 2026-12-09, web app at 390 wide (`T1485-files/web-390-refresh-line-edge.png`). On More, the
Refresh data row's text ends at x 389–392 of 390: no right margin, the last letters touch or pass the edge. At 320
it is cut with an ellipsis.

Built 2026-12-11 (0.12.1 lane A): the line keeps the page margin and wraps (no line cap). Web: the label box ends at 344 of 360 (was 360); `T1485-files/after-more-360.jpg`. iPhone: `after-ios-normal-more.jpg`, `after-ios-a11y-more.jpg` (largest accessibility size). Android at text 2.0: `after-android-text2-more.jpg`.

## Owner
- [ ] 2026-12-11 — The built fix looks right (pictures in T1499-files and this ticket's files)?
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)

## Work
Give the row the page's right padding and let its text wrap (no ellipsis on words a reader needs; words come from
`app/packages/core/src/more.ts`). Check both phones at largest text too. Size: XS.
