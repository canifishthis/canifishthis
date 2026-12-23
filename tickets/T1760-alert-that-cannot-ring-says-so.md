# T1760 — An alert that can no longer ring says so in its row

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1760 | An alert that can no longer ring says so in its row | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Since T1694 a level-for-the-day alert rings nothing at the few gauges whose live level stands on another zero than their past years
(`offRecord` in obs.json; about 3 on staging, 2026-12-23. The 40 of the question was a wrong count). Someone who already had such an alert was not told: its row under More, Notifications looked normal.

Now the last check keeps why (`off-record`, apart from a single day with no line), and the row says under the alert's line:
"This alert cannot ring. This gauge has no past data on its level." It goes away by itself when the gauge compares again. No extra
notification.

## Owner

- [x] 2026-12-22 — "Should the app tell that person?" (All findings page, q-words-10). He picked "Say it in the row", no note; the
  words were in the question.
