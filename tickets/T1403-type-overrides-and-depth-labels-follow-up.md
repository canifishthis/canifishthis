# T1403 — Text sizes from tokens, not overrides; map depth lines follow the Depth units setting
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1403 | Text sizes from tokens, not overrides; map depth lines follow the Depth units setting | OPEN | — | all (Claude) |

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
