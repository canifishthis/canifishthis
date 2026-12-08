# T1377 — On Android the keyboard covers some search results

Status: DONE (1d38a0e6d) — 0.12.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1377 | On Android the keyboard covers some search results | DONE — 0.12.0 | 1d38a0e6d (#689) | — |

Source: production report 1a9685d7495d8267 (2026-12-03 03:15 UTC, bug): "In search on Android keyboard covers some of the
search items when it is open". The search sheet's behaviour was T730.

## Work
Reproduce with a long result list; make the list end above the keyboard (keyboard inset / adjustResize on the sheet),
so every row can be scrolled into view while the keyboard is up. Check iPhone too (the same component).

## Acceptance
With the keyboard open the last result can be scrolled into view and tapped, on Android and iPhone; emulator shots.
Size: S. Owner: no.

## Findings (T1411 step 5, behaviour lane)
Cause (read from code, not yet seen on a device): Android draws edge-to-edge (API 35), so the window is not shrunk for the
keyboard; the search sheet is `bottom: 0` and its lower rows sat under the keyboard. Fix, no new look: `SearchSheet` pads the
list's foot by what the keyboard overlaps the sheet (`footRoom` against the sheet's own box, `useKeyboardTop`): nothing where
the platform already shrank the page, nothing at half size. Both platforms share the file; iPhone gets the same padding.
Test `SearchSheet.keyboard.test.tsx` (fails before). Left: emulator + iPhone shots with a long list, keyboard up, last row tapped.

## Phone proof (2026-12-07, main chat, #689 build installed over on the kept devices)
- n1_pixel_mapbox: with the keyboard up, the search list scrolls clear of it: the last row can be read and tapped, and
  the keyboard stays up while the list scrolls. Passes.
- n1_iphone_mapbox: the keyboard never covered the rows on iOS before the change either (not an iOS bug); the change
  leaves it as it was.
