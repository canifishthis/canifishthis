# T1271 — The other first-visit speed-ups: compression, fonts, the tap's reads together

Status: IN PROGRESS — lane T1271 (worktree wt-T1271, branch perf/T1271-first-visit-compression-and-fonts): each item measured on a main build first; an item with no real gain is not built.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1271 | The other first-visit speed-ups: compression, fonts, the tap's reads together | IN PROGRESS | — | measure each item on main (slow 4G, good 4G, wifi), build only what gains; numbers in the lane report |

Source: T737 follow-up measurements (owner asked "are there no other easy speedups?", 2026-11-27/28; planning notes
`owner-questions/T737/NOTES.md`, ranking items 1, 2, 4, 5, 6, 7). Parent: T737. The notes measured the STAGING site (an older
build); main already has the low-bandwidth mode, so every item is re-measured on a main build before it is built.

## Work
1. JS bundle as brotli (today zstd from the CDN): where the web build is hosted and who picks the encoding; repo-side only.
2. Release data files as brotli for the web: a design with numbers only if it needs a manifest / contract change.
4. Only the fonts the first screen draws are waited for.
5. The tap's five reads (geo, water-N, cw-through, regs-N, access) started together, if independent.
6. Start-up feed calls deduped.
7. `bc_outside.geojson` served compressed (it is octet-stream today).

## Acceptance
One before / after table per item (map usable, first tap card / name / answer; slow 4G, good 4G, wifi; 3+ runs, medians).
An item that gains nothing is recorded with its numbers and not built. Not touched: the start gate (T737 branch), the boot
picture, code-splitting maplibre (T914), any deploy or live service.
Depends: T737. Size: M. Owner: no. Default: build only what measures a gain.
