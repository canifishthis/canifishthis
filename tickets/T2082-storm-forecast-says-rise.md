# T2082 — A storm forecast says a rise before the river has risen

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2082 | A storm forecast says a rise before the river has risen | OPEN | — | the fix (change.ts (feeds worker)) |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-storm on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- On the morning of a storm the app can say “A big fall expected” before the river rises. COFFEE, one of the Province’s two flood forecasts,
  gives one number a day: that day’s highest water. The app treats today’s number as if the river already stood there. Example from a real
  forecast for the Oyster River: the river stands at 2.5 m³/s, the forecast says 14.5 for today and 4.6 for tomorrow. The app says “A big
  fall expected”, hours before the river rises to almost six times its water.

## Work
- Compare this forecast with the river as it stands now. Until that is built, leave out the change when today’s number is far above the reading.

## Acceptance
- A test that fails today and pins this: Until today’s high water has come, the app says that a rise is expected today.

Size: S.
