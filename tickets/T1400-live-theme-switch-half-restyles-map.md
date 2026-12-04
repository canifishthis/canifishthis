# T1400 — Light/dark switch while the app is open leaves the map half restyled

Status: IN PROGRESS — built on feat/ui-sweep-theme; left (Claude): the T1401 PR, and the phone (emulator) switch check. Cause: the web map is built once in the theme it was handed (`runtimeStyle`: basemap flavour, ground, gauge label ink, sprite) and a switch repainted only the layers `applyLook` paints; the phone swaps its whole style so was already right. Fix: `web/restyle.ts` writes every paint value and the sprite that differs between the old and new theme's `runtimeStyle` before the look pass (one style path); salmon circles re-add on `styledOnce`.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1400 | Light/dark switch while the app is open leaves the map half restyled | IN PROGRESS — built on feat/ui-sweep-theme | — | the T1401 PR; phone (emulator) check |

Release: NEXT update, with T1401. Source: Claude, T1401 pictures (2026-12-04). Size: S-M.

## What the angler sees
Phones switch to dark mode on their own at sunset. With the app open:
- light to dark (Facts, Runs): the panels turn dark, the map stays light;
- dark to light (Conditions, Change): the map keeps a dark ground (`background-color` still `#0A0B0D`) under light
  lines, and the label card over the river is drawn as an empty white box.
A fresh load in either theme draws right. Pictures: `.playwright-mcp/sweep/after/o-runs-390-dark.png`,
`o-theme-live-to-light.png` (Playwright `emulateMedia({ colorScheme })` on the dev web app).

## Work
1. Find where the theme reaches the map style on web (MapLibre) and on the phone engine; why a change after load
   misses the ground layer and the label card.
2. Fix so a switch at any time redraws the whole map in the new theme (one style path, as a fresh load does).
3. Proof: a test where it fits; web pictures light to dark and back on Rules, Conditions (Change) and Facts (Runs);
   the phone (emulator) at the T1401 emulator pass.
