# T1306 — More shows only what applies: website things on the website, app things in the app
Status: IN PROGRESS — built in the cloud (9eec334ec); left (Claude): PR review, the Mac arms it; owner: see ## Owner (confirm the row list)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1306 | More shows only what applies: website things on the website, app things in the app | IN PROGRESS | 9eec334ec | PR open; owner confirms the row list (below); the Mac arms it |

Owner 2026-11-29, on staging (0.10.0), for the next release: "Offline map info and other app only stuff that shouldn't be there is in more on the website. Should only show stuff applicable to website on website. App will show other stuff. Need to be smart here on how this is done to make it easy to maintain."
Work: 1. list every row and page under More (Settings, Help, About, What's new included) with: website, app, or both; send the list to the owner. 2. ONE table in core says where each row shows, and every surface reads it (no scattered platform checks in components); a row with no entry fails a test, so a new row cannot ship undecided. 3. Help and What's-new text that speaks of app-only things (offline maps, downloads) follows the same table.
Acceptance: the website's More shows no offline-map or other app-only row; the app's shows no website-only row; a test pins the table against the rows drawn on each platform.
Depends: none. Size: M. Owner: confirms the row list. Default: n/a.

## Built (2026-12-17, cloud batch B2, 9eec334ec)
- ONE table: `app/packages/core/src/menu/where.ts` `MORE_WHERE` (both / app / web per row). Every surface reads `showsOn`; `more.where.test.ts` fails on a row with no entry and pins the rows drawn on each platform.
- App only: Offline maps, Notifications, the update-service lines, the mobile-data setting, Help's bell and Offline button, What's new notes tagged `only: "app"`.
- Website only: the low-bandwidth setting, the "Offline data" prefetch line (kept on the website: open question for the owner).
- Both: Settings, Help, Glossary, Sources and licences, About, Report a problem, What's new, every source row.
- Left (owner): confirm the list above. Phone and web pictures wait for the Mac.

## Owner
- [ ] 2026-12-17 — confirm the row list in "Built" above (what shows on the website, what only in the app). The website keeps the "Offline data" prefetch line: say if it should go.
