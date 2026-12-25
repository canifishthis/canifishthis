# T1926 — A problem report is kept until it is sent, and says which creek it is about

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1926 | A problem report is kept until it is sent, and says which creek it is about | IN PROGRESS | — | the pull request; "Report a problem" on a spot and a visit, on a phone (phone pass) |

Release: this release
Affects: both apps

Source: bug hunt round 77, cards isbug-r77-choices-1, -2, -3 and -6 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r77-choices-1: the form opens on top of the spot, and of the visit too. No new words.
- [x] 2026-12-25 — "yes" on isbug-r77-choices-2: an unfinished report is kept for the place on the creek, not only for the name.
- [x] 2026-12-25 — "yes" on isbug-r77-choices-3: a report about a creek with no name also sends the place that is in the page's link. The
  person sees it in the list and can switch it off. No river part number of ours.
- [x] 2026-12-25 — "yes" on isbug-r77-choices-6, with the note: "We want it to store until back in service". The card had the words "Keep the
  app open until you are back online".

## What was wrong
- An open spot is drawn by itself and did not draw the menu's pages, so the form came up only after Back.
- All unnamed creeks shared one unfinished report on Conditions, Facts and Map.
- A report about "Unnamed stream" had nothing that finds the creek again.
- On a device with no room left, a report written offline was held in memory only, and the app said "saved on this device".

## What it does now
- The form opens over the spot and over a visit of it. Back returns to that page.
- "Where you were" of an unnamed creek has a line "Place: https://canifishthis.ca/?blk=…&m=…", the same link Share makes. It is sent in the
  field for the part's name, because the feeds worker refuses fields it does not know. A named water has no such line.
- `spots/reportRoom.ts` keeps 48 KB free for reports while the device has room. When a report cannot be written, that room is let go for it,
  then the saved forecast of "days like your visit", which the app reads again. The room comes back when no report waits.
- A report that still could not be stored is tried again at each check. Until then the app says "Your report is not sent yet. Keep the app open
  until you are back online.", and does not restart by itself onto an update.
- A saved spot can stand open over a water. Its report used to carry that water's id, part and section number; now it names the spot only.

## Tried
- In a browser on staging data: the report from an unnamed creek's Conditions listed and sent its link. With the browser's storage really full and
  no signal, a long report was stored; the page was closed and opened again with a signal, and the report was sent.

## Not checked
- A phone. A phone's full storage was not tried, only a browser's.
