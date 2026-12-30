# T2160 — The satellite limit counts the save that is being replaced

Status: OPEN — after 1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2160 | The satellite limit counts the save that is being replaced | OPEN | | Build it with a test; a phone near the limit |

Release: next release
Affects: mobile app

Source: the independent review of T2158 (PR 1562), 2026-12-30. It is on main from before that change.

## Owner
- [x] 2026-12-30 — on the card "Fix the satellite limit check when a new save replaces an old one?": "Fix it after 1.1.0".

## What happens
The save window leaves the save it will replace out of the 750 packs (`useCorridorSave.native.tsx`, the `held` handed to `corridorFit` and `corridorSpaceVM`). But that save
stays on the phone until the new one is kept, so during the download both count. Near the limit the window says a save fits, and the download can then be refused.
The free space on the phone has the same gap: both saves lie on it for a while.

## Fix
Count the old save in what must fit during the download, and leave it out only of what is said about "after this save". Packs that both share count once.
New words for it, if any, need the owner's yes.

## Test
A phone (or the test bed's near-limit seed) with a save to replace and less room than both need: Download is off before it starts, not refused halfway.
