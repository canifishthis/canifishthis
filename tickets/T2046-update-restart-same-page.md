# T2046 — Update in the popup says that the app will restart, and the restart opens the same page

Status: IN PROGRESS — branch fix/T2043-update-words-and-page

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2046 | App update: said, and the same page after it | IN PROGRESS | — | merge |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-26 (r112-never-3).

| what was wrong | fix |
|---|---|
| Update closed the popup and nothing was said; minutes later the app restarted by itself | "Downloading the update. The app restarts when it is ready." for a few seconds, when the download begins |
| after the restart the app opened on the map, not where the reader was | the place and the day are kept just before Google Play installs (the note that a data update uses), and opened again |

Not known: the full-screen update for data that needs a newer app is Google Play's own. If Play restarts the app there without telling
it, the app opens on the map as before.

## Owner

- [x] 2026-12-26 — "Yes, fix all 4" (round 112); isbug-r112-never-3: "The app says that it will restart, and opens your page again."

## Test on the Mac

None before the merge. In the Android phone pass, with an update from Google Play (internal track): open a river's Rules page on another
day, press Update in the popup. The sentence shows, the app restarts, and the same page and day open.

