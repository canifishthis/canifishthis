# T2092 — A picked day that has come goes back to today

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2092 | A picked day that has come goes back to today | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-picked-day on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A day you picked stays on the map after it has passed, so closed waters look open. On December 30 you pick December 31 and leave the app
  open or in the background. On January 1 the map and the water pages still show December 31, so waters that closed on January 1 are drawn
  open. The day button says “Thu, Dec 31”, but nothing else warns you.

## Work
- When the picked day becomes today, drop the pick. You already said yes to this on Conditions, and the Rules map was left out. A past day
  that you pick on purpose stays.

## What it does now
- A day picked ahead is dropped when it comes. The map, the water pages, Share and the web address follow today again: at midnight B.C. time
  with the app open, or at once when the app is opened again.
- A past day picked on purpose stays, also when it is the same day that was dropped before.
- When the app restarts for an update, or Android builds the screen again, the picked day and the Conditions day are read as of today.
- Nothing looks different and no words changed.

## Acceptance
- A test that fails today and pins this: When the picked day comes, the app goes back to following today.

- `packages/ui/src/mapDay.render.test.tsx`: the picked day comes at midnight or in the background, a past day stays, a day picked again stays,
  and the place kept for a restart ages too.
- `packages/ui-native/src/MapDay.shell.test.tsx`: the same through the real Shell: the map, its button, the water page and the web address.
- Not checked: a real phone or browser over a real midnight.

Size: S.
