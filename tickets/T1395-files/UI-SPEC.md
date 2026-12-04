---
status: draft
phase: next-update UI cleanup (T1372 + T1364 part 2 + T1366 alignment)
design_system: ui-native (theme.ts / type.ts / icons.tsx / Button / Chip), react-native-web; no shadcn, no Tailwind, no new UI package
sources: T1372 (section D = owner's draft), T1364, T1366, AGENTS.md rules 22-34b, app/packages/ui-native/src/{theme,type,icons,Button,Chip,MapRail,shell/*,info/*}.tsx
---

# UI-SPEC: the next update's UI cleanup

> T1395 note (2026-12-03): written by a GSD `gsd-ui-researcher` run (Sonnet) for planning; checked against the code by the
> chat that filed T1395. A DRAFT: every OPEN row is the owner's pick, and nothing here is built. One change from it: item 15
> (depth units) is its own ticket, T1397, not part of batch 1; item 11 is T1396.

Planning contract only. Nothing here is implemented. OPEN = the owner's whole-options choice (section 9); every OPEN item has a default
so batch 0 can start before the owner answers.

## 0. What already exists (do not re-specify)

| Thing | Where | State |
|---|---|---|
| Colour | `theme.ts` `Palette`, read from `packages/map/style/tokens.json` + `themes/{light,dark,cvd}.json`; gate `tools/check-colours.mjs` | Complete. Contract adds at most ONE token (`color.ui.maybe-private`, 6.3). |
| Corners | `RADIUS` all 0; `round(side)` for circles only; `tools/one-button.test.ts` refuses a literal `borderRadius` | Square already. Only map marks, `ChangeKey` swatches (`round(4)`) and a few dots are round. |
| Spacing | `SPACE` s1..s4 = 4, 8, 12, 16; `GUTTER` 16; `WATER_FRAME.gutter` 16 | Real code also types 6, 7, 10, 13, 14 (MapKeyCard padding 10, `KEY_EDGE` 14, `RAIL_RIGHT` 14, `ChangeKey` right 8). |
| Type | `TYPE` (about 35 entries, sizes 9.5 to 30), `LEGEND_TEXT` 15, `LABEL_SCALE` 1.3, `LABEL_PROPS`, `labelMinWidth`, `typeAt` | Rich but inconsistent for legends (14, 14, 15, 12; see 3). |
| Icons | `icons.tsx` (Lucide copies), `ICON_STROKE = 1.75` in a 24 grid | Drawn stroke scales with `size` (see 6.1: a real bug in the system). |
| Hit | `regs/hit.ts` `hitProps`, `MIN_HIT` 44, a11y audit | Keep. |
| Buttons / chips | `Button` (solid, ghost, danger, small, link), `Chip` (choice, day, chart), `CornerStrip` (joined segments) | Keep; Chip `chart` look becomes the toggle chip (6.5). |
| Key | `MapKeyChip` + `MapKeyCard` + `useMapKey` (shell/MapKey.tsx, chip word "Key", label "Map key") on the Rules map | This IS the owner's pick; it becomes the one key on every map tab. |
| Split | `WaterSplit`, `useWaterMapSplit`, `SPLIT_TEXT_WIDTH` 420 (WaterFrame.tsx) | T1366 reuses it; item 12 must too (see 8). |

No shadcn gate, no registry gate (not React/Next; no `components.json`). Registry: none.

No new native package. Checked where one could fit: bottom sheet (the drawer is being removed), icons (copying Lucide is a standing owner choice,
`app/deps.md`), tabs, tooltip, chip scroll (all small, already built). `react-native-svg` is already there. Nothing clearly fits, so none is proposed.

## 1. Spacing scale

`SPACE` is the one scale. Multiples of 4 only: **4, 8, 12, 16, 24, 32, 48** (s1..s4 exist; add `s5` 24, `s6` 32, `s7` 48).

| Use | Value |
|---|---|
| Inside a badge, vertical / horizontal | 2 / 6 (the one exception to multiples of 4; badge only) |
| Gap between two inline controls or badges | 8 column, 4 row |
| Row padding vertical (pressable row) | 12 (row min height 44) |
| Row padding vertical (read-only list row) | 8 (row min height 36, centred) |
| Card padding | 12 |
| Section gap (divider to divider) | 16 above and below the divider |
| Page side margin (`GUTTER`) | 16 (default; OPEN D1) |
| Map overlay edge (rail, key chip, attribution, search) | `MAP_EDGE = GUTTER` (today 14 / 10 / 8 typed in five places) |
| Press target | 44 x 44 minimum, by `hitProps` where the drawn box is smaller; icon-only buttons are drawn 44 |

No other literal in `padding*`, `margin*`, `gap`, `top/left/right/bottom` on a chrome element once batch 0's gate is in (counts ratchet down, see 7).

## 2. Colour contract (tokens only; the hex gate stays)

| Share | Token | Use |
|---|---|---|
| Dominant (~60%) | `card` (reading surface), `page` behind it | pages, sheets, tiles, key card |
| Secondary (~30%) | `wash`, `tint`, the map itself | grouped blocks, pressed and selected-quiet ground |
| Accent (~10%) | `accent`, `onAccent` | RESERVED FOR: primary `Button`, a chosen segment / chip (border + tint or fill), links ("Try again", rule-book link), the web focus ring. Never on a legend, stat tile, badge, divider or a chevron. |
| Destructive | `closed` via `Button kind="danger"` | Only Delete actions; never chrome. |
| Status colours | `closed`, `restricted`, `open`, band / temp / salmon / run tokens | Only where they MEAN a water's state or a value (map, key swatch, tile ground). Never decoration. |
| Muted frame | `line` (hairline), `sub` (text, quiet badge border) | everything not tappable (Tier 2, 6.4) |
| Bright frame | `ink` border (+ `accent` when on) | only things you can tap |

One NEW token, only if the owner takes the recommended T1364 option: `color.ui.maybe-private` (tokens.json + 3 themes, `pnpm style:build`; ΔE-clear of the dock mark fill in `theme.test.ts`, 3:1 on each basemap).

## 3. Type usage per role (sizes and faces exist; this binds role to entry)

Faces: display (names, headings), text (sentences), figure (mono: columns, ids). Weights in use: regular 400 (reading), semibold 600 (emphasis, `bodyStrong`), bold 700 (caps labels, badges, buttons, display). Stop adding 500 and 800 outside the regs page. Line height: body 1.4, headings 1.2.

| Role | `TYPE` key | Size / line | Notes |
|---|---|---|---|
| Water name | `title` | 30 / 34 | one per screen |
| Screen header | `screen` | 23 / 27 | capped (`CAPPED_SCALE`) |
| Section heading | `sectionHead` | 17 / 20.4 | replaces `section` (11 caps) in Info and Conditions |
| Body | `regsBody` | 15 / 21.3 | `body` (14.5) is legacy: no new use; the gate ratchets it |
| Emphasis | `bodyStrong` / `regsBodySemi` | 15 | |
| Help under a row, caption | `meta` | 12.48 / 17.7 | floor for sentences. `micro` 11, `caption` 11.5 legacy, no new use |
| Legend and key words | `LEGEND_TEXT` | 15 | ONE size on every key (today `MapKey` 14, `TYPE.legend` 14, `ChangeKey` 12, owner T283 says 15) |
| Figure in a column | `figure` | 13 mono | |
| Tile answer | `figureBig` | 19 mono | |
| Badge | `pill` (reuse) | 12 / 14, caps, tracking 0.7, bold | NOT 10 px (see 10, flag 2) |
| Control label | any entry + `LABEL_PROPS` + `labelMinWidth` | | one line, whole, grows to `LABEL_SCALE` 1.3 |
| Button | `bodyStrong` 15 bold | | |

Numerals: every sans-face figure is tabular. Do it once, not per call: add `fontVariant: ["tabular-nums"]` to the sans `TYPE` entries (body, strong, meta, small, regs*). Mono `figure` is already tabular. A test reads the Archivo file for the `tnum` feature first (like `type.lineBox.test.ts`); if absent, sans figures use `figure` instead.

Legend and instruction sentences never carry `numberOfLines` (only control labels do, through `LABEL_PROPS`).

## 4. Component inventory

New (ui-native, presentation only; open state in hooks, words and counts in core, rule 25):

| Component | File | Replaces |
|---|---|---|
| `Badge` | `Badge.tsx` | MODELLED (InfoTiles), SPAWNING (FishSeen), DFO / B.C. tags, the 15 `borderRadius: palette.r.chip` + `TYPE.pill` sites |
| `Divider` | `Divider.tsx` | typed `borderTopWidth: 1` rows |
| `Chevron` (+ `NavRow`, `Disclosure`) | `Chevron.tsx`, `Disclosure.tsx` | the 14 hand-sized `<Icon name="next|expand">` |
| `LegendRow` / `Swatch` / `MarkSwatch` | `Legend.tsx` (extract from `Chrome.tsx` `LegendRows`) | per-screen key rows, cut-off words |
| `ToggleChip` | `Chip.tsx` look `toggle` (from `chart`) | forecast model boxes, chart switches |
| `MapMark` shapes | `@app/map` generated sprites (square, diamond, ring) | round dots |
| `Scrubber` mark | `info/` | Runs ring scrubber |

Kept and made the only pattern: `MapKeyChip` + `MapKeyCard`, `MapRail`, `FootLine`, `CornerStrip`, `Chip`, `Button`.

## 5. Interaction states (all components)

Default, pressed (`tint` ground), selected / on (accent frame + tint, plus a check or the filled swatch so it is not colour alone), disabled (opacity 0.45 and `aria-disabled`; never a dashed frame), focus (web: 2 px `accent` outline, offset 2), large text (1.15 and 1.3: grow, then wrap rows; never cut).
Motion: a fold or the key card opens with no animation or at most 150 ms and none under reduce-motion.

## 6. Component contracts

### 6.1 Icon and stroke (item: Tier 3)

Today `strokeWidth` is in 24-grid units, so the DRAWN stroke is 1.75 x size / 24: 0.9 px at 12, 1.0 at 14, 1.75 at 24. There is no "one stroke" now.
Contract: `Icon` computes `strokeWidth = DRAWN_STROKE x 24 / size`. Sizes limited to **16, 20, 24** (today 12, 14, 16, 18, 20, 22, 24). 16 inline with text and in badges, 20 in rails and rows, 24 in the tab bar and large rows. `DRAWN_STROKE`: OPEN D2 (default 2).
Map symbol icons (obstacles) are separate; keep.

### 6.2 Chevron semantics (Tier 3)

| Meaning | Glyph | Where |
|---|---|---|
| Goes to another screen | right chevron, `sub`, 20 | Kokanee, Whitefish, list rows |
| Opens in place (closed) | down chevron, rotates to up when open | Trout and char, About this forecast, Today, regs source fold |
| Opens ABOVE its anchor (floating key chip) | up chevron closed, down open | `MapKeyChip` only |
| External or jumps to the map | arrow-up-right (new `external` icon from Lucide, not the text glyph) | "Open on the map", Credits, rule book |
| Back | left chevron | back rows |

Chevron glyphs mean nothing else. That removes the flow arrows' use of the same glyph (`moveUp` = chevron-up; see 6.7 and flag 5). Text `>` / `v` / `›` / `▼` / `▲` typed into strings are refused by the gate (`WaterMapView` "Flows into X ›" and the part stepper).
`NavRow`: row min 44, label `ink`, chevron right-aligned, whole row presses, `accessibilityRole="button"`, label says where it goes. `Disclosure`: row min 44, title `sectionHead` or `bodyStrong`, `aria-expanded`, top `Divider`.

### 6.3 Badge (Tier 1)

One geometry for every badge: one line, never wraps, never shrinks, square, 1 px border, padding 2 / 6, `TYPE.pill` (12 caps, tracked), `flexShrink: 0`, `alignSelf: flex-start`, min width = `labelMinWidth(text, TYPE.pill, scale, 12)`, `LABEL_PROPS`.
Two looks only: quiet (text and border `sub`; MODELLED, DFO, B.C.) and strong (text and border `ink`; SPAWNING, a fact the angler acts on). No fill, ever (fill is for tappable things). A badge is not pressable.
Parent: `flexDirection: row`, `flexWrap: wrap`, `columnGap 8`, `rowGap 4`, so a badge that does not fit drops to the next line whole. Today SPAWNING has no vertical padding (clipped top and bottom) and MODELLED sits in a tile that is `31%` wide: both are the cause of items 17 and 18.
Copy: one word, 8 letters or fewer, plain: the badge words live in `core` (`INFO_CARD_WORDS.modelled` "Modelled" is 8 at 12 px caps tracked = about 88 px: it wraps in a 3-up tile at 1.15). Recommended word "Estimate" (plainer than "Model" for English-second-language readers, and it says what it means); the owner's "MODEL" is the alternative. The screen-reader label (`tileLabel`) is whole-string tested (rule 33): update both together.

### 6.4 Tier 2, borders and fills

Tappable: `ink` 1 px frame, accent frame + tint when on, accent fill only for the primary `Button` and a chosen segment. Not tappable (legend card, key card, stat tile, badge, "Lowest part" end state): `line` 1 px, or `line2` at most; no accent, no `ink`.
Dashed borders: NOT for chrome and not for disabled (the "Lowest part" stepper in `WaterMapView` goes to solid `line` with opacity 0.45). Dashes that encode DATA stay and are listed in the gate's allow set: forecast pale and no-forecast tiles (`ForecastRow`), the upstream route line (`DonorMap`), the gear edge in `RulesFoot`, the chart shore (`DepthBandKey`).
Stat tiles (`InfoTiles`) move from `line2` to `line`.

### 6.5 Toggle chip (item 8)

`Chip` look `toggle` (the `chart` look, kept 44 hit): off = `card` ground, `line2` frame, `ink` words; on = `tint` ground, `accent` frame, `ink` words bold, plus a check icon at 16 and (forecast models) the model's colour swatch with its dash (`FORECAST_DASH`), so it reads on or off without colour. Chart zoom controls: 44 x 44 drawn on touch, same toggle family. A segmented choice (Flow | Level | Temp | Change) stays `CornerStrip`.

### 6.6 Divider and grid

`Divider`: 1 px `line` (a real 1, not hairlineWidth). `full` bleeds through the gutter (`marginHorizontal: -GUTTER` inside `WaterInset`); `inset` keeps the gutter (list rows). Between sections: Divider with `s4` above and below. No section has a card frame and a divider both.

### 6.7 The one map key (items 1, 2, 3, 9, 12, T1366)

- Every map tab (Rules, Conditions, Info: Runs and Depth) draws exactly one `MapKeyChip` in the `FootLine` slot and one `MapKeyCard`. Chip word "Key" (core `MAP_KEY.chip.word`), 44 high, samples = the lead colours.
- Gone: the bottom legend strip for Conditions and Depth (`ConditionsBar`'s `LegendStrip`), the floating `RunsKey` and `ChangeKey` cards. Their rows become row groups in the one card, shown for the active quantity or colouring. While Change is on, the chip shows its swatches (same as "Showing" does).
- The forecast row's day tiles are a CONTROL, not a key (they pick the day). They stay in the foot; only their key line (swatches, arrows) moves into the card. Say so in the plan: item 9 does not remove the drawer, it removes the key from it.
- Card: `card` ground, `line` frame, padding 12, `maxWidth = width - RAIL_CLEAR - MAP_EDGE`, rows `LegendRow`.
- `LegendRow`: `[swatch cell 24 fixed][words flex 1, wrap]`. Words `LEGEND_TEXT`, no `numberOfLines`, no equal-width columns. Rows wrap as a flex-wrap list, each item `flexShrink: 0` with `labelMinWidth`; at 1.15 and above one item per line. Fixes "Very low" cut to "Very" (item 1). An instruction sentence ("Tap a ring ...") is its own `Text`, no inline `View`: the symbol is the leading swatch cell of its own row (item 2: the gap and the cut "Pinch to zoom, tap or drag the bar to").
- Swatch shapes copy the map's marks: line = 24 x 4, area = 16 x 16 square, mark = the same square, diamond or ring sprite the map uses (`MarkSwatch`). Every colour bar has a whole key under it: each band swatch with its word.
- Open by default on desktop and on the wide split, transient on phone (`useMapKey`, unchanged).
- Attribution (item 6): plain `sub` text "(c) Credits", underlined, no frame or ground, a `card`-colour text halo for legibility over the map, 44 hit by `hitProps`, still opens the credits. Never `ink` frame.

Gradient vs key (item 3): OPEN 9.1.

### 6.8 Map controls (item 10)

`MapRail` renders on EVERY map tab with the same two buttons (locate above layers), same place (`top` under the search, right `MAP_EDGE`), same 44 size. Info (Runs, Depth) passes `onLayers` and the sheet opens with that tab's entries; where it has none beyond the basemap, it holds the basemap choice (so the button never opens an empty sheet). Zoom +/- stays web wide only (owner T1212).

### 6.9 Map marks (item 4, T1364 part 2)

Round dots become squares; shape carries the meaning, one table, drawn from one sprite source (generated like `pill.ts` and `here-mark.ts`; MapLibre `circle` layers cannot be square, so `info-marks.ts` and `gaugeDots.ts` move to symbol layers with generated images):

| Mark | Shape | Size | Fill |
|---|---|---|---|
| Gauge | square, 2 px paper edge | 14 | the band or temp colour |
| Gauge reports level only | same square, hollow centre | 14 | ring in the colour (key: "Hollow = water level only") |
| Info number stop | square, number inside | 22 (cluster 28) | `ink` |
| Launch / dock / marina / campground (T1399, owner 2026-12-04) | solid Font Awesome icon (sailboat / anchor / tent), no box, 2.5 px paper edge; a cluster is its kinds' icons side by side | 26 high | dock ink |
| May be private (T1399) | the same icon in `color.ui.maybe-private` (brown) plus a brown disc with a white "?" at its top right | 26 high | brown |
| You are here | pin (kept) | 22 x 30 | `accent` |

Hit areas stay 44 (`gauge-hit.ts`). Key swatches use the same sprites (`MarkSwatch`), so key and map cannot disagree. The "squares" change gauge-dot semantics ("every gauge is a round dot", here-mark.ts comment): update that comment and `cvd.test.ts` shape assumptions with it.

### 6.10 Tabs and names (items 16, 19, D)

Two stacked bars on the water detail: the top bar (view strip: Rules | Conditions | Facts or Info | Map) keeps the one accent underline (2 px). The lower bar (parts or Runs / Depth) is `toggle` chips on `wash`, no underline. Tab names live only in `WATER_VIEW_LABEL` / `WATER_VIEW_SHORT`; route ids (`view=info`) and testIDs do not change. The mid-page "Open on the info map" row is removed (item 19: the Map view and the split already show it); the one external-jump row stays as an `external` NavRow only where no map is on screen.

### 6.11 Chip rows and scrubber (items 13, 14)

Chip row: horizontal scroll, `contentContainerStyle` padding-right `GUTTER`, each chip `flexShrink: 0` and `minWidth = labelMinWidth`, snap to chip starts (offsets from measured layout; web uses its own `.web.tsx` scroll-snap, rule 34a). Scrubber: 2 px `ink` vertical line over the ring, a date label in a `card` box (`metaBold`) above it while pressed or focused, 44 hit; the date text comes from core.

### 6.12 Depth units (item 15)

No unit setting exists today. Proposed (not an owner-listed choice): one More-tab setting "Depth units: Metres | Feet" (core owns the conversion and the strings), the key shows ONE unit; default metres. A tap-on-the-unit toggle is a second path to the same state, so not both.

## 7. The gate (batch 0): `app/tools/check-ui.mjs`, `pnpm ui`

Same shape as `check-colours.mjs`: walk `packages/ui-native/src` and `packages/map/src` non-test source, strip comments (`stripComments` is exported from check-colours), report `file:line  text`, exit 1, one-line fix hint. Added to `check:fast`. Because the code is not clean today, every rule is a RATCHET: `tools/ui-contract.allow.json` holds a per-file count that may only go down (updated by `node tools/check-ui.mjs --update`, which refuses to raise a count); each entry that stays carries its reason (as `app/knip.jsonc` does). Plus `tools/check-ui.test.ts` with a positive and a negative case per rule (as `check-colours.test.ts`).

| Rule | Refuses |
|---|---|
| U1 icon size | `<Icon size={n}>` with n not 16, 20, 24 |
| U2 stroke | `strokeWidth` outside `icons.tsx` and charts |
| U3 spacing | a numeric `padding*`, `margin*`, `gap`, `rowGap`, `columnGap` not in the scale (0, 1, 2 in Badge, 4, 8, 12, 16, 24, 32, 48) |
| U4 type | a literal `fontSize:` outside `type.ts` / `typeAt`; any use of `TYPE.pill` / `TYPE.chip` outside `Badge.tsx` |
| U5 legend | `numberOfLines` in `*Key*`, `*Legend*`, `Chrome.tsx` legend code, except spread `LABEL_PROPS`; a legend text size other than `LEGEND_TEXT` |
| U6 borders | `borderStyle: "dashed"` outside the data allow-list (6.4) |
| U7 glyphs | `>`, `<`, `›`, `‹`, `▼`, `▲`, `v`-as-chevron inside a string rendered as a control; `round(` on a rectangle (swatch) |
| U8 key | a second key surface: `LegendStrip` with swatches outside `MapKey`, a floating key card outside `MapKeyCard` |
| U9 hit | a `Pressable` with no `hitProps` / `minHeight 44` (exists in a11y audit; the gate reports it earlier) |
| U10 margins | `MAP_EDGE` / `GUTTER` only for a screen's outer margin (no typed 8, 10, 14 for an edge) |

Tests that join the gate: `system-text-labels.test.ts` gains the badge, the key card and the new rows at scale 1, 1.15, 1.3 on 320, 360, 390 wide (none cut, none wrapped except sentences); a Badge shell test; an Icon test that the drawn stroke is constant at 16, 20, 24; the `tnum` font check. Test-anchor guards (`check-test-anchors`) and every testID stay.

## 8. Migration order

Each batch is one PR with before / after pictures on phone (320, 360, 390) and web (900, 1280), light, dark, cvd, text scale 1, 1.15, 1.3. Owner picks (section 9) are asked as whole options with the pictures, one question per decision, before the batch that needs them; defaults let batch 0 and 1 run without them.

| Batch | Contents | Items |
|---|---|---|
| 0 Primitives and gate | `check-ui.mjs` + allow ratchet; `SPACE` s5..s7, `MAP_EDGE`; `Icon` drawn-stroke fix and sizes; `Badge`, `Divider`, `Chevron` / `NavRow` / `Disclosure`, `LegendRow` / `Swatch`; `Chip` toggle look; `tnum` in `TYPE`; `LEGEND_TEXT` as the one legend size; `external` icon. No screen changes except where a primitive replaces its copy 1:1. | none (foundation) |
| 1 Legends and keys | One key on every tab; legend rows whole at large text; Conditions key per OPEN 9.1; Change and Runs keys fold into the card; depth key units; attribution as plain text | 1, 2, 3, 6, 9, 15 |
| 2 Controls, marks, chevrons | `MapRail` on every tab; info / Key placement per OPEN 9.3; flow-move cue per OPEN 9.4; toggle chips and 44 chart controls; scrubber line; square marks and the "may be private" mark per OPEN 9.2 | 4, 5, 7, 8, 10, 14, T1364 p2 |
| 3 Badges and tiers | Badges on `Badge`; Tier 2 borders; icon stroke per OPEN D2; chevron semantics; dividers; chip rows fit | 13, 17, 18, D tiers 1-3 |
| 4 Names and layout | Tab name per OPEN 9.5; remove the mid-page row; wide-window key/sidebar on `WaterSplit` (one width constant with T1366); margin sweep to the OPEN D1 value; two-bar tabs; tabular figures check | 12, 16, 19, D grid, T1366 |
| Own ticket | Duplicate base-map labels (a bug, not a design item) | 11 |

Order reason: 2 depends on 0's chevron and toggle; marks come in 2 because 1's swatches use the `MarkSwatch` from 0 and are updated by sprite, not by redraw; 4 sweeps margins last so earlier diffs stay readable.

## 9. OPEN decisions (owner; default in bold, recommendation noted)

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 9.1 (item 3) | Conditions map vs its 5-colour key | A. Map paints 5 flat colours. B. **Key shows the ramp as a bar with the 5 band ranges marked and words under it (0-10, 10-25, 25-75, 75-90, 90-100).** C. Both: map flat at low zoom, ramp at high | **B.** A breaks "tile and map agree" (T1189: tiles wear the ramp at their own percentile), loses percentile detail, and re-opens the cvd ramp tests. `flowRampStops` and `LegendRamp` already exist. |
| 9.2 (T1364 p2) | "May be private" launch | A. Hollow square (collides with "hollow = level only"). B. **Diamond, same size, new colour token, 2 px paper edge.** C. Square split half dock fill, half paper | **B.** Shape differs in silhouette, reads in greyscale and on satellite, key swatch is the same sprite. Pictures: light, dark, satellite, cvd. |
| 9.3 (item 7) | Info button and the change control | A. An "i" button per Conditions item opening that item's key. B. **No second control: the one Key chip is the info button and its card follows the picked quantity; Change joins the picker as the 4th segment (Flow, Level, Temp, Change).** C. "i" inside the card only | **B.** One key pattern (item 9) rules out a second info surface; four segments need `labelMinWidth` checks at 320 wide and 1.3. |
| 9.4 (item 5) | Flow-move cue (with T1371) | A. Keep arrows, switch to arrow-up / arrow-down glyphs (one little, two a lot). B. Trend line (trending-up / down) plus the word. C. **Signed marks: "++", "+", "=", "-", "--" in the figure face, words in the key.** | **C.** Plain for English-second-language readers and poor eyes, no colour needed, tabular, and it frees the chevron glyph. A is the fallback if the tile is too narrow for "++" at 1.3. |
| 9.5 (item 16) | Name of "Info" | A. "Fish". B. **"Facts".** C. "Runs & Depth" (owner's) | **B.** The view holds tiles, launches, camping, depth, runs and fish seen: "Fish" is too narrow, "Data" is vague, "Runs & Depth" is 12 caps and will not fit four tabs at 1.3. 5 letters, same as "Rules". Keeping "Info" is a fourth option if the owner prefers it: it is the most widely understood loan word. |
| D1 | Margin | A. 12. B. **16.** C. 16 page and 12 map overlays | **B.** `GUTTER` and `WATER_FRAME.gutter` are already 16 and every regs screen sits on it, so 12 moves every screen and every golden; the 4 px lost at 320 wide is checked in `system-text-labels`. |
| D2 | Icon stroke (drawn) | A. 1.5. B. **2.** C. 1.75 kept, but drawn the same at every size | **B.** Better for poor eyesight, pairs with 1 px frames, Lucide's own weight. A matches the 9.5 px tab labels; C is the zero-change option. The real fix in all three is the drawn-stroke constant (6.1). |

## 10. T1372 flags: wrong, risky or missing

1. Item 4 (square pins) is bigger than it reads: MapLibre circle layers cannot be square; `info-marks.ts` and `gaugeDots.ts` build circle layers in code, so this is sprite work, plus hit-radius (`gauge-hit.ts`) and the shape-means-something comments (here-mark.ts: "every gauge is a round dot"). It is the same decision as T1364 part 2: do them together (9.2).
2. D's badge "10 px tracked caps" breaks two standing rules: `TYPE.pill` is documented "never smaller than 12 - it is the answer", and the owner's poor-eyesight and large-text rule (`LABEL_SCALE`). Use 12.
3. D's "list rows min 36 px" conflicts with 44 px targets. 36 is only for rows that do nothing when pressed; any pressable row is 44.
4. D's "one icon stroke" is not achievable as stated: stroke scales with icon size today (6.1). It needs the drawn-stroke fix and the size set.
5. Tier 3 "chevron only to another screen / v only opens in place" collides with the flow-move arrows (`moveUp` = chevron-up) and with the key chip's up chevron. Item 5 must be decided with Tier 3, not after.
6. Item 12 says a ~360 px left sidebar; T1366's `SPLIT_TEXT_WIDTH` is 420 and "no new layout code duplicates `WaterSplit`". One constant, one component.
7. Item 9 "no bottom drawer" would also remove the forecast day tiles, which are a control. Only the key leaves the drawer.
8. Tier 2 "no dashed border" is right for chrome and disabled states and wrong for data: dashes encode pale / no-forecast tiles, upstream routes and gear edges (6.4).
9. Item 15 needs a depth-units setting that does not exist; it is logic in core, not a UI tweak.
10. Item 11 (duplicate labels) is a bug: its own ticket.
11. Missing: a contrast and cvd check for the new marks and the new token; keyboard focus on web; screen-reader names for the Key, Disclosure and NavRow; reduce-motion for folds; the large-text matrix as an acceptance test (not only pictures); "Modelled" copy change touches `tileLabel` and its whole-string tests; a testID freeze note; a step that updates `docs` and `tickets` per batch (check-tickets).
12. Acceptance "each item done, dropped or moved with a line saying which": the table in section 11 is that list.

## 11. Item map (each T1372 item to its contract)

| Item | Contract | Batch |
|---|---|---|
| 1 legend cut | 6.7 `LegendRow` | 1 |
| 2 broken lines | 6.7 sentence as own Text, no `numberOfLines` | 1 |
| 3 gradient vs key | 9.1 | 1 |
| 4 square pins | 6.9 | 2 |
| 5 flow arrows | 9.4, 6.2 | 2 |
| 6 attribution | 6.7 | 1 |
| 7 info button / change control | 9.3 | 2 |
| 8 model boxes, chart zoom | 6.5 | 2 |
| 9 one key | 6.7 | 1 |
| 10 layer switcher | 6.8 | 2 |
| 11 duplicate labels | own ticket | - |
| 12 wide sidebar | 6.7 open-by-default + `WaterSplit` (flag 6) | 4 |
| 13 Runs chip cut | 6.11 | 3 |
| 14 scrubber | 6.11 | 2 |
| 15 depth units | 6.12 | 1 |
| 16 name | 9.5, 6.10 | 4 |
| 17 MODELLED wraps | 6.3 | 3 |
| 18 SPAWNING clipped | 6.3 | 3 |
| 19 mid-page row | 6.10 | 4 |
| D Tier 1 / 2 / 3, grid | 6.3, 6.4, 6.1-6.2, 6.6 and section 1 | 3, 4 |
| T1364 p2 | 9.2, 6.9 | 2 |
| T1366 | `WaterSplit` reuse; width and key rules in 6.7 | 4 |

## 12. Copy (core, whole-string tested)

| Element | Words |
|---|---|
| Key chip | "Key" (label "Map key", hints unchanged) |
| Tab | per 9.5 |
| Badges | "Estimate" (or "Model"), "Spawning", "DFO", "B.C." |
| Change cue key | "+ a little, ++ a lot, = same, - down, -- down a lot" in plain words, written in core |
| Empty key | none: with nothing to key, the chip is not drawn |
| Error | no new error states; the existing `ErrorState` stays |
| Destructive | none in this pass |
| Units | "Depth units", "Metres", "Feet" |
