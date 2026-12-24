# T1764 — A new Android phone says notifications are blocked before the app ever asked

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1764 | A new Android phone says notifications are blocked before the app ever asked | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: r18-notify-1 of the bug hunt. On Android 13 and later the phone answers "denied" on a new install too, so More > Notifications
said "blocked in the phone's settings" and showed a button to the settings, though nobody had blocked anything.

- While notifications are off and the phone can still ask, the page says the sentence the iPhone has: "The phone will ask you to allow
  notifications when you turn one on." No settings button.
- With notifications on, or when the phone will not ask again, it says "blocked" as before, with the button. Android does not tell a
  phone that was never asked from one that was blocked in its settings; in both, turning a notification on brings the phone's question.

## Owner

- [x] 2026-12-23 — Is this a bug? Yes on the All findings page (isbug-r18-notify-1), with no note.

## Test on the Mac

Release pass: a new install on Android 13 or later, More > Notifications, before anything is turned on.
