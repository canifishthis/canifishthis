---
name: ui-change
description: Use before ANY change to how the app looks or reads — a screen, component, legend or map key, map control or mark, badge, chip, icon, chevron, spacing, text size, colour, words on screen, a UI refactor or a T1372 / T1395 batch — and before reviewing or proposing one. It keeps the app's look consistent: which shared parts, tokens and owner rules to use, how to ask the owner, and how to prove the change. Also load it in any sub-agent brief for UI work (AGENTS rule 34c).
---

# UI change: keep the app looking like one app

Rule of the skill: **use the system; never type a one-off.** If the system lacks what you need, say so in the ticket
(or file one) and use the closest shared part. Do not invent a local style.

## 1. Read first (only the part you need)
- The UI contract `tickets/T1395-files/UI-SPEC.md` (OPEN rows: use the stated default) and its audit `UI-REVIEW.md`.
- The cleanup list: `tickets/T1372-*.md` (items A1-D), and the ticket you are on.
- AGENTS.md "The app (`app/`)", rules 22-34c. `app/README.md` "Web and native code".
- Owner look rulings: `docs/OWNER-RULINGS.md` — grep "Tester pictures", "Return batch 2 (the map look)",
  "Design decisions come as whole options". Read before changing any map control.

## 2. Use these, never a literal
| Need | Use | Where | Guard |
|---|---|---|---|
| Colour | palette tokens; map colours by token name | `ui-native/src/theme.ts`, `packages/map/style/tokens.json` | `pnpm colours` (no hex) |
| Text size and face | `TYPE`, `typeAt`, `LEGEND_TEXT`; never override `fontSize` on a `TYPE` spread | `ui-native/src/type.ts` | `pnpm ui` |
| A label in a control | `LABEL_PROPS` + `labelMinWidth`: one line, whole; the control grows first (T1201) | `type.ts` | `tools/system-text-labels.test.ts` |
| Spacing | `SPACE`, `GUTTER`, `MAP_EDGE` | `theme.ts` | `pnpm ui` |
| Corners | square: `RADIUS` is 0; `round()` only for a true circle | `theme.ts` | `tools/one-button.test.ts` |
| Press target | 44 px: `hitProps`, `MIN_HIT` | `ui-native/src/regs/hit.ts` | `tools/a11y-walk.mjs` |
| Buttons, chips, segments | `Button`, `Chip` (look `toggle` for on/off), `CornerStrip` | `ui-native/src/` | |
| Icons | `Icon` from `icons.tsx` (Lucide copies); sizes 16/20/24 | `icons.tsx` | |
| Map key | `MapCard` with `KeyBar`, opening a `KeyBody` (the owner's pick: one card and one key on every map tab) | `ui-native/src/shell/MapCard.tsx`, `KeyBody.tsx` | |
| Map layers | edit `layers.source.json`, then `pnpm style:build` | `packages/map/style/` | `pnpm style` |
| Map controls and overlays | the shared credits `MapCredits.tsx` and row `chrome.ts`; the web map's own in `web/` (`controls.css`), the phone map's in `native/` (`MapOverlays.tsx`, `ScaleBar.tsx`): a change lands on both (T1433) | `packages/map/src/` | `pnpm platform` |
| Shared parts | `Badge`, `Divider`, `Chevron` / `NavRow` / `Disclosure`, `LegendRow` / `Swatch`, `Card`, `SectionHead` | `ui-native/src/` | `pnpm ui` |

## 3. The look rules (the owner's; source in brackets)
- Square corners and the hard-shadow look; never round to "look modern" (T425, T367).
- Map screens: the top holds only search and the day; one floating "Key" near the bottom; no +/- on phones; the same
  rail buttons in the same place on every map tab (T1202, T1372 B9-B10).
- One bordered card per thing; no loose captions or big gaps (T367). A two-way choice stays a visible segmented control.
- Bright frame and accent only on things you can tap; muted frame on legends, stat tiles, badges (T1372 D tier 2).
- Chevrons: `>` goes to another screen, `v` opens in place, `↗` is external or a map jump; nothing else (T1372 D tier 3).
- Dashes only where they carry data (no-forecast tiles, routes, gear edges); never for disabled (UI-SPEC 6.4).
- Every colour bar has a whole key under it; key words are never cut, at any text size (T1372 A1, D).
- Words: plain and short for a reader with English as a second language and poor eyes; no idioms; nothing under
  12 px for words (owner 2026-11-30; `TYPE.pill`). Every new word lives in `core` `*_WORDS` with a whole-string test
  (rule 33), and is a proposal until the owner says yes.
- Logic is never in a component (rules 24-25); web/native differ by file (rule 34a); ARIA props (rule 34).

## 4. Asking the owner
A new look, word or layout is a proposal (AGENTS 34d). Each option is BUILT in the app (a switch or a branch) and shot
from the real screen, never a drawn mock-up. Put 2-4 WHOLE options (A-D), each complete with the same real examples and
"Today" for comparison, recommended first, as ONE question in a dialog, with one labelled picture per question shown in
the chat just before it (never a repo path, never an artifact page). Batch questions; build with the stated default
meanwhile; write his answer into the ticket's `## Owner` line the same turn.

## 5. Proof before review
- `rtk proxy pnpm -C app check` (unfiltered; it runs `pnpm ui`).
- Pictures before and after: phone 320 / 360 / 390 wide and web 900 / 1280; light, dark and cvd; text scale 1, 1.15,
  1.3. Web (MapLibre): `bash scripts/app-dev.sh`, then http://localhost:39218. Phone (Mapbox, the only phone engine since
  T1433): the kept `n1_pixel_mapbox` emulator and `n1_iphone_mapbox` simulator, the test bed's defaults.
- `tools/system-text-labels.test.ts` for any new label or key row; `tools/cvd.test.ts` for a new colour or mark.
- Test anchors and testIDs stay; a reworded string updates its whole-string test in the same commit.
- `tools/store-shots/hooks.test.ts` (T1567): the store pictures and store video press testIDs, tab names and button
  words. A rename or removal fails it, naming the store script: update that script in the same PR; if the screen is
  gone, ask the owner what the store scene shows now.
