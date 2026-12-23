# T1693 — The bell: closures it never told, and old changes told as new

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1693 | The bell: closures it never told, and old changes told as new | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r2-alerts-9 | a closure posted before the app was installed, and starting after it, never came to the bell | it comes on its first day, also on phones that had already filed it away |
| core-a-2 | a notice that is not on the map left the list after 30 days, though it still counted | it stays until it ends |
| r2-alerts-4 | a new phone showed an old change as a new "Updated" notice at its second check | the phone remembers its last read, and tells only later changes |
| core-a-5 | a notice that ended in the evening was dated the next day | the saved time is turned into the B.C. day |
