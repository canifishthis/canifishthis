# UI Review - current app (code-only audit)

> T1395 note (2026-12-03): a GSD `gsd-ui-auditor` run (Sonnet), kept as written except this note. Two corrections, from
> reading the code: a spacing scale DOES exist (`SPACE` s1..s4 = 4/8/12/16 and `GUTTER` 16, `theme.ts:210-212`, used in 65
> files); most spacing is still typed raw. Fix 1's "10 px tracked caps" is overruled by UI-SPEC.md flag 2 (badges stay 12).

Baseline: abstract 6 pillars + T1372 section D + theme.ts/type.ts. Screenshots: not captured (code-only, by instruction).
Paths below are under app/packages/ui-native/src.

## Scores
| Pillar | Score | Key finding |
|---|---|---|
| 1 Copywriting | 3/4 | Plain, ESL-aware words; MODELLED wraps (T1372 17), long "Drag or pinch" lines cut, no length budget for badge copy |
| 2 Visuals | 2/4 | Three hand-made badge/pill styles, two chevron systems, dashed borders mean "disabled", round pins in a square app |
| 3 Color | 3/4 | Tokenised, hex gate holds; tier rule (bright border = tappable) not enforced; "may be private" too close to docks (T1364) |
| 4 Typography | 2/4 | 26 distinct raw fontSize values in non-test files (9, 9.5, 10, 10.5, 11, 11.04, 11.5, 12, 12.48, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16-23, 26, 30) against a TYPE scale; tabular nums in 3 files only |
| 5 Spacing | 2/4 | No scale: padding/margin/gap values 0-80 raw; 15 different values between 1 and 16 (incl. 3, 5, 7, 9, 13); 6 and 8 and 2 dominate but 3/5/7/9/11/13 persist |
| 6 Experience | 3/4 | Offline, 44 px Button, labels (277 a11y labels), error/loading states exist; chart zoom and chips below 44 px, chips cut at large text |
**Overall 15/24**

## Findings (evidence)
- Badges: no shared component. regs/SalmonCard.tsx:42-46 local `Chip` (pad 6/2, `palette.r.chip`, `TYPE.pill` overridden to fontSize 11). WaterViews.tsx, RunsControls.tsx and info/InfoTiles.tsx / info/StreamMapCard.tsx (MODELLED tag, lines 4 and 113) each style their own. Also a second `Chip.tsx` exists and the SalmonCard one shadows its name. The type.ts T1201 rule says a badge label is one line and whole, but nothing makes a badge obey it, so MODELLED wraps.
- Type: TYPE.pill/section/small exist, yet call sites override size (`...TYPE.pill, fontSize: 11`; `...TYPE.small, fontSize: LEGEND_TEXT`). Odd sizes 11.04 and 12.48 are computed values leaking in. Counts: 12 x22, 13 x18, 11 x15, 14 x12, 10 x11, 17 x10.
- Stroke: icons share ICON_STROKE = 1.75 (icons.tsx:80, good) but T1372 asks 1.5 or 2; ObstacleIcon uses per-shape widths (icons.tsx:276). Chart/legend strokes are raw in Hydrograph.tsx:87-174,419 (1, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.4), DonorMap.tsx:139-158 (2, 1.5, 3.5), ConditionsPanel.tsx:469-475. Chart data lines may vary on purpose; icons and legend swatches should not.
- Chevrons: two systems. Icon set maps back/next/expand/collapse to Lucide chevrons (icons.tsx:52-58), while text glyphs are typed inline: regs/KeepBlocks.tsx:237,447 (`>` as text, sub colour), "See every regulation line ›" (regs/GroupCard.tsx), "How to tell a hatchery fish ›", menu/MoreScreen.tsx:144 own `Chevron`, fold arrows as text. The rule "> next screen, v in place, up-right external" is not encoded anywhere. Also T1299 reuses chevrons-up/down for flow move (icons.tsx:76,224) - a third meaning (trend) on the same glyph.
- Dashed borders: water/WaterMapView.tsx:411 (disabled), shell/ForecastRow.tsx:71,97,225 (pale/empty/Lowest part), DepthBandKey dotted. Dashed already means "disabled" in one file and "not yet known" in another.
- Round marks: theme.ts:176/204 admits "one round thing"; yet round() circles also in barParts.tsx:33,101-108 (badge dots), InfoPanels.tsx:133 (22 px map pin), MiniMap.tsx:79 (`r.pill`). Pins conflict with the square rule (T1372 A4).
- 44 px: Button.tsx:63-68 honours 44 (small = 30 high with a 44 hit area via hitProps - fine). ChartControls.tsx -> CornerStrip segments; chip/strip heights unverified at 44, T1372 A8 flags them. Badges are not pressable so are exempt.
- Tabular figures: only regs/ChangesLine.tsx, regs/LicenceAnswer.tsx, info/StreamMapCard.tsx. FACE.figure (JetBrains Mono) exists but is not the default for numerals in tiles, legends or stat cards.
- Spacing literal counts (padding/margin/gap): 2 x125, 6 x132, 8 x160, 10 x100, 4 x93, 12 x76, 14 x49, 3 x35, plus 5/7/9/11/13 about 55 total off a 4/8 grid.

## Top 10 fixes
1. One `Badge` component (tier 1: one line, no shrink, 2/6 pad, square, 1 px border, 10 px tracked caps, labelProps); replace SalmonCard.tsx:42, WaterViews, RunsControls, InfoTiles - T1372 D (tier 1), 17, 18.
2. Shorten badge copy (MODELLED -> MODEL) and add a width test in tools/system-text-labels.test.ts - D, 17.
3. Add `SPACE` scale (4/8/12/16/24) and `FONT` roles; lint raw padding/fontSize in non-test files; migrate the 26 sizes onto TYPE - D (grid), NEW for type scale (T1372 mentions only grid and 10 px caps).
4. One chevron API: `<Disclosure kind="screen|open|external|trend">` over Icon; remove text `>` in KeepBlocks.tsx:237,447, MoreScreen Chevron, GroupCard - D tier 3, A5.
5. Set ICON_STROKE to 2 (or 1.5) and route DonorMap/legend swatches through constants - D tier 3.
6. Tier 2 border rule: bright border + purple fill only when pressable; remove dashed from ForecastRow.tsx:225 and legends - D tier 2, A8.
7. `tabular-nums`/figure face on every numeric Text via one `Figure` helper - D grid; NEW as a helper (T1372 says "every figure" but no mechanism).
8. Square the pins (InfoPanels.tsx:133, MiniMap.tsx:79, barParts.tsx badge dots; keep theme CIRCLE only for dot indicators) - A4.
9. Make every legend whole at large text (LEGEND_TEXT = 15 with numberOfLines={1} at RunsControls.tsx:218 is what cuts "Very low"): wrap or shrink columns, not clip - A1, A2, C13.
10. Single `Key` pattern shared by Rules, Conditions, Runs, Depth (shell/MapKey.tsx) and one layer-switcher position - B9, B10. Also "may be private" shape plus colour (T1364 part 2) - NEW relative to T1372, owned by T1364.

## NEW (not in T1372)
Type-scale consolidation (3), figure helper (7), lint/gate for spacing and font literals (3), second chevron meaning for trend (4), dashed-border semantics conflict between WaterMapView disabled and ForecastRow empty (6).

## Files audited
Chrome, theme.ts, type.ts, icons.tsx, Button.tsx, Chip.tsx, ChartControls.tsx, regs/SalmonCard.tsx, regs/KeepBlocks.tsx, shell/ForecastRow.tsx, shell/MapKey.tsx, water/WaterMapView.tsx, InfoPanels.tsx, MiniMap.tsx, barParts.tsx, Hydrograph.tsx, DonorMap.tsx, menu/MoreScreen.tsx plus grep sweeps of ui-native/src; T1364, T1366, T1372 tickets.

Caveat: counts are from grep on non-test .ts/.tsx (excluding generated); the earlier "~60 files / 13 sizes" in the brief is understated: 26 distinct fontSize values found. SVG strokeWidth: 11 values confirmed. Registry audit: not applicable.
