# T2023 — The key of the Runs map has room in a low laptop window

Status: IN PROGRESS — built, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2023 | The key of the Runs map has room in a low laptop window | IN PROGRESS | — | merge |

Release: this release
Affects: web app

Source: bug hunt r97-desk-3 (2026-12-25), a leftover of T1655's narrow key, not live. In a window 1280 to 1600 px wide and low (1366 x 625, a laptop with the
browser's own bars) the key stood open by itself over the wide runs card with one of its nine lines, and at 500 to 560 px high on the map's buttons.

## What it does
- Where the key has under 160 px over the runs card (`DESK_KEY_OVER`, the four lines of the run colours), it starts shut. One press on Key opens it at the
  bottom right ON the card, in the place it has beside a narrower card, with the room up to the map's buttons. Another press shuts it.
- A key that the reader opened or shut stays so when the window changes.
- The keys of the Rules, Conditions and Depth maps are as before, and so are phones.

## Checked
