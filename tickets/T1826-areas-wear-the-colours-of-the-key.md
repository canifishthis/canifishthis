# T1826 — Zoomed out, the areas on Conditions and Runs are paler than their key

Status: IN PROGRESS — the suggested look is built; it waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1826 | Areas wear the colours of the key | IN PROGRESS | — | the owner's pick, then the pull request |

Release: this release
Affects: both apps

Source: bug hunt r14-paint-1, 2026-12-23.

## What was wrong
Below zoom 8 the Conditions and Runs maps paint whole areas. Each colour was mixed with the paper at 0.55 (`opacity.basin`), and the key showed
the full colours. So in the colour-blind look an area with low water had the colour that the key calls "Normal", and on Runs, in every look, an
area with steelhead in the water now looked like "A run here, not now".

## What changes
The areas are drawn in the key's own colours (`opacity.basin` 1 in the three looks). The field stays one solid sheet, as it was.

## Owner
- [x] 2026-12-23 — Is it a bug that the areas are paler than their key? (findings page, isbug-r14-paint-1) "yes", no note.
- [ ] 2026-12-23 — Zoomed out, how should the areas and the key get the same colour: A the areas get the key's full colours (built), B the areas
  stay pale and the key turns pale too, C as today? (findings page)
