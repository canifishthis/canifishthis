# T1938 — Conditions card: tabs, and the whole week in one row

Status: IN PROGRESS — built 2026-12-25

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1938 | Conditions card: tabs, and the whole week in one row | IN PROGRESS | feat(T1938) | merge, with T1937 |

Release: this release
Affects: both apps

Source: Dawson, 2026-12-25, with a picture of the two stacked button rows on the Conditions card.

## Owner

- [x] 2026-12-25 — "This selector is really ugly... Could we have fresh eyes on this and make it nice and better looking?"
- [x] 2026-12-25 — Which new selector do you want on the Conditions card? (A tabs and the week, B one bar, C a line of days, none; pictures of the
  real screen) → **A**: "A: tabs, and the whole week in one row"

## What changed
- `CardPicker.tsx`: Flow | Level | Change are the box's own tabs, and the open tab joins the box. Under them Now and the seven days stand in one row,
  each one tap. The chosen day is the one filled thing. The row fits from 390 px, and slides on a narrower phone.
- It stands at the top of the box for every answer ("No estimate" and "No level forecast" too), so nothing moves on a pick.
- `PickRows.tsx`: the two looks. WHAT is shown = tabs; WHEN = cells. The chart's "72 h | 1 week | Year" is cells, and its Flow | Level (gauge
  pages) is tabs. No box or hard shadow of their own. The maps keep their floating strip (`CornerStrip`).
- `HorizonPicker` (Now · Forecast ▾) is gone, with its words "Forecast" and "Choose a forecast day".

## Checked
- Laid out in Chrome: `tools/card-picker-layout.test.ts` (320 to 900 px) and `tools/system-text-labels.test.ts` (text 1, 1.15, 1.3: no word cut).
- Looked at on the web app with staging data: 320 dark, 360, 390, 1280.

## Test on the Mac
After merge, with the other phone looks: line 31 of `tickets/T1600-files/cloud-mac-checks.md`.
