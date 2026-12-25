# T1769 — "Add an alert" lists only gauges that report now

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1769 | "Add an alert" lists only gauges that report now | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-24 (r56-phone-1).

| what was wrong | fix |
|---|---|
| "Add an alert" (More, Notifications) listed all 2,324 gauges of the release; 1,907 of them no longer report, so an alert there can never ring. They also hid live gauges, because the list stops at 8 | only the gauges in the live feed are listed |
| flow and level were offered from the past record | only what the gauge sends now is offered, as "Alert me" on the gauge's card offers it |

## Owner

- [x] 2026-12-24 — Is this a bug, with the fix "list only gauges that report now, and offer only flow or level when the gauge sends it"? Yes on the
  All findings page, with no note.
- [x] 2026-12-24 — Alerts already saved on a closed gauge (possible since 1.0.0): what should their row say? "The new words in the row": under the
  alert, "This alert cannot ring. This gauge does not report any more.", and no "gauge not reporting since …". No new notification.

## Notes

- The feed's list or the gauge's reading not in hand (offline, nothing kept): "The app could not load the gauges" or "… this gauge", with
  Try again. The whole list is never shown in its place.
- A gauge with no past record that sends a level or flow can now take an alert at a value, as on its card (T830).
- Closed = not on the feed's list of real-time gauges and no reading. A gauge that is quiet for a few days is on the list and keeps today's
  words; so does every alert while the list is not in hand.

## Test on the Mac

None before the merge. In the release pass: More, Notifications, Add an alert, type "bella coola river": only the live gauge is listed.
