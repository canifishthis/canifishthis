# T1395 — UI batch 0: the shared parts (badge, divider, chevrons, key rows) and a `pnpm ui` gate, before T1372's batches

Status: DONE — 4fa1296c2, 6a2873477, 9ce3ce38f, 0210c4045, b58d0f42e, d75219da7, d2d97cceb, ef2c1603f, 6540b67e5, f1bb0c978 (#577).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1395 | UI batch 0: shared parts (badge, divider, chevrons, key rows) and a `pnpm ui` gate, before T1372's batches | DONE | 4fa1296c2, 6a2873477, 9ce3ce38f, 0210c4045, b58d0f42e, d75219da7, d2d97cceb, ef2c1603f, 6540b67e5, f1bb0c978 (#577) | — |

Release: NEXT update, with T1372 (it goes first; T1372's batches build on it).

Source: owner 2026-12-03 (chat), asking for Claude skills that keep the UI consistent through a refactor, then for the
GSD UI planning run on the next update's UI tickets. Two GSD agents ran read-only (no `.planning/`, no commits):
- `T1395-files/UI-REVIEW.md`: a 6-pillar code audit, 15/24 (type 2, spacing 2, visuals 2).
- `T1395-files/UI-SPEC.md`: a draft design contract for T1372 + T1364 part 2 + T1366.

What the code shows (checked 2026-12-03 on `origin/main` 45a16373c, `app/packages/ui-native/src`, non-test files):
- 26 different raw `fontSize` values (9 to 30, with computed 11.04 and 12.48), and call sites that override `TYPE`
  (`...TYPE.pill, fontSize: 11`).
- `SPACE` (4/8/12/16) and `GUTTER` 16 exist (`theme.ts:210-212`), but most padding, margin and gap is typed raw
  (2, 6, 8, 10 lead; 3, 5, 7, 9, 13 are off the grid).
- No shared badge: `regs/SalmonCard.tsx`, `WaterViews.tsx`, `RunsControls.tsx` and `info/InfoTiles.tsx` each style their
  own. This is why "MODELLED" wraps and SPAWNING is clipped (T1372 items 17, 18).
- 11 different SVG `strokeWidth` values. `ICON_STROKE` is one constant (1.75, `icons.tsx:80`) but is in 24-grid units,
  so the drawn line is 0.9 px at size 12 and 1.75 px at 24.
- Chevrons: Lucide icons in one place, typed `>` / `›` text in others (`regs/KeepBlocks.tsx:237`, `:447`;
  `regs/GroupCard.tsx` inside word strings), and the flow-move arrows reuse the chevron shape (`icons.tsx`).
- Dashed borders mean "disabled" in `water/WaterMapView.tsx:411` and "no forecast" in `shell/ForecastRow.tsx`.
- `tabular-nums` is set in 3 files.

Why a batch 0: T1372's four batches each restyle badges, keys and chevrons inside their own screens. Built that way, the
drift that T1372 fixes comes back. Shared parts plus a gate that fails the build keep it fixed, for every chat and agent.

## Work
1. The shared parts (UI-SPEC section 4; presentation only, words in `core`, rule 25): `Badge`, `Divider`,
   `Chevron` + `NavRow` + `Disclosure`, `LegendRow` + `Swatch`, a `toggle` look on `Chip`, an `external` icon.
2. Tokens: `SPACE` gains 24, 32, 48; `MAP_EDGE = GUTTER`; `tabular-nums` on the sans `TYPE` entries (after a test that
   Archivo has `tnum`); `LEGEND_TEXT` is the one legend size.
3. `Icon` draws the same line width at every size (`strokeWidth = DRAWN_STROKE × 24 / size`); icon sizes 16, 20, 24.
4. `app/tools/check-ui.mjs` (`pnpm ui`, in `check:fast`), shaped like `check-colours.mjs`: rules U1-U10 of UI-SPEC
   section 7, each a per-file count in an allow file that may only go DOWN (`--update` refuses a raise), each entry with
   its reason; `check-ui.test.ts` with a passing and a failing case per rule.
5. No screen changes except where a shared part replaces its copy one for one (pictures for those).
6. Move the contract, as built, to `docs/design/ui-system.md`, and point `.claude/skills/ui-change/SKILL.md` at it
   (the skill points at `T1395-files/UI-SPEC.md` until then).

## Acceptance
- `pnpm check` passes with `pnpm ui` in it; the allow file's counts are today's, each with a reason.
- `system-text-labels.test.ts` covers the badge and a key row at text scale 1, 1.15 and 1.3, 320/360/390 wide: none cut.
- An `Icon` test: the drawn line is the same at 16, 20 and 24.
- Before/after pictures of any screen a part touched: phone and web, light, dark and cvd.
- The skill and AGENTS rule 34c name the shared parts and the gate.

Depends: nothing. Blocks: T1372's batches 1-4. Size: L. Owner: yes (D1 margin, D2 line width). Default: 16 px and 2 px.

## Owner
- [x] 2026-12-03 — D1 page margin: 12 or 16 px (default 16: `GUTTER` is already 16, so no screen moves). D2 icon line
  width as drawn: 1.5, 2, or keep 1.75 (default 2). Asked as whole options with pictures when batch 0 starts.
  Answered 2026-12-04 (T1401, pictures): D1 "A: 16 px, as today (Recommended)"; D2 "A: 2 px (Recommended)".
