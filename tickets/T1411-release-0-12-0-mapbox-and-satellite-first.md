# T1411 — Release 0.12.0: Mapbox on the phones with offline satellite corridors first, then the small app work

Status: OPEN — steps 1 (#597, #600) and 2 (corridors #634, #637) merged by 2026-12-05; steps 3-7 left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1411 | Release 0.12.0: Mapbox on the phones with offline satellite corridors first, then the small app work | OPEN | — | steps 1-2 merged (#597, #600, #634, #637; corridor look questions in `T1411-files/corridors-save.md`); steps 3-7 (crashes, map speed, small UI, tooling, T1191 naming); the cut is the owner's |

Source: owner 2026-12-04 (T1412 `## Owner`): "we want all the small app only stuff but also we want the offline
satellite stuff too ... then later we can do correctness since that eats tokens so it can be a later data release";
"the go nogo was decided we are doing mapbox on app"; then "we want the plan for what goes into 0.12 with the priority
(mapbox switch + satellite corridor stuff next) then etc etc this will ha[pen in the new repo". The 0.12.0 scope set
2026-12-03 (T1373): "all the small UI improvements plus" Mapbox. No cut and no staging until 0.12 is complete (owner
2026-12-04, T1333). The catalogue of every open ticket is `tickets/T1412-files/catalogue-1.md` … `-3.md`.

## Where the work happens
- The new clone `~/dev/personal/canifishthis` (the same GitHub repo); a worktree per lane off `origin/main`. Start at
  `docs/agents/restart/release-0.12.0.md`.
- 3-4 disjoint lanes at a time, one review round each, then the gate and one batch build. UI lanes run as the `ui`
  agent type and prove the change on both engines (AGENTS 34c): the web map stays MapLibre.
- In flight in the new clone, landing before the cut: T1333 (the source split, its last steps) and T1382 (the source
  files into publisher folders). Their chat's restart page is `docs/agents/restart/split-sources.md`.

## 1. Mapbox becomes the phone engine (first)
State: the build switch (T1154, #548) and the Mapbox engine (#567) are on main; MapLibre is still the default; the
head-to-head report is `docs/app-integration/T1155-files/head-to-head.md` (#570); build 51 (branch
`exp/T1155-play-internal`, never merged) is the owner's Mapbox phone build. The token `canifishthis` exists (T1155
"Token plan"): `~/.canifishthis/mapbox-token` and the Actions secret `MAPBOX_PUBLIC_TOKEN`.
- (Merged #597; T1433 later removed the switch) Release builds use Mapbox on Android and iPhone: map-engine.js
  `RELEASE_MAP_ENGINE`, exported by build-apk.sh and build-ios-testflight.sh; a production config must name its engine;
  the satellite is Mapbox Satellite with its own credit row (`imagery_mapbox`), the web stays Esri. Brought
  from `exp/T1155-play-internal`: the R8 floors for Mapbox builds (`r8-report.mjs` MAPBOX_FLOORS 60; measured 62.4-62.7).
- Satellite from Mapbox: today both engines draw Esri World_Imagery (`app/packages/map/style/layers.source.json`, `app/packages/core/src/imagery.ts`).
  The owner on build 51: "why does the satellite on mapbox build still say powered by esri?" Mapbox builds use
  `mapbox://mapbox.satellite`; the credits chip names Mapbox / Maxar. Finds from 2026-11-26 that go with it: the
  licences table holds Esri's words as its own literal (`app/packages/core/src/menu/licences.ts`); the ArcGIS
  key is passed whatever the imagery provider is (`app/apps/mobile/src/config.ts`).
- (Merged #600) The Mapbox wordmark moves to the owner's pick B: bottom left above
  the scale bar on every Mapbox map (`app/packages/map/src/chrome.ts` wordmarkAt), at the SDK's own size: it cannot be
  made smaller. Mapbox's attribution guide: "You may not style the Mapbox logo" (no minimum size is stated); the SDKs
  offer only on / off, the corner and its margins (@rnmapbox/maps `logoEnabled` / `logoPosition`; Android
  LogoSettings, iOS LogoViewOptions), no size. "Improve this map" now opens `https://apps.mapbox.com/feedback/` at the
  map's place, as the guide asks. Was: the wordmark bottom right (View.tsx LOGO_AT, bottom 64 / right 12); the owner:
  "the mapbox attribution is super invasive too", then "bottom left is good but can it be made smaller too?".
- T1394 far too many "tidal water" labels (say whether it is Mapbox only) · T1386 Mapbox usage warnings through the
  feeds worker, long before any charge · T1148 the privacy page says satellite tiles are not stored: they are ·
  T1376 the pan lag, measured on Mapbox first.
- T1154's owed bench before it closes: the device bench before and after (`perf`, `pan`, `glide`, `zoom-pinch`,
  `switch`, `regs-open`, `offline`, `satellite`, `back-flash`, iOS `regs-open`) and same-place pictures.
- Monthly users: the kept devices stay reinstall only; more users are OK (Owner, 12-07); the token is never printed.

## 2. Offline satellite corridors (next)
T1155's corridor downloads as Mapbox offline tile regions (size per km by max zoom, time, airplane mode, the
750-region limit) · T79 the imagery corridor and pools validation · T1378 satellite on every map (M; the owner's
pick first, one whole-options question). The design handoff is `docs/app-integration/T1108-files/`. Offline is the
rule (memory "app port direction"): a downloaded corridor works in airplane mode, and our tile server's tiles do not
evict the satellite cache.
- PROPOSAL FIRST (owner 2026-12-04): "make sure the satellite corridors comes as a proposal before fully
  implementing. like i gave the prototype but we need to figure out stuff like how it shows up. like when zoom hides
  corridors we probably want outline of where it would be when zoomed out/in etc if it isnt visible". Before any
  build: a proposal with pictures (how a corridor shows at each zoom, an outline where it is hidden or not yet
  loaded, download / progress / storage states), for his pick.
- The proposal (web app, owner 12-05 "first wave uses webapp"): `T1411-files/corridors-proposal.md`, sheets
  `corridors-proposal-map.png`, `corridors-proposal-save.png`. Merged #634, #637 (`T1411-files/corridors-save.md`).

## 3. Crashes and the flaky tests
T1374 PMTiles "wrong magic number" still climbing (read the platform split first) · T1375 two new crash kinds ·
T1060 an error boundary for every screen · T1092 "Database deleted by request" reported as a crash · T1093 location
settings error · T1123 the old iPhone notification toggle text · T1164 the low findings of the 0.10.0 audits · T1282
the crash-reports setting swallows an unreadable store · T1381 the update download behind the notification shade.
Flaky: T1300 (the 0.10.0 cut) · T1265 (the review-tool fork crash and memory).

## 4. Map speed (the rest)
T1266 the web map ignores a first tap on a slow line · T1264 the map comes back to the same spot · T1091 a fresh
Standard map fetches only what it needs, with T1104's refused-slice retry · T733 the Run timing tab switch · T1363
the canal highlight on Info. Tile size (T1324, owner pick D, 434 -> 212 MB): T1438-T1448, order in T1324.

## 5. Small UI (`ui` agent)
T1377 keyboard over search results · T1379 the tapped forecast day shows it is picked · T1380 glossary buttons and
Sources words · T1407 the "more than one water" sheet words · T1075 the Gear line on lakes · T1100 open-source notices
in Sources · T1111 More refreshes by pulling down · T1292 Help clean-up · T552 run timing and forecast checks · T797
printed rules the page never shows · T1403 text sizes from tokens, depth lines follow the units · T1303 the map tab
colour follows faster · T883 one readable "How this was decided".

## 6. Tooling, feeds worker, web and release (beside steps 3-5, two waves)
- Tooling small: T1112 fresh worktree setup in one step · T1136 size budgets under 5% headroom · T1141 Dependabot and
  code scanning · T1147 two rc review finds · T1174 vitest 3 to 4 · T1226 `--no-tiles` side build · T1230 pymupdf's
  own pins · T1253 the bbox atlas build check · T1339 catch T1337's late gate failure early · T1393 a failed build
  check throws the build away · T1074 AGENTS rule 28 vs the layer sources.
- Feeds worker: T1066 two hidden failures · T1130 counts only HTTP 204 · T1166 a synopsis feed · T1353 notices already
  dated · T558 its rest (outside heartbeat, app outbox, Reports tab, report locator).
- Web and release: T1114 its rest (guard test, notes size, old drafts) · T1161 its rest (stage times, AGENTS line,
  battery, disk preflight) · T1064 release pointer and web asset check · T1276 tiles name the calm-channel vintage ·
  T240 its one left step (production in the two feeds workflows, with T404).
- Tooling medium: T1103 item id kinds from one source · T1135 its rest · T1144 its rest · T1193 its rest (`parents[4]`
  roots, `build_tidal_boundary.py`) · T560 items 1, 4, 7, 8 · T667 slice 8 step 4.
- T1413's small leftovers, as a lane passes by.

## 7. The naming model, T1191 (after the app work; owner 2026-12-04: "Keep it in 0.12.0")
One name fact per part, written by Python, and one TypeScript composer for every screen, replacing the hand-kept lists
(`REVIEWED_INSIDE`, `AREA_SHORT`, `MOUTH_WORDS`); its audit: about 4,200 subtitles and 330 names change to the words he
ruled. The access tags are already built (T1357, T1358, 0.11.0). It needs a data build, so 0.12.0 carries a binding diff
for the owner. Depends: T1196 (in the phone-pass list) first; T1199. Size: L.

## The release
- The 0.12.0 phone pass closes T1073 (after its TestFlight detection piece), T1196, T1338, T1354, T1317; the owner's
  0.11.0 pass (T1373) and T1351 (large text, the map lock) are his, before it.
- The cut, staging and production are the owner's (CONFIRM_PROD is his).
- Not in 0.12.0: the regulation fixes, a later data release (T1140 HIGH, T1406, T1243, T1248, T1280, T795, then T1177
  and T1178 / T1179); T1046 (Play production access, from 12-07) and what it unblocks (T514, T1082, T1129).
Size: XL (about 70 tickets). Owner: the T1378 pick, the wordmark look, T1191's binding diff, the phone passes, the cut.

## Owner
- [x] 2026-12-04 — the Mapbox wordmark spot (A today bottom right, B bottom left above the scale, C beside the ©, D
  top right) → "bottom left is good but can it be made smaller too?": B, and as small as Mapbox's terms allow.
- [x] 2026-12-04 — step 2: the corridor proposal (how it shows, outlines when zoom hides it) before it is built.
  → 2026-12-05, from `T1411-files/corridors-proposal-*.png` (A Outline always, B Outline plain outside, C Outline only
  when hidden, D The prototype): "Need to remove on the web later so it doesn't have it but leave it for now while we
  dev it. .then B as well" — B; the web keeps the satellite corridor while it is built, and loses it later.
  Then (with the Parking answer): "Also back to the satellite corridor web app is maplibra not mapbox and esri still.
  Only one still esri." — the web app's corridor runs on MapLibre with the one Esri satellite source, not Mapbox.
  Then 2026-12-05, replacing "leave it for now while we dev it": "Make sure web only gets the features it is supposed
  to get too. Like remove corridors from web and spot stuff etc. but testing in maplibre for those first is good before
  using mapbox engine" — the web ships no corridor (no layer, key row, save button or Offline maps row).
  Then 2026-12-05: "In practice the corridors on maplibre will not show but it is just used to test the ui before
  mapbox. Because if we use the maplibre engine we have no offline map so corridors mine as well be dropped..." and
  "So maybe they shouldn't be on maplibre? I'll leave it up to you how you think it is best but maybe it is better just
  to only have the ui for it in maplibre but the engine being maplibre blocks out with coming soon? Or similar?" —
  first decided as a per-engine gate (MapLibre phone: the greyed row only), then REPLACED the same day by: "testing
  while spending users is okay we have no real users but lots of headroom" and "I am thinking it is cleaner to drop
  maplibre now maybe. We really want our code base to be simple yet effective. we still have map libre on web so that
  should test map libre code inherently if we ever need to switch back." — the phones drop MapLibre (a separate lane
  deletes `native/maplibre/` and the engine switch); phone = Mapbox = the whole of B, proved on Mapbox; the web has no
  corridor (its Layers row too) by file (34a); no engine gate, no MapLibre test path, no "saved satellite is gone" notice.
- [x] 2026-12-05 — step 2 PR 2: six look questions, `T1411-files/corridors-save.md` "Look questions"; 2026-12-06
  all answered: 2 and the saved-satellite privacy sentence → "A: All three as written"; 5 → "A: The chosen river,
  live"; 1 → "A: Count row"; 3 → "A: Stop deletes it"; 4 → "we
  should have the slider logic like eaple i sent where you can slide a thing along the river for start and end (it runs
  up and down it? then displays km x to y?" (the prototype's two rings dragged along the river; proposal first); 6 → "A
  except we need it to be able to show the detail difference instead of zoomed out? Also the map card i dont like the
  layout of now with the save satellit. so muhch white space everywhere and the save satellite is kind of hidden idk...
  needs to play nice with more offlineline maps too" (two details; pictures close enough to show the difference; the
  Map tab card re-laid out to match Offline maps; proposal first).
- [x] 2026-12-06 — the corridor picker, round 2 (`T1411-files/corridors-picker-v2.png`: A drag rings on the river,
  B slide a bar, C tap twice) → "I like A drag the rings but also the closeup/ lower res toggles need example images";
  round 3, the detail examples: "A: Side by side" (`T1411-files/corridors-picker-proposal.md` "Round 3").
- [x] 2026-12-07 — a throwaway second emulator so two phone jobs run at once (one more Mapbox user) → "we want the
  second emulator extra user is okay": AVD `n1_pixel_b` (port 5584, `heavy-job-4.lock`), first install logged.
- [x] 2026-12-04 — T1191 (the naming model) against the app-only scope → "this seems obsolete? "; shown it is half
  done (access tags built, the composer never built): "Keep it in 0.12.0" (2026-12-04). Step 7 above.
