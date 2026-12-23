# T1833 — The list of a river's parts stays open after a pick

Status: IN PROGRESS — built, Dawson picks from the pictures

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1833 | The list of a river's parts stays open after a pick | IN PROGRESS | — | Dawson's pick (A, B or C), then the pull request |

Release: this release
Affects: both apps

Source: a user's feedback, live-1 of the bug hunt. The list was built to close after a pick (T150).

## Owner
- [x] 2026-12-22 — live-1, "The list of a river's parts closes when you pick a part": "yes"
- [ ] 2026-12-23 — Pick from the pictures: A the list stays open at its size (recommended), B it stays open but shorter, C as today

## What is built (A)
- On the water's Map, an open list of parts stays open when the reader picks a part, presses Upstream or Downstream, or taps another
  part on the map. The list keeps its place and the picked row keeps the focus. The reader closes it with "Hide the list of parts".
- Another water starts with the list closed. No new words.
- B is one number: the list's height in `WaterMapView.tsx` (232 to 150 on a phone).
