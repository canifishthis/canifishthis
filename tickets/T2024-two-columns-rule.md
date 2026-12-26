# T2024 — When a water's page has two columns, and when one

Status: IN PROGRESS — option A built on `fix/T2024-two-columns-rule`, waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2024 | When a water's page has two columns, and when one | IN PROGRESS | — | the owner's pick; merge |

Release: this release
Affects: web app

Source: bug hunt r97-desk-4 (2026-12-25). In a window just over 480 px high (820 x 500) a water's Map tab had half the map, and the open list of
parts took all of it, with the main button below the window.

## Owner
- [x] 2026-12-25 — r97-desk-4, a fault to mend: yes, note "This could maybe be 2 column in this case? We need to figure out when 2 column vs one "
- [ ] 2026-12-25 — which rule? A (Rec.): two columns from 900 px wide, or when the window is wider than it is tall (from 640 px wide), else one;
  B: two columns only from 900 px wide, and in a low window one column with a short card that scrolls under the map

## Built (A)
- One function, `twoSides` in `packages/ui/src/layout.ts`; the Map tab and Facts both ask it (`useTwoSides`). Facts had two columns only under 480 px high.
- Beside the map the steps, "Show regulations", the list of parts (as long as it is) and the report link are one column that scrolls.
- A window that is turned or resized under 900 px keeps its map: the same tree, laid out another way.
- A computer's page (from 1280 px, T1630) has its two sides already, so its map pane never splits. In a low window the open list there is shorter
  (three rows at least), so the map keeps about 40 % of the height. It had 143 px at 1366 x 625.
- Not changed: the main maps' days and runs beside the map (T2004), upright phones, tablets from 900 px.
- 640 px (two narrow phones side by side) was T2004's number.

## Checked
- In Chrome on staging data, the Skeena River: Map tab at 740 x 360, 820 x 500, 899 x 700, 1366 x 625 and 1366 x 520, Facts at 820 x 700. At 820 x 500 the map keeps
  410 x 354 px with the list open (it had none). Turned from 740 x 360 to 360 x 740 and back, the page keeps the same map.
- `T2024.two-columns.shell.test.tsx`, `layout.test.ts`, and the tests of the split, the low window and Facts. Not tried on a real phone or in Safari.
- At 1366 x 520 the map beside the card has 138 px with the list open: three rows of the list are the least it shows.
