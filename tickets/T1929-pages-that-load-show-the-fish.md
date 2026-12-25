# T1929 — A page that is still loading shows the swimming fish

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1929 | A page that is still loading shows the swimming fish | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 62, cards isbug-r62-web-2 and -5 of the All findings page.

## Owner
- [x] 2026-12-25 — "yes" on isbug-r62-web-2: "Each page gets the swimming fish, as the Rules page has. After 20 seconds comes the line with “Try
  again” that we already have."
- [x] 2026-12-25 — "yes" on isbug-r62-web-5: "After half a second the page opens with the swimming fish and the X to close it."

## What was wrong
On a slow line the website's second file holds every page but the map. Only the Rules page had a loading face: Conditions, Facts and Map were white
(the name, the tabs and the way back went away), More was empty. A tapped river lit up and nothing said that it opens, for 18 to 88 seconds.

## What it does now
- Conditions, Facts and Map of a water: the header with the river's name and tabs, and the fish (`WaterPageLoading.tsx` `WaterPartLoading`). More and
  Spots: the fish over the tab bar (`TabLoading`).
- After 20 seconds, or at once when the file is lost: "Couldn’t load this part of the app. Check your connection." and "Try again", under the header
  (`part.tsx`). A request that never ends cannot be asked for beside itself, so there "Try again" loads the page again.
- A tapped river, or one picked in search, still being looked up after half a second: its page with the fish, ‹ and × (`shell/WaterOpening.tsx`,
  `openWater.ts` `OPENING_AFTER_MS`). Closed, the late answer opens nothing. A quick look-up shows no such page.
- No new words.

## Checked
In a browser on an export with the staging data: the second file held for ever and lost, for Conditions and More; a tapped river with its files held,
closed, and opened again. Not checked: a real phone. On a phone the pages are all in the app, and only the tapped river's page can show.
