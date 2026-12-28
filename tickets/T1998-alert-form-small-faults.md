# T1998 — Three small faults of the new alert form

Status: IN PROGRESS — branch fix/T1998-alert-form-faults

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1998 | Three small faults of the new alert form | IN PROGRESS | — | merge |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r93-alertform-2 to -4), about the form of T1968, which no angler has yet.

| what was wrong | fix |
|---|---|
| with large text the box cut the last digit: 531.86 read "531.8" | the number takes the room it needs from its unit, and grows less where there is not enough |
| a screen reader said nothing of the new number after − or + | the phone says it aloud: "46 m³/s" |
| where the tide moves the level, the form said "already above this" of one moment, and the alert goes by the average of a day | the line leaves "already" out there |

The box was laid out in Chrome with the app's own faces, at 320, 360 and 390 px and text of 1 to 3 times: no digit cut.

## Notes

- No new words, and no new look at normal text, so nothing waits on the owner.
- r93-alertform-5 (an alert that waits for ice does not say so) needs new words: a card on the findings page, not built.

## Test on the Mac

None before the merge. After it, with the largest text and with the screen reader on: the form's number, − and +.
