# T1698 — Shared links and update restarts open the right water and keep what you type

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1698 | Shared links and update restarts open the right water and keep what you type | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| hooks-1 | a link with tracking words at its end (`?fbclid=...`) opened nothing in the app | words that are not the site's own are skipped; one of ours the app cannot open yet is still refused and reported |
| hooks-2 | a shared link to a part of a river, or to an unnamed reach, opened nothing in the app | the place in the link is looked up as the website does; not found: the whole river opens, and the app says so |
| phone-1 | after an update restarted the app, it went back to the link that first opened it | that old link is skipped when the app restarted itself; a link tapped later still opens |
| r2-upgrade-1 | an update could restart the app and lose a report, alert or spot being typed | the restart on coming back to the app waits while such a form is open; "Apply now" still works at once |
| r2-upgrade-2 | after an update the app could open another part of the river | the place on the river is remembered, not only the number of the part |
| r7-entry-3 | a tapped flow alert opened the river's first part, not the gauge that rang | the alert's gauge goes with the tap: the part the gauge stands on opens, with that gauge chosen; a gauge that stands on another water opens its own page |
| r7-phoneui-9 | an alert made from the gauge list opened the map with nothing chosen | it opens the gauge's own page |
| r7-entry-2 | a notice about one part of a river, pressed in the bell, opened another part that did not show it | the part it covers opens; when it covers several parts, the river's Map with them marked |
| r7-phoneui-5 | "Add an alert" had no button when the gauge could not be read | a plain sentence, Try again and Cancel; Cancel while it loads |
| r7-phoneui-7 | the bell lost "Apply now" after "Download now" was left unanswered | the question goes when the bell closes or the download moves on |
| r7-new-3 | on a phone a closed "Slow connection" bar came back at the next load | it stays closed until the line is good again |
| r8-new-1 | More said "All up to date" while newer data was out that this app cannot use | the badge says "Newer data is available" |
| r8-new-2 | More said "Update the app" when the store had no update yet | More says the bell's sentence, which knows the store's answer; run timing alone counts too |
| r8-new-3 | on staging, "Reload" could replace a working page with an error page | the reload is offered only when the site already serves newer code |

Dawson answered yes to these nine, and to r7-phoneui-6 below, on 2026-12-22 (evening), with no note.

r7-phoneui-6 (one alert switched on while all notifications are off reads On): the phone's permission is now asked only once the
top switch is on. The words on the rows ("All notifications are off") are new words, so they wait for his answer.

Left on purpose: on Android, the same shared link tapped a second time can open nothing when Back closed the screen while the app's
code kept running (`started` in `appLink.native.ts` cannot tell a new tap from a screen made again; r10-prs-feeds-2, from T1694). The
sure fix is native (clear the link from the activity once it is read), which the cloud cannot build or try. A different link works.
