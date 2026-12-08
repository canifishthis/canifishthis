# T1462 — Phone map foot: the credit line is awkward, the scale goes to the top with no background

Status: IN PROGRESS (b012/2) — left (Claude): build option C on both engines, proof

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1462 | Phone map foot: the credit line is awkward, the scale goes to the top with no background | IN PROGRESS (b012/2) | | build C on both engines, proof |

Source: owner 2026-12-07 20:20 MST (batch 2 chat), on an iPhone shot of the Mapbox map foot (credit box "© Mapbox ©
OpenStreetMap © Maxar · Province of BC", the mapbox logo, a white "3 km" scale box, then ☰ / Game fish / Salmon),
verbatim: "this is so busy... the text attribute is awkward. and the scale should instead be at the top with no
bckground maybe."

## Work
1. Make the map foot less busy: the credit line in a lighter form that still meets Mapbox's and the imagery
   providers' attribution terms (the Mapbox logo and the credits must stay reachable; read the terms before choosing).
2. Move the scale to the top, no background (a line and its label, readable over satellite and the plain map).
   Note: the map layout rule (T367/T1202) keeps the top for search and the day only; this would be the owner's
   change to that rule.
3. Pictures first (web first where the web has the same parts, then phone Mapbox), owner's pick, then build on both
   engines where it applies (the web uses MapLibre's own credit and scale controls).

Map screen (batch 3's folders), but the owner put it in batch 2 (below); batch 2's PR says which map-foot files it touches. Size: S. Owner: yes (the pick).

## Owner

- [x] 2026-12-07 — Where T1462 goes → "Batch 2 does it (Recommended)": pictures after batch 1 merges, web first, then phone (2026-12-07, batch 2 chat dialog).
- [x] 2026-12-07 — T1462 look (pictures `T1462-files/`, web first) → "C": mapbox logo at the left, bare credit words at the right of the same foot row; scale at the top under the Today chip, a bare line with a light halo and no box (changes the T367/T1202 top rule; the T1400 scale card goes) (2026-12-07, batch 2 chat dialog).

## Built (b012/2)

Option C on both engines. Foot row: Mapbox logo at the left (phone only), bare credit words (12 px, ink, paper halo, no box)
at the right edge on the logo's middle line, wrapping upward; Esri's badge (web satellite) after the logo. The web's words
are "© OpenStreetMap contributors · Province of BC" (`WEB_CREDIT_LINE_WORDS`, core; no Mapbox on the web); the phone's stay
core's `mapCreditLine` (Maxar added on satellite). Tap on the words still opens the credits card. Scale: top, under the day
chip, bare ruler with a halo, both engines.

- Files: `core/src/uiWords.ts` (+test), `map/src/chrome.ts` (`footRow` no longer takes a scale flag, `scaleAt`, geometry:
  `rowBottom`, `scaleTop`, `wordsMin`, `cornerButton`), `PrintedCredit.tsx`, `MapCredits.tsx` (`words`), `credits.ts`,
  `native/ScaleBar.tsx`, `native/PhoneMap.tsx`, `web/WebMap.tsx`, `web/useMapInstance.ts`, `web/controls.css`.
- T1400 guarded a gauge label ("1.4x today", a map symbol) running under the scale; the card hid it. Moving the scale up does
  not make that moot: a label can still sit under the bare ruler (halo only). The owner took that trade; the card is gone
  on both engines. The top spot is fixed (bar foot + 60) and assumes the Map tab's one-line day chip; on tabs with no chip the
  scale hangs a little lower than needed.
- A small map in a card (`creditsChip`) keeps the words clear of its own corner button (`small`, `cornerButton`).
- Left alone: the "©" button path and opening credit in `MapCredits` (no engine uses them now); remove in a follow-up.
- Tests: footrow-place, map-credits, MapCredits.render, ScaleBar.render, adapter-contract, uiWords updated or added.
- The words' paper halo is eight paper copies of the words under them (one `textShadow` was too faint on satellite in light theme).
- Shots: `T1462-files/built-web-{light,dark}-{1280,390}.jpg` (MapLibre, headless Chrome), `built-android-{light,dark}-{map,sat}.jpg`
  (n1_pixel_mapbox, reinstalled), `built-ios-{light,dark}-{map,sat}.jpg` (n1_iphone_mapbox, reinstalled; built from a stash commit
  of the tree, since the iOS build takes committed HEAD only). Phone shots come from the `credits-line` scenarios.
- Review fixes (b012/2): scale top is `scaleAt(insetTop, cornerHeight)` from `GEOMETRY.cornerTop/cornerGap/dayChip` (MapScreen and CornerStrip import them; `MapScreen` measures its corner with onLayout and tells the map `cornerHeight`: a wrapped corner pushes the scale down, an empty one (Conditions, Runs, search) puts it in the chip's place); `scaleTop` 60 is gone.
- Review fix: water Map view: `MapScreen cornerButton` -> `MapProps.cornerButton`: the words end `GEOMETRY.cornerButton` from the right, clear of the ⤢ (shot `fix-web-watermap.jpg`; render test).
- Review fixes: web credit words and badge stack by the MAP's measured width (`WebMap` host box), not the window's; render tests at 330 wide and "Powered by Esri" with the credit line on.
- Review fixes: dead code deleted: the (c) button, startup credit (`STARTUP_*`, `resetStartupCredit`, `startupMaxWidth`), `FootRow.credit/top`, `sdkButton`/`line` flags, `button`/`line` props; `MapCredits.words` is required. Knip clean. The "Left alone" note above no longer applies.
- Review-fix shots: `T1462-files/fix-web-pane-sat.jpg` (web 1280, Facts-tab small map on satellite), `fix-android-{map,conditions}.jpg` (n1_pixel_mapbox, reinstalled over), `fix-ios-{map,conditions}.jpg` (n1_iphone_mapbox, reinstalled over; built from a snapshot commit in a temporary worktree, removed). Scenarios `scale-top` / `scale-top-ios`.
- Not shot: 320 wide, text scale 1.15/1.3 (the Android scenario took 1.3 but it is not kept), cvd. Store-shot tooling
  (`lib/store-shots.mjs`, T1421) still looks for `map-credits-line` and may assume its old left position: not checked.
