# T2105 — The website on a computer and a tablet: one map, side by side

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2105 | The website on a computer and a tablet: one map, side by side | OPEN | — | the change (app) |

Release: this release
Affects: web app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-wide-2: Which map should stand beside Facts on a computer? → "A: One Facts map" (2026-12-28)
- [x] 2026-12-28 — ui-wide-4: From what width should rules and map stand side by side? → "A: From 1100" (2026-12-28)
- [x] 2026-12-28 — ui-wide-5: What should replace the big button beside the rules? → "A: Nothing" (2026-12-28)

## What was wrong
- **On a computer, Facts shows two maps of the same river.** The left side has a small map, and the big map stands
  right beside it. The first fact starts far down the page.
- **A tablet on its side gets a stretched page with no map.** The rules stand in a narrow column with empty space on
  both sides. A computer shows the map beside the rules.
- **On a computer, the biggest button does nothing.** “Show regulations for this part” is 728 pixels wide. When the
  rules are already open beside it, a press changes nothing.

## Work
- ui-wide-2: The big map becomes the Facts map with fish lines, numbers and Key; the small one goes away.
- ui-wide-4: Most tablets on their side and zoomed laptops get both; the map has at least 580 pixels.
- ui-wide-5: The button goes away, and the map gets about 60 pixels more.

## Acceptance
- Below 1100 wide nothing changes; the phone apps do not change.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: M.
