# T1698 — Shared links and update restarts open the right water and keep what you type

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1698 | Shared links and update restarts open the right water and keep what you type | IN PROGRESS | — | the pull request |

Release: next release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| hooks-1 | a link with tracking words at its end (`?fbclid=...`) opened nothing in the app | words that are not the site's own are skipped; one of ours the app cannot open yet is still refused and reported |
| hooks-2 | a shared link to a part of a river, or to an unnamed reach, opened nothing in the app | the place in the link is looked up as the website does; not found: the whole river opens, and the app says so |
| phone-1 | after an update restarted the app, it went back to the link that first opened it | that old link is skipped when the app restarted itself; a link tapped later still opens |
| r2-upgrade-1 | an update could restart the app and lose a report, alert or spot being typed | the restart on coming back to the app waits while such a form is open; "Apply now" still works at once |
| r2-upgrade-2 | after an update the app could open another part of the river | the place on the river is remembered, not only the number of the part |
