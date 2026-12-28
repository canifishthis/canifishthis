# T2017 — A water prints its rules also when a sheet is open

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2017 | A water prints its rules also when a sheet is open | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 118, r118-out-2. A gap in T1674 (the print style), which is on main and not live yet.

## Why
With a fish's sheet, "Who says so" or the day picker open, a printed water gave four pages with that same sheet on each. The river's name, the
day and the rules could not be read. A sheet is drawn beside `#root` and stays fixed to the window, so the browser repeats it on every page.

## Built
On paper only, and only with a water open, all that stands beside `#root` is left out (`apps/mobile/src/printStyle.web.ts`). The paper is the
same as with no sheet open.

## Checked
- Saved as PDF from the web app on staging data, Vedder River, 390 and 1440 px wide, with nothing open, a fish's sheet, Possession, the day
  picker and All sources: 4 pages each time, the same text, with name, gear and licence, and no sheet. Conditions: 3 pages.
- Without the new rule the sheet is on the paper again. On screen the sheet does not change.
- Not checked: a real printer, Safari, Firefox.

## Not changed
r118-out-3 (a website page printed before the app has loaded is cut) is a find of its own and is not part of this change.
