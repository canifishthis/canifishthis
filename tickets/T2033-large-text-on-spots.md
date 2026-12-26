# T2033 — Large text on the Spots pages: nothing is pushed off or cut

Status: IN PROGRESS — built on fix/T2033-large-text

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2033 | Large text on the Spots pages: nothing is pushed off or cut | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 106, cards isbug-r106-large-2, -3 and -6 of the All findings page. Related: T1201 (labels stop at 1.3), T1418 (all text
stops at 2.0), T1982 (the visit's page).

## What was wrong
- A visit at a spot with a long name: the name took the whole top row, and Edit and the menu with three dots were past the edge.
- "normal for ear…" under the flow bar, "Pressure…" in the table.
- In the list of spots, names were cut to one line, so two that start alike looked the same.

## Owner
- [x] 2026-12-25 — "Yes, fix it: Edit and the menu always show." (r106-large-2)
- [x] 2026-12-25 — "Yes, fix it: The words can be read to the end." (r106-large-3)
- [x] 2026-12-25 — "Yes, fix it: With large text, a spot’s name may take two lines." (r106-large-6)

## What it does now
- `PageFrame`: the back link is one line that ends in "…" when it is too long. Edit and the menu keep their place.
- `LegendRamp`: words wider than the bracket stand whole under it. When they fit they stand in it, as before.
- `VisitTableView`: the words grow to 1.3, as their boxes do. On the same page, a tile's words ("92% cloud") may take two lines.
- `SpotRow`: the name takes a second line when the text is larger than the default. "Show" grows to 1.3, as other buttons' labels do.
- No new words. At the default size only a small phone looks different: the words under the bar and the tiles are whole there.

## Acceptance
- `T2033.large-text.test.tsx`.
- Looked at in Chrome with text of 1, 1.15, 1.3 and 2.0, 320 and 390 wide. Left for the phone pass: the same pages on a real phone.
