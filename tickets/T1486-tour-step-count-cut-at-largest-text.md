# T1486 — Tour card: the step count is cut to ".." at largest text

Status: IN REVIEW — 0.12.1 (owner 2026-12-09); owner: see ## Owner (the built fix, pictures in the ticket's files)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1486 | Tour card: the step count is cut to ".." at largest text | IN REVIEW | 20d3177d2 | review; pictures T1486-files/after-tour-360.jpg (web) |

Source: T1481 UI sweep, 2026-12-09, Android (n1_pixel_b, 0.12.0 batch 4) at font scale 2.0, display size large
(`T1486-files/android-font2-tour-header-cut.jpg`). The first-run tour card's top line reads "FIND A WATER · .. Skip":
"1 OF 5" is cut away to make room for Skip. At normal size it reads "FIND A WATER · 1 OF 5".

Built 2026-12-11: the top line (count and Skip) wraps instead of being cut. Web `T1486-files/after-tour-360.jpg`; iPhone `after-ios-normal-tour.jpg`. Not shot: the tour at the largest text on iPhone (the scenario could not reach Replay there). Android (n1_pixel_b) at text 2.0: `after-android-text2-tour.jpg` ("FIND A WATER · 1 OF 5" whole, Skip under it).

## Owner
- [ ] 2026-12-11 — The built fix looks right (pictures in T1499-files and this ticket's files)?
- [x] 2026-12-09 — Fix in 0.12.1? → "maybe they should go into 0.12.1" (2026-12-09, for all the sweep's finds); "so maybe just ticket for 0.12.1" (2026-12-09)

## Work
Let the card's top line wrap (title and count on one line, Skip on its own or the count on a second line) instead of
cutting it; check iOS at the largest content size too. Size: XS.
