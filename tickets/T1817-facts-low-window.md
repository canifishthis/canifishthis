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

## What it does now
- In a low window (under 480 px high, T1687's `useLowWindow`: a phone browser held sideways, a small laptop at 200%) the Facts map is its
  least height, 160 px, and stands in the page that scrolls. The first facts show under it, and the map scrolls away with them.
- Any higher window is as before: the map stays, the facts scroll under it. The phone apps stay upright, so they never have it.
