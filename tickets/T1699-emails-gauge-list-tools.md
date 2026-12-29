# T1699 — Owner emails, the gauge list and the owner's tools say what really happened

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1699 | Owner emails, the gauge list and the owner's tools say what really happened | IN PROGRESS — merged, in v1.1.0-rc.2 | c14577d40 | 1.1.0 in production, with its feeds worker |

Release: this release
Affects: repo only

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r5-worker-1 | a gauge list from Environment Canada that came cut short twice was believed, and most gauges left the app | each list is compared with the last good one; a much shorter one is believed only after it stayed short for 48 hours, and the owner is told from the first run |
| r5-worker-3 | an urgent email that failed once waited for the next daily email | it goes again on the next run |
| r5-new-2 | a book that moved after an edit already told was not emailed | a new address is news of its own |
| r5-new-3 | pinning the new book as the email said put the old address back | the pin keeps its address, and the email's command names the real one |
| r5-new-4 | while the Province only announced the next book, the weekly check stopped comparing and emailed a failure each week | the book in force is still compared, and the announcement is one email |
| r5-new-5 | a run-timing or HYDAT start that GitHub refused was told once, then never | told again each week it lasts, and the email says when it is really tried again |
| r5-new-6 | an outage that was over was still listed as a task | the task says for how long, and that it ended |
| r5-new-7 | "A NEW fishing book is out" could hide behind "2 items" | the subject says every title, the new book first |
| worker-3 | the monthly forecast score compared nothing since the station files moved | it reads the new form, and fails when there is nothing to compare |
| r6-twins-4 | a weather service outage was reported as a fault in the app | the status comes first in the message, so it is not cut off |
| r2-race-6 | crash counts were too low when many phones reported at once | a count is saved only over the one it was read from, else read again |
| ops-10 | the run-timing job called any storage error "no kept copy yet" | only a missing copy (404) starts fresh; any other error stops the run |
| ops-11 | the TestFlight feedback reader ended well when Apple refused | it ends with an error, so the report marks it unread |
| dfo-6 | a DFO page that failed to load lost its region in the log | the region is printed |
