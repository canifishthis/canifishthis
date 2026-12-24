# T1694 — Gauge alerts: missed rings, wrong rings and wrong words of silence

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1694 | Gauge alerts: missed rings, wrong rings and wrong words of silence | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app, data

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r2-alerts-1 | an alert on a lake whose level is its height above the sea (Kootenay Lake) rang once and never again | a level is ready again after 3 cm, not after 2 % of its height |
| core-a-1, r2-alerts-6 | an alert said a gauge had been silent for weeks, or for a day, when it had just reported | the 24 hours count from the gauge's newest reading, and the message names it |
| r2-alerts-2 | a rise between Save and the first check was never told | the alert starts from the reading shown at Save |
| r2-alerts-5 | Notifications turned on again rang for an old rise | every alert starts again, as its own switch does |
| r2-race-3 | two checks at once on an iPhone rang twice | one check waits for the other |
| r2-race-4 | an alert could ring just after the switch was turned off | the switches are read again before anything rings |
| r6-phone-1 | on a phone with no free space the alerts stopped | the reading in hand is used; old copies are dropped to make room to save that it rang |
| data-spots-6 | one failed read of the file could erase every alert | a failed read never leads to a write, and the spare copy is read |
| data-spots-7, r2-alerts-8 | "New data is ready" was marked as told when nobody had seen it | it is marked only once it was shown; nothing is raised while the phone blocks notifications |
| thin-2 | the open alert form kept the number of the gauge before | the form starts again for another gauge |
| r2-open-6 | after Android made the screen again, the next tapped alert opened nothing | the count of taps lives outside the screen |
| r2-alerts-3 | a level-for-the-day alert compared a level with past years at gauges whose page says it cannot (counted as 40 gauges on staging; on 2026-12-22 `offRecord` named 1, 08MH153, and a count by hand over that night's readings gave the same 1) | the feed names them in obs.json (`offRecord`); such an alert rings nothing there, the editor turns the choice off with its own sentence for a gauge with no past data. A plain value still rings |
| r2-alerts-7 | "flow went up" when only the usual level for the date had moved | "flow is high for the day" / "flow is low for the day" (the suggestion he said yes to); at the middle level, or a line on the other side of it, neither is true, so "flow alert", the words of the silent-gauge notice |
| core-a-6 | "1,250" was read as 1.25 | a comma with three digits after it is a thousand (Dawson's yes takes the suggestion) |
