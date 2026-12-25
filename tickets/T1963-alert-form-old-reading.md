# T1963 — The alert form does not call an old reading "Now"

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1963 | The alert form does not call an old reading "Now" | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r61-night-2).

| what was wrong | fix |
|---|---|
| on a silent gauge, or with no signal, "Alert me" said "Now 3.4 m³/s" for a reading one and a half days old, while the gauge's card said it cannot tell | "Last reading 3.4 m³/s, 23 Dec 12:15"; "No reading now" when there is none |
| the line under it said "The flow is above the line now" from the same old reading | said only of a reading that is current by the card's own rule (8 hours) |

## Owner

- [x] 2026-12-25 — Is this a bug, with the new words "Last reading 3.4 m³/s, 23 Dec 12:15" and, when there is no reading at all, "No
  reading now"? Yes on the All findings page, with no note.

## Notes

- The old reading still fills the box, as a start. "Normal today" is not shown beside an old reading: the range in hand is that day's.

## Test on the Mac

None before the merge. In the release pass: airplane mode for some hours, open a gauge, Alert me: the form says the reading's time.
