# T1761 — Turning all notifications off asks first, then turns every alert off

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1761 | Turning all notifications off asks first, then turns every alert off | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: r7-phoneui-6 of the bug hunt (an alert says On while all notifications are off). A line under the row was proposed; Dawson chose this.

- The top switch, turned off, asks first. Yes turns off every alert and both notices; the alerts stay in the list.
- One switch turned on while all are off asks first. Yes turns on notifications and only that one. A phone that does not let the
  app notify gets no question of ours: its own dialog comes, or the page says that the phone blocks them.
- The top switch turned on again brings nothing back (his answer below).
- A phone that already had alerts on under a top switch that is off shows them off after the update, as nothing could come.
- "Turn every notification from this app on or off." under the top switch is no longer true, so: "Turn off to stop every
  notification from this app."

Mac, release pass: `push-absent` (Android) and `push` (iPhone) of the test bed press the new question.

## Owner

- [x] 2026-12-22 — "Where should the line be?" (All findings page, q-words-26). He picked "No line", with the note: "just make it so when
  you turn notifications off it prompts user that it will turn off all notifications then it will switch them all off and if you
  try turning it back on it will give you the turn notifications on prompt".
- [x] 2026-12-23 — "When you turn notifications on again, do your old alerts come back?" (All findings page, q-words-51, shown with
  pictures of the two questions). He picked A: "No, turn on each one". That is what was built.
