# T1995 — The phone says aloud what happened to a saved alert

Status: IN PROGRESS — the pull request of T1968

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1995 | The phone says aloud what happened to a saved alert | IN PROGRESS | — | the pull request of T1968 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r84-said-2).

| what was wrong | fix |
|---|---|
| after Save a red line says that the phone blocks notifications, and no screen reader said it: a blind angler heard only that the alert is "On" | `AlertStatus` says its line with the app's `announce`: blocked, saved, or not saved. The alert of a stocked lake too, once its switch is pressed |

## Owner

- [x] 2026-12-25 — r84-said-2, "After Save, the phone says the line. The same for “saved”, and when saving did not work. No new words." Yes.

## Test on the Mac

None before the merge. After it, with TalkBack and VoiceOver on and notifications blocked: add an alert, and hear the red line.
