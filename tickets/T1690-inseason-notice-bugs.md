# T1690 — In-season notices: wrong dates, missed news and needless wake-ups

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1690 | In-season notices: wrong dates, missed news and needless wake-ups | IN PROGRESS — merged, in v1.1.0-rc.2 | 2b107d312 | 1.1.0 in production, with its feeds worker |

Release: this release
Affects: both apps, data

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| worker-5 | "November 1 to March 31, 2027" was read as a start in November 2027: the notice never showed | a start with no year that falls after the end is the year before; a range printed backwards is told |
| r6-twins-5 | "September 31" never ended and nobody was told | a day the month does not have is no date, and is emailed |
| r2-dfo-5 | a date set by hand stayed in use after the Province changed the printed date | the printed date is kept beside it (`printed`); it stands only while the page prints that |
| r5-worker-2 | three short readings weeks apart were taken as a real mass removal | a whole page starts the count again |
| r5-worker-6 | a closure put back on the page was not emailed | the email's key holds the page before and the page now |
| r5-worker-7 | an amended notice showed as New after one failed save | "changed" is asked of the published feed |
| r5-worker-8 | every later run woke every iPhone after one change | only the run that changed the notices wakes them, or the one that first reads a notice's new water or hand-set date |
| r8-notices-2 | "Exempt from spring closure (April 1 to June 14)" ended a lasting change on June 14 | the range of a closure a notice lifts or only names is not its own: the notice stays until the page drops it, and the owner is told once to look at it. Fixed where the text is read (`parseChange`), so the app and its Python twin, which read that answer, need no change |

`printed` was filled in for the five hand-dated notices on the page (staging feed of 2026-12-22). A sixth (`is-7826b2108311`, Fraser River,
Region 2) is no longer on the page, so its printed date is unknown: its hand-set date always stands, as before.
So does a seventh's (`is-f9e5db230277`, Alexander Creek, Region 4): add its printed date from the page when it is next curated.

Not here: r2-dfo-6 (one of two dates cannot be read). Dawson answered not sure.
