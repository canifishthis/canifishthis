# T1696 — Offline maps and satellite saves: retry, space, mobile data and true words

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1696 | Offline maps and satellite saves: retry, space, mobile data and true words | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r2-offline-2 | "Try again" on a failed satellite save opened a new save of the whole river, and both downloaded later | the same area goes on, with its stretch and detail, under the Wi-Fi rule |
| r2-offline-4 | "Resume now" on Offline maps did nothing on mobile data | it asks the bell's own question about mobile data, then downloads |
| r2-offline-5 | "Storage used" stayed high after an area was removed | the folders are read again when freeing has ended |
| r2-offline-7 | two large saves both said "It fits" | what the areas still downloading will take is taken off the free space, in "Free after" too |
| screens-b-4 | a save window whose read failed once stayed broken for that water, and blamed the app | it reads again each time it opens. Its words stay: the lines come from the map on the phone, so a failure is the app's, never the signal's |
| r3-words-5 | "We got a report of this problem" with no report sent | the sentence is gone |
| r3-words-7 | new map data "is used the next time you open the map" | "New map data is downloaded. The app uses the new map data the next time you leave the app and come back." |
| r3-words-x1 | a crash report could hold a water's name | only the area's id is sent |
| r3-native-1 | no "Run timing" row on Offline maps | the gzipped file is counted, and the plain one an older app left |
| r5-again-5 | an update of 100 MB was given as 95 MB in the bell | the app's one size function writes it ("100.0 MB") |
