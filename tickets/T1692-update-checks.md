# T1692 — Update checks that said "checked" when they had not

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1692 | Update checks that said "checked" when they had not | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r2-offline-3 | signal lost just after a new in-season index was read: the new notice stayed hidden for up to two hours, while the app said it had just checked | the index the check already read is kept and shown |
| data-release-6 | a check that never got an answer stopped every later check until the app was restarted | each check is cut after 30 seconds; downloads of the data itself keep no limit |
| data-release-8 | Refresh pressed during a smaller check said "done" without asking for new regulations | the reader's own check runs right after the smaller one |
| data-release-2 | an update downloaded over 3 hours ago made the sync icon flicker once a second | the next check is 3 hours away, as while it downloads |
| data-release-3 | on a slow line the website said new regulations wait for Wi-Fi when nothing was new | the website names the whole release it uses, so the same one is not read as new |
