# T1856 — The Depth key showed lines that are not drawn, and Download was grey with no reason

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1856 | The Depth key showed lines that are not drawn, and Download was grey with no reason | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r22-marks-3, r30-bell-1).

## What changes
- The key of the Depth map, and of the Rules map with depths on, has no rows "Depth line, in metres" and "Every 10 m" any more. The map has drawn
  only the colours and the numbers since T1289, and on 320 of 521 lakes the numbers do not go in steps of 10 m.
- Saving satellite pictures of a water whose pictures a saved neighbour already holds: the window says "It is already on this device." over the
  grey Download button. The words were made before, and never shown.

"Depth lines / No depth lines", the names of the two lake colours over it, stay as they are.

## Owner
- [x] 2026-12-24 — Are these bugs? Yes to both, on the findings page.
