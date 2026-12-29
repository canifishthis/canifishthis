# T2112 — Depth charts of a region can be saved for offline

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2112 | Depth charts of a region can be saved for offline | IN PROGRESS — built, in its pull request | — | the merge |

Release: this release
Affects: mobile app

Source: the checks of 1.1.0-rc.2 on the real phones, 2026-12-28 (Android regions 2, 4 and 7B, iPhone region 4).

## Owner
- [x] 2026-12-29 — decision card "Fix these two new bugs for rc 3 as well?": "Yes, both".

## What was wrong
- More, Offline maps, Depth charts by region, Save stopped with "Download failed" after the first 8 MB, each time.
- `piecesFill` (T1911) kept one object for the piece's file. On a phone `move` gives that object the new name (expo-file-system, both systems),
  so after the first piece it stood for the `.part` itself: the next round deleted the first piece and then looked for a file that was not there.
- The test did not see it, because its stand-in for `move` left the object's name as it was.

## Work
- The piece's file object is made new for each piece.
- The test's stand-in renames the object as the phone does, and does not open a file that is not there.

## What it does now
- A region's charts come piece by piece to the end, and a stopped one goes on where it was.

## Acceptance
- `install.stoppable.native.test.ts`: with the true stand-in, two of its tests fail on the old code ("No such file: ...part.tail", the Mac's log line)
  and all pass now.
- Not checked: a real phone. The Mac's steps are in T1600's cloud page.

Size: S.
