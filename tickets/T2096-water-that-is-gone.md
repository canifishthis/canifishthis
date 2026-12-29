# T2096 — A link to a water that is gone says so

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2096 | A link to a water that is gone says so | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-gone-water on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
- [x] 2026-12-28 — which look and which words? Three options as real screenshots. His pick: "A: words on top, two buttons". The title "The app
  does not have this water" stands where a water's name stands; under it "Search for its name, or look for it on the map."; the buttons
  Search and Map side by side. On a phone with an update waiting, one more line: "New data is waiting. It may have this water."

## What was wrong
- A link to a water that is gone opens a page that says to try again. If a link names a water that is no longer in the app’s data, the page
  has no name. It says “No such water in this bundle.”, and other tabs offer “Try again”, which can never work.

## Work
- One plain page instead of all the tabs. You see its words first.

## What it does now
- A link to a water the app does not have opens one page with the words above, whatever tab the link names. No tabs, no Try again, no Share.
- Search opens the map with search open. Map opens the map. The arrow at the top goes back as before.
- The line about new data shows only on a phone, while new data is downloaded and not in use yet, or waits for Wi-Fi.
- If the link also names a place on the river, the app no longer says "the whole water is shown".
- A water that cannot be read (no signal, a broken file) keeps its own words and Try again. It is asked again by itself.

## Acceptance
- A test that fails today and pins this: The app says in plain words that it does not have this water, and offers search and the map.
- `ui/src/hooks/waterGone.render.test.tsx` (a failed read is not gone, and is asked again).
- `ui-native/src/WaterGone.shell.test.tsx` (all four tabs, a computer's window, both buttons, the phone's line, a broken file, a water the app
  has), `ui/src/place.test.ts` (the place line), `core` `waterViews.test.ts` and `updates.test.ts` (the whole words, when new data waits).
- Compared with the approved pictures in a browser on test data: the same at 390 and 1280 wide. Also looked at 320 wide in dark.
- Not checked: a real phone, large text, the colour-blind palette, a phone with a real update waiting.

Size: S.
