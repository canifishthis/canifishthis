# T2004 — On a phone held sideways, the Conditions and Facts maps keep their room

Status: IN PROGRESS — built, waits for its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2004 | On a phone held sideways, the Conditions and Facts maps keep their room | IN PROGRESS | — | merge |

Release: this release
Affects: web app

Source: r80-twin-6 of the bug hunt. Dawson's answers on the All findings page, 2026-12-25.

## Owner
- [x] 2026-12-25 — r80-twin-6, on a phone held sideways the days and the runs cover most of the Conditions and Facts maps: yes, no note.
- [x] 2026-12-25 — q-words-124, where the days and the runs stand, two whole options with pictures: a, "Beside the map, tabs below". No note.

## What it does now
- In a low window (under 480 px high, T1687) from 640 px wide, the foot of the Conditions and Facts maps is a panel at the left, 320 px wide
  (the narrowest phone, so what it holds is drawn as on that phone). The map is what is right of it. The tabs stay below.
- The line of buttons (Key, Flow, Level, Temp, Change; Runs, Stocked, Depth) is at the panel's foot. What is longer than the panel scrolls.
- An open key takes the place of the days or the runs. Under Depth and Stocked nothing else stands there, so the key does, with no Key button.
- Search has the whole window, as before. The Rules map is as before: its foot is the line of buttons alone.
- The map kept under an open page keeps the room it had, so Back moves nothing. A water found by search opens from the whole window: Back brings
  the panel back and frames the water beside it.
- The phone apps stay upright, so they never have it.
- 320 px and "the key stands there under Depth" are Claude's: his picture showed 288 px, too narrow for the four buttons beside the word Key.

## Proof
- `T2004.sideways.shell.test.tsx`, `shell/InfoFoot.toggle.test.tsx`. Seen in Chrome at 740 x 360 and 667 x 320, turned upright and back.
- Not tried on a real phone.

## Test on the Mac
Line 44 of `T1600-files/cloud-mac-checks.md`.
