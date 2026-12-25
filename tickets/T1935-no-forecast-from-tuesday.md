# T1935 — A coming day without an answer says "No forecast"

Status: IN PROGRESS — built 2026-12-25

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1935 | A coming day without an answer says "No forecast" | IN PROGRESS | fix(T1935) | merge |

Release: this release
Affects: both apps

Source: bug hunt r48-deploy-3. The San Juan's watershed line said "No gauge reading from Tue 29". What ends on Tuesday is the forecast, not the gauge.

## Owner

- [x] 2026-12-25 — r48-deploy-3, is this a bug? → **yes** (the findings page, no note). The card suggested "No forecast from Tue 29" for coming days,
  and to keep "No gauge reading" for now.

## What changed
- `basinDays.ts`: a coming day with no answer is "No forecast"; Now with no answer stays "No gauge reading".
- The line that explains the dash was "— no gauge in this watershed has a reading for that day". It is now "— no reading or forecast for that day",
  so that it does not speak against the new words. This line was not on the card.

## Test on the Mac
None.
