# T1991 — An alert not saved yet is still there the next morning

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1991 | An alert not saved yet is still there the next morning | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r65-change-1).

| what was wrong | fix |
|---|---|
| after a night every reading is too old; the gauge's card goes for a moment until the new ones are in, and the open form with the typed number went with it | the form is kept by gauge for ten minutes (`AlertMe`) and opens again with the card |

## Owner

- [x] 2026-12-25 — r65-change-1, "Keep the form open while the new reading comes. No new words." Yes.

## Notes

- Save and Cancel end it. A form left open on purpose also opens again when its page is opened again within ten minutes.
- Tested with the card taken away and drawn again, not with a phone asleep for a night.

## Test on the Mac

None before the merge. In the phone looks: start an alert, let the phone sleep for a night, look at the form.
