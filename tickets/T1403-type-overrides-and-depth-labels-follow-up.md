# T1403 — Text sizes from tokens, not overrides; map depth lines follow the Depth units setting
Status: IN PROGRESS — left (Claude): before/after pictures on the phones (text 1 and 1.3; the iPhone depth lines were not shot), on rc.3; merged #575 #577 #639 #690 #698

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1403 | Text sizes from tokens, not overrides; map depth lines follow the Depth units setting | IN PROGRESS | 6a7558ee3, 1db523b1e, 01172dccc | Claude: before/after pictures on the phones (text 1 and 1.3; the iPhone depth lines were not shot), on rc.3 |

Source: the independent review of T1401 (`feat/ui-sweep`), 2026-12-04. Items it found that are real but not bugs, and
too wide to fold into that PR. Release: the one after T1401.

## Work
1. About 30 `...TYPE.<x>, fontSize: 12` overrides in `app/packages/ui-native/src` (the ui-change skill forbids a
   fontSize over a `TYPE` spread). 17 do nothing (`micro`, `caption`, `pill` are already 12): drop them. The rest
   want tokens: `figure` at 12 (UpdatesLogPage, ReportPage, InfoPages, LeadUpStrip), `small` at 12 with its own line
   (OptionRow, SpotRow, SpotsScreen, SpotPhotos, LeadUpStrip), `metaBold` at 12 / 12.5 (barParts, NetBanner,
   ReplacedBanner, Chip), `figure` at 12.5 (DeveloperCard, InfoPages). Use `typeAt` where it fits. Shrink
   `tools/ui-contract.allow.json` to match; no size moves (pictures before and after prove it).
2. `BasinDays.tsx` "—" in a 12 px swatch: `lineHeight: 12` equal to its size; check text scale 1.3 on Android
   (clipped or not) and fix it as a mark, not words.
3. The native scale card (`native/ScaleBar.tsx`, T1400) uses literal offsets (`-6`, `-5`) and `fontSize: 12`,
   `lineHeight: 15`: take them from `MAP_EDGE` / `SPACE` / a `TYPE` token, matched to the web `controls.css`.
4. Depth lines on the map print both units ("12 m / 39 ft", `layers.source.json` `feetSuffix`, T1293), while T1397's
   owner pick is "metres or feet, never both". Make the line labels follow the Depth units setting on both engines
   (web restyle and native style swap), one unit at a time.

## Acceptance
`pnpm ui` allow list smaller by the removed overrides, no text size changed in the pictures (phone 360, web 1280, text
1 and 1.3); depth line labels show one unit, the chosen one, on MapLibre web and phone. Depends: T1401 merged.
Size: M. Owner: no new look, except 4's pictures.

## Owner (2026-12-07)
- [x] Item 4 (pictures `T1411-files/step5-b/T1403-*.png`) → "a chosen unit but maybe we should add a set up settings on first load to have user select units for app then in settings they could change it later": each depth line shows only the unit chosen in Depth units (option A); the first-open units choice is T1458 (pictures first).

## Built: item 4 (2026-12-07, branch feat/T1379-T1403-spot-page)
- `layers.source.json` `label.feetSuffix` now builds the feet text into layer metadata `app:text-field-feet`; the style's
  `text-field` is metres only ("22 m"). `depth-unit.ts` (`@app/map`) writes the feet text ("72 ft") from the Depth units
  setting: the web restyles live (`web/useDepthLabels.ts`, `setLayoutProperty`), the phone's style is composed with it
  (`composePhoneStyle` `depthUnit`, a style swap). `DepthUnitMapRoot` (ui-native, in App.tsx) hands the setting to the map.
- Style golden re-recorded (`STYLE_GOLDEN=write`): only the two `__label` layers move. Tests: `tools/depth-unit.test.ts`,
  `tools/depth-lines.test.ts`. Pictures: `/private/tmp/claude-502/s/347619679651/scratchpad/s5-spot/` (web 900 and 390,
  metres and feet, light and dark, `before-` and `after-`; phone: `android-depth-1-metres.png`, `android-depth-2-feet.png`, one unit each,
  the label swapped by the setting with no restart; the iPhone depth pictures were not made: the sim's Settings page could not be scrolled by the test bed).
- Not in this change: items 1-3, and T1458 (units on first open).

Independent review of item 4 (2026-12-07): no blocker. The phone's composed style got a feet test (01172dccc). Still untested: the web hook `useDepthLabels` against a mocked map and `DepthUnitMapRoot`'s context hand-over (verified by the pictures only).

## Built: items 1-3 (2026-12-08, batch 4, `b012/4-tiles`)
- Item 1: every `...TYPE.<x>, fontSize: 12` / `12.5` override in `ui-native/src` is gone (25 files). Where the token already
  had the size (`micro`, `caption`, `pill`, `month` at 12) the override was dropped; `small` at 12 is `caption` (same face,
  size, line); the rest are four new tokens with the same numbers: `figureSmall` (12/17), `figureMid` (12.5/17),
  `metaBoldSmall` (12/15), `microMid` (12.5/15). `metaBold` at 12.5 is now the token's 12.48 (0.02 px). `ui-contract.allow.json`
  shrank (U4 counts down; `check-ui --update`). Left on purpose: `Chrome.tsx` `bodyStrong` at 12.5 (not in this list) and the
  sizes other than 12/12.5 (13, 14, 16...), which are T1372's sweep.
- Item 2: `BasinDays` no-reading "—" is a drawn 10x2 ink bar in the swatch (`basin-days-day-<n>-dash`), not a glyph: no text
  size can clip it. `BasinDays.test.tsx` pins it.
- Item 3: T1464 had already removed the `-6`/`-5` offsets. The ruler's numbers (12 px on 15, 4 px in, 2 px above, 7 px
  ticks, 1.5 px rule) are one `SCALE_RULER` in `packages/map/src/geometry.ts`; `native/ScaleBar.tsx` reads it; the web CSS
  types the same values and `tools/map-credits.test.ts` holds the two together.
