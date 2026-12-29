# T2102 — The calendar closes, the tour shows the colours, More starts with its menu

Status: IN PROGRESS, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2102 | The calendar closes, the tour shows the colours, More starts with its menu | IN PROGRESS | — | its pull request; line 53 of cloud-mac-checks |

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

## Built
- The calendar: a day pressed sets it and closes the calendar (`DayCalendar` `onPicked`), on the map and on a water's page, web and phone.
  Day before, Today, Day after, the month arrows and the arrow keys keep it open. On a computer the popover goes at once, so a double click's
  second press opened the river under it: the page takes no press for 0.4 s, and the focus stays on the date button when the page is drawn again.
  That ends after two seconds, at the reader's next press, when the calendar opens again, or when its page goes.
- The tour: card 4 is "Read the colours" with the three colours as the map draws them now (`shell/GuideColours.tsx`: light, dark, colour-blind,
  satellite), rings Key and the fish switch, and under 360 px shows the Key button's bars. While the map shows other colours (Salmon, Stocked,
  Depth) the card has its words alone. The key is not changed.
  Every tour card stays within its room: at a large text size its words scroll, and Skip, Back and Next stay in view.
- More, on a phone: the menu, then all the data. While something is out of date, the data block's own line ("4 likely out of date") is also at
  the top beside "More", which never scrolls. A tablet and a computer keep their two columns.
- The store video and the test bed follow: no Done after a day, and a scroll to the data on More.

## Acceptance
- A tap on a day closes the calendar on the map and on a water’s page; Day before and Day after keep it open.
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
