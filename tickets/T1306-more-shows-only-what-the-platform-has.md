# T1306 — More shows only what applies: website things on the website, app things in the app
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1306 | More shows only what applies: website things on the website, app things in the app | OPEN | — | after 0.10.0: list the rows, the design to the owner, then build |

Owner 2026-11-29, on staging (0.10.0), for the next release: "Offline map info and other app only stuff that shouldn't be there is in more on the website. Should only show stuff applicable to website on website. App will show other stuff. Need to be smart here on how this is done to make it easy to maintain."
Work: 1. list every row and page under More (Settings, Help, About, What's new included) with: website, app, or both; send the list to the owner. 2. ONE table in core says where each row shows, and every surface reads it (no scattered platform checks in components); a row with no entry fails a test, so a new row cannot ship undecided. 3. Help and What's-new text that speaks of app-only things (offline maps, downloads) follows the same table.
Acceptance: the website's More shows no offline-map or other app-only row; the app's shows no website-only row; a test pins the table against the rows drawn on each platform.
Depends: none. Size: M. Owner: confirms the row list. Default: n/a.
