# T1401 — UI sweep: one look across the app, and the open UI tickets cleared in one PR

Status: IN PROGRESS — on `feat/ui-sweep`, all lanes merged and proven (web and emulator); left (Claude): before_pr, a second review, ticket closures, the PR

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1401 | UI sweep: one look across the app, and the open UI tickets cleared in one PR | IN PROGRESS — on `feat/ui-sweep` | — | before_pr, second review, closures, the PR |

Number: was T1399 until 2026-12-04; main took T1399 first (water along an area line), so commit subjects
before the renumber say T1399. Release: NEXT update (a new release off `main`, the normal path).

Source: owner 2026-12-04 (chat): "UI sweep: one PR that makes the app look like one app and clears the open UI
tickets." Then: "these will probablly be a new release so we can work off main etc etc normal release pathway", and
"ideally use the webapp to do all the changes and only the emulater at the end".

Depends: T1398 (the ui-change skill; its commits ride this branch until its own PR lands). Size: L. Owner: picks.

## The tickets
IN = built in this PR. WAIT = stays open, with the reason. Shared parts are UI-SPEC section 6 (`T1395-files/UI-SPEC.md`).

| ticket | what changes for the angler | shared part or token | owner pick |
|---|---|---|---|
| T1395 | nothing visible: shared parts, tokens, `pnpm ui` gate | all of section 4, `SPACE` s5-s7, `MAP_EDGE` | Q1 margin, Q2 icon line |
| T1372 1, 2 | key words whole at every text size; the "Tap a ring" line unbroken | `LegendRow`, `LEGEND_TEXT` | no |
| T1372 3 | Conditions map and its key agree | `LegendRamp` in the key card | Q3 |
| T1372 4 + T1364 p2 | square map marks; "may be private" launches stand out | `MarkSwatch`, sprites, `color.ui.maybe-private` | Q4 |
| T1372 5 + T1371 | flow change said plainly, not with chevrons | words in core, `Chevron` freed | Q6 |
| T1372 6 | the credits mark is plain text, not a button | `MAP_EDGE` | no |
| T1372 7 | one Key chip; Change joins the Flow/Level/Temp picker | `MapKeyCard`, `CornerStrip` | Q5 |
| T1372 8 | model boxes read as on/off; chart controls 44 px | `Chip` look `toggle` | no |
| T1372 9 | one key pattern on every map tab | `MapKeyChip` + `MapKeyCard` | no (owner's pick) |
| T1372 10 | same rail buttons, same place, on every map tab | `MapRail` | no |
| T1372 12 | wide web: the key as a side panel on `WaterSplit` | `WaterSplit`, `SPLIT_TEXT_WIDTH` | no |
| T1372 13, 14 | Runs chips whole; scrubber line with a date | chip row, `Scrubber` | no |
| T1372 16 | the "Info" tab name | `WATER_VIEW_LABEL` | Q7 |
| T1372 17, 18 | MODELLED and SPAWNING badges never wrap or clip | `Badge` | no (word in Q7's batch) |
| T1372 19 | the mid-page "Open on the info map" row goes | `NavRow` external | no |
| T1372 D | badges, borders, chevrons, dividers, figures one way | `Badge`, `Divider`, `Chevron`, `tnum` | Q1, Q2 |
| T1396 | each base-map name drawn once | `layers.source.json` | no |
| T1394 | one tidal-water label in view, not many | `layers.source.json` | Q11 (before/after) |
| T1397 | depth in metres or feet, not both | core units, `LegendRow` | Q8 |
| T1368 | "How clear?" says what the figure means | core `*_WORDS` | Q9 |
| T1362 | the Info map grows and shrinks | `WaterSplit` phone path | Q10 |
| T1302 | Layers sheet holds only shared rows; Stocked moves to Info | `LayersSheet` | Q12 (row list) |
| T1304 | a way back from Change; day buttons that work | `CornerStrip`, `ForecastRow` | Q13 (with Q5) |
| T1348 | each map view keeps its own colours | tokens | Q14 |
| T1366 | (built, #534) wide Info split: look check at 900/1280 | `WaterSplit` | no |
| T1061 | no blank band on a Map opened from "Flows into" | `WaterMapView` | no |
| T1369 | no flash of Info when going back to Conditions | `useShellNav` | no |
| T1121 | web gauge list: "has data now" and "1 river gauge" | core words | no |

WAIT: T1075 (Gear words come from Python; regenerates fixtures), T1105 and T1126 (need a data release), T504 (a
prototype first, size L), T1140 landing A (size L, own PR), T1109 and T1110 (new first-run prompts, not a look
change), T1111 and T1123 (More-tab behaviour), T1292 (no list yet), T1306 (owner row list; More tab), T1312 (a
distance rule, Conditions colours), T1345 (calendar mark, not reproduced).

## Overlaps (one component, two tickets)
- The key card: T1372 1-3, 9, T1397, T1371, T1312, T1348. The card is built once (batch 1); T1312 waits.
- Conditions foot: T1372 5, 7, T1371, T1304. Q5, Q6 and Q13 are one screen: asked together, built together.
- The Info view: T1372 4, 16-19, T1364 p2, T1366, T1362, T1368, T1302. T1366's split stays the one layout; T1362's
  resize is the phone half of it.
- The base map style: T1396 and T1394, one style change and one picture set.
- Rail and Layers: T1372 10 and T1302; the rail first, then the sheet's rows.

## Owner
- [x] 2026-12-04 — Q1-Q14: asked as whole options with pictures, in batches (answers below).
- [x] 2026-12-04 — batch 1: Q3 "A: 5 flat colours (Recommended)"; Q5 "A: 4th segment + Key chip (Recommended)"; Q6 "A:
  arrows (Recommended)"; Q7 "facts or data? which is better" (Claude: Facts, plainer than Data, which reads as
  files or mobile data; asked again in batch 2).
- [x] 2026-12-04 — batch 2: Q7 "A: Facts (Recommended)"; Q2 "A: 2 px (Recommended)"; Q1 "A: 16 px, as today
  (Recommended)"; badge "2 tiles a rwo but make the tiles look better and have less white space and have better words
  think esl" (tile redesign proposals next, with T1368).
- [x] 2026-12-04 — batch 3: tiles "A: plain names, tight boxes (Recommended)" (and T1368's words); T1397 "A: a More
  setting (Recommended)"; T1302 "A: only what every tab shares (Recommended)"; T1362 no pick: "maybe the name of the lake could be over the map so we get more room there too? then the map expand could be a icon
  instead? also what are the thoughts on different shaped maps depending on the item in frame? also website we want 2
  column. also like the map tab we want to make the other items aroudn it go away or be much harder to see etc".
- [x] 2026-12-04 — batch 4: T1362 "A: all four ideas (Recommended)" (name on the map, expand icon opening the Map tab,
  height fits the lake 160-320 px, land and other waters faded; web frames and fades too). Marks: no pick, "they are
  hard to see with then square etc around them" (asked mid-batch: "icons instead of circles?", "icons like boat symbol
  for boat launch"; next: bare icons, no frame). Search words: "keep jokes make them better and change when going from
  any ewnu back to map" (a new line on every return to the map; better lines proposed next).
- [x] 2026-12-04 — batch 4b: marks (bare icons, picture) "i hate the icons but 26px is good" (26 px kept; other icon
  drawings next); search lines "A: 8 clearer lines (Recommended)" (a new line on every return to the map).
- [x] 2026-12-04 — batch 4c: marks (round 3, picture) "A: solid, dark (Recommended)": Font Awesome solid sailboat
  (launch), tent (camping), anchor (dock), 26 px, no box, a white edge; may be private: brown with a small "?".
- [x] 2026-12-04 — T1348 (colour sheet, today vs A): "A: one family per view (Recommended)": red and orange mean rules
  only; Conditions Flow/Level brown (dry) → teal → blue (wet), Change the same browns and blues; Runs purples; Facts
  depth navy; the "Map: today's rules" line goes, a "Rules for <day>" line stays when a later day is picked. "Release"
  needs no pick: `salmon.release` is defined as `status.restricted`, one colour.
- [x] 2026-12-04 — scale bar (a gauge word sat on the ruler; his 2026-10-22 pick was a plain ruler): "A: small white
  card (Recommended)": the ruler gets a small white card with a thin edge, web and phone.
- [x] 2026-12-04 — (11:35) review follow-ups (picture for the chips): Runs chips "B: keep today" (the six fish colours,
  Coho gold and Sockeye orange, stay: fish names, not rules); sea-run tile "A: name the fish (Recommended)"
  ("Steelhead go up" when steelhead go farther or are the only fish modelled; built in fffb79383).
