# T2102 — The calendar closes, the tour shows the colours, More starts with its menu

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2102 | The calendar closes, the tour shows the colours, More starts with its menu | OPEN | — | the change (app) |

Release: this release
Affects: both apps

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), the cards named below on the All findings page.

## Owner
- [x] 2026-12-28 — ui-find-4: After you tap a day, should the calendar close? → "A: Close it" (2026-12-28)
- [x] 2026-12-28 — ui-find-3: Where should the app say that orange and blue are open? → "B: Only the tour" (2026-12-28)
- [x] 2026-12-28 — ui-read-4: What should come first on the More page on a phone? → "A: Menu first" (2026-12-28)

## What was wrong
- **After you choose a day, the calendar stays open.** You tap a day and it is set, but the calendar still covers most
  of the screen. You must also find Done at the top.
- **Nothing says that orange and blue waters are open.** The word “open” is not in the map key, and the first tour
  never speaks about colours. A new person can think that orange is a warning.
- **More starts with a long table, and its menu is below it.** Eleven lines of data dates come first. Help and Report
  a problem need a scroll. On a small phone no menu row shows.

## Work
- ui-find-4: The calendar closes and you see the map or the rules of that day.
- ui-find-3: Tour card 4 shows the three colours; the key stays.
- ui-read-4: Settings, Help and the other pages come first, then all the data dates.

## Acceptance
- A tap on a day closes the calendar on the map and on a water’s page; Day before and Day after keep it open.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
