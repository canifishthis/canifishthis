# T1817 — The Facts tab shows its facts on a phone held sideways

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1817 | The Facts tab shows its facts on a phone held sideways | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: r11-look-1 of the bug hunt. Dawson's answer on the All findings page, 2026-12-23.

## Owner
- [x] 2026-12-23 — r11-look-1, "On a phone held sideways, the website’s Facts tab shows only the map": "yes", no note. The card's suggestion:
  "On a short screen, let the map scroll away with the facts."

- [x] 2026-12-25 — r52-others-3, "On a phone held sideways, the Facts map shows half of B.C. and hides the river": yes, with the note "Sideways could
  create 2 column? ". The fix is below. The two columns are a new look: pictures first, then his pick.
- [x] 2026-12-25 — how the Facts page looks on a phone held sideways, three whole options with pictures: "A: facts left, map right".

## What it does now
- In a low window (under 480 px high, T1687's `useLowWindow`: a phone browser held sideways, a small laptop at 200%) the Facts map is its
  least height, 160 px, and stands in the page that scrolls. The first facts show under it, and the map scrolls away with them.
- The room kept clear of the water is at the left and right there, not above and below: 116 px for the water, where 40 were left (r52-others-3).
- **Two columns** (his A): a low window from 640 px wide has the facts at the left and the map beside them, half each. The map keeps its place
  while the facts scroll. The water's name stands on the map with the key under it, as on a phone held upright. 640 px (`SIDEWAYS_MIN`) is Claude's
  number: under it a column of facts has no room for two tiles. The line above on 160 px holds for a low window narrower than that.
- Any higher window is as before: the map stays, the facts scroll under it. The phone apps stay upright, so they never have it.
