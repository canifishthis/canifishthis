# T1933 — The day buttons are always on the Conditions map

Status: IN PROGRESS — built 2026-12-25 on `fix/T1933-day-buttons-always`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1933 | The day buttons are always on the Conditions map | IN PROGRESS | fix(T1933) | merge |

Release: this release
Affects: both apps

Source: bug hunt r47-map-3. The line of days is about the largest watershed on the screen. When that one had no forecast, the line lost its day
buttons, and still said "Tap a day". So a reader who looked at a river with a gauge could not ask the map for tomorrow.

## Owner

- [x] 2026-12-25 — the findings page, r47-map-3, "is this a bug?" → **yes** (no note). The card suggested: keep the day buttons always, empty where
  this watershed has no forecast. Which watershed the line is about stays as he ruled in T417.

## What changed
- `ForecastRow.tsx`: Flow and Change always draw "Now" and the seven days. A day this watershed has no forecast for is an empty button with the dashed
  line it already had; a tap changes the day of the map.
- The words "No forecast for flow" stay, now beside "Tap a day". No new words.
- Level is as before.

## Checked
- `ForecastRow.test.tsx`, the label tests (T1201), and the real web app on staging data at Tahsis and Zeballos, 390 wide.

## Test on the Mac
None.
