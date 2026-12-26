# T1818 — The website in Windows high contrast mode

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1818 | The website in Windows high contrast mode | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: r11-look-2 and r11-look-3 of the bug hunt. Dawson's answers on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r11-look-2, "In Windows high contrast mode, the map keys lose their colours": "yes", no note
- [x] 2026-12-23 — r11-look-3, "In Windows high contrast mode, you cannot see which tab is chosen": "yes", no note

## What it does now
- One style sheet, `app/apps/mobile/src/highContrast.css`, which works in that mode alone (`forced-colors: active`). No other screen changes.
- A box with nothing in it keeps its colour: the swatches of every key, the day bar, the flow bar, the depth bands. So a key made later is right too.
- The chosen tab or choice has a box in the reader's own colour for "chosen". Words and frames stay in the reader's colours.

## Limits
- Seen in Chromium's own high contrast mode, light and dark. Not tried on a Windows computer.
- The website's static pages (the first moment of a water's page, the lists) are not changed.
