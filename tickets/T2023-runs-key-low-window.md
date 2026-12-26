# T2023 — The key of the Runs map has room in a low laptop window

Status: DONE — merged 2026-12-26 (20f461502, PR 1420)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2023 | The key of the Runs map has room in a low laptop window | DONE | 20f461502 | — |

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
- In Chrome on staging data at 1280, 1366, 1440 and 1700 px wide and 560 to 800 high. At 1366 x 625 the opened key shows all four run colours and clears the buttons
  (221 of its 297 px; it was 42), and it opens and shuts by the chip. At 1700 wide it stands beside the card, open, as before.
- `T2023.key-low-window.test.tsx`, and the tests of the shell.
