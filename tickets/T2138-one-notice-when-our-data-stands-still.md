# T2138 — One notice when the app itself has no new gauge data

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2138 | One notice when the app itself has no new gauge data | IN PROGRESS | — | the owner's yes on the words; merge |

Release: this release
Affects: mobile app

Source: the second bug hunt of 1.1.0 (h4-2). Owner 2026-12-29, on the findings page: yes. The words are the owner's to pick on a card.

If our gauge file was not renewed for a day, the phone sent one notice for each alert: this gauge "has not reported". The gauges did report.
Now, when not one gauge of the file has a new reading (6 hours), no gauge is called silent. A day after the newest reading of all, one
notice speaks for every alert, and each alert's row says the same. When the readings come back, a gauge that stays silent is told as before.
A gauge that was told as silent before keeps its own words.
