# T2092 — A picked day that has come goes back to today

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2092 | A picked day that has come goes back to today | OPEN | — | the fix (app) |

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

## Acceptance
- A test that fails today and pins this: When the picked day comes, the app goes back to following today.

Size: S.
