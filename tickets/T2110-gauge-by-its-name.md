# T2110 — A gauge is shown by its name, not its code

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2110 | A gauge is shown by its name, not its code | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28.

## Owner
- [x] 2026-12-28 — in the chat, "Fix the six new small bugs for 1.1.0": "Yes, all six".

## What was wrong
- On Conditions, "Sources and notes" explains why each gauge counts. Each explanation stood under a code, "08KA004", and not under the
  gauge's name, "Fraser River at Hansard".
- The title of the gauge's box was the code while the file with the names was not there yet, or was lost.

## Work
- Show the name where the code stood. Show the code only where the data has no name.

## What it does now
- "Sources and notes" names each gauge as the list above it does.
- The box's title takes the name from the app's own list of gauges when the other file is late or lost.

## Acceptance
- `DonorPanel.test.tsx` "(T2110)": the name over the explanation; the code where there is no name.
- `ConditionsPanel.test.tsx` "(T2110)": the title with the names' file lost; the code only where the data has no name.
- Not checked: a real phone. With that file lost, the list of gauges and the gauge picker still show codes.

Size: S.
