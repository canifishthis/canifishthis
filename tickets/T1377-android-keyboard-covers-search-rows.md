# T1377 — On Android the keyboard covers some search results

Status: OPEN — 0.12.0 (UI)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1377 | On Android the keyboard covers some search results | OPEN — 0.12.0 | — | reproduce on the emulator; the result list keeps clear of the keyboard; a test-bed step |

Source: production report 1a9685d7495d8267 (2026-12-03 03:15 UTC, bug): "In search on Android keyboard covers some of the
search items when it is open". The search sheet's behaviour was T730.

## Work
Reproduce with a long result list; make the list end above the keyboard (keyboard inset / adjustResize on the sheet),
so every row can be scrolled into view while the keyboard is up. Check iPhone too (the same component).

## Acceptance
With the keyboard open the last result can be scrolled into view and tapped, on Android and iPhone; emulator shots.
Size: S. Owner: no.
