# T1928 — The website starts by itself again when a file is lost

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1928 | The website starts by itself again when a file is lost | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 62, cards isbug-r62-web-1, -3 and -4 of the All findings page. The kept rules (q-words-118) are T1980; the pages that stay
white and the tapped river (isbug-r62-web-2, -5) are T1929.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r62-web-1: "After about 10 seconds the page says that the connection is slow. When the file is lost, the website
  asks for it again by itself, and shows the button “Try again”." His note: "Could we make it more robust too"
- [x] 2026-12-25 — "yes" on isbug-r62-web-3: "Ask again after 5, 15 and 45 seconds, and when a person presses a button. The small box “Could not
  check for updates” stays as long as the page does not work."
- [x] 2026-12-25 — "yes" on isbug-r62-web-4: "After 20 to 30 seconds: words that the connection is slow, and the button “Try again”."
- [x] 2026-12-25 — The words "The connection is slow." and "No connection" on the start: he chose "Use them all" on the card "Use these new
  words for a weak signal on the website?"

## What was wrong
The page asked for the app's file once. When it was lost, the home page stayed a picture of a fish for ever, and a river's page from Google looked
whole with dead buttons. A lost small file at the start left "Checking for the latest regulations…" for 268 seconds.

## What it does now
- **The app's file** (`afterPaint`, the same text in `tools/web-shell.mjs` and `tools/seo/prerender.ts`): asked for again after 5, 15 and 45
  seconds, then every minute, and as soon as the device is back online. The lost tag is taken out first, so the app never runs twice.
- **Home page** (`slowStart`, web-shell.mjs): after 10 seconds "The connection is slow." under the fish. A lost file brings "Try again" at once. A
  file still on its way after a minute brings it too; there the button loads the page again.
- **River pages** (`tools/seo/stillSign.ts`): the small box stays while the page does not work, and any press on the page asks at once.
- **The start screen** (`loadingScreen.tsx` `BootSlow`): when nothing has come for 25 seconds, "The connection is slow." and "Try again" (the page is
  loaded again). Counted from the last byte, so a slow download that moves is never started over. Not offline, where a page cannot load.

## More robust: every other file the start needs, held back one at a time
| File | Before | Now |
|---|---|---|
| the map's two style files | lost for the whole visit | asked for again every 15 seconds |
| the map's worker file | "The map could not load. Reload the page" until reloaded | asked for again; the maps are made anew once it comes (`packages/map/src/web/workerAgain.ts`), at most three times |
| the second file of the app (More, Conditions, Rules) | asked for again, "Try again" on the page | the same |
| the letters (fonts), the database reader | the start goes on, asked for again | the same |

## Checked
In a browser on an export of the website with the staging data: each file above lost once; the first file held for 11 seconds; the manifest never
answered. Not checked: a real phone on a weak signal, and a river's page as built for the live site (its scripts are run in the tests).
