# T1697 — Downloads of a new version: no lost start, no file twice, nothing left behind

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1697 | Downloads of a new version: no lost start, no file twice, nothing left behind | IN PROGRESS | — | the pull request |

Release: next release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| data-release-9 | a phone killed in the moment it switched releases could not start without a signal, though the rules were on it | the switch is finished at the next start: the new record takes its place, or the one before it |
| r2-race-5 | mobile data allowed while a failed download waited for its next try fetched the same map file twice | after the wait the system's downloads are looked at again, and one of that file is followed |
| data-release-7 | files of a skipped release stayed in the system's download folder | they are removed when the next release is queued; what the install is on is left alone |
| r2-upgrade-3 | map files of an update that a newer one overtook stayed for good (about 122 to 240 MB) | the clean-up at start removes them; it keeps what the installed release, the one before it and the newest release name |
