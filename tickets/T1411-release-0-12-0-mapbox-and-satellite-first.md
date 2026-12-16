# T1411 — Release 0.12.0: Mapbox on the phones with offline satellite corridors first, then the small app work

Status: OPEN — steps 1-2 merged (corridors #634, #637, #646, #656); scope split 2026-12-07 into 0.12.0 batches 1-6 and a 0.12.1 patch (below)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1411 | Release 0.12.0: Mapbox on the phones with offline satellite corridors first, then the small app work | OPEN | — | steps 1-2 merged; batches 1-6 of "Scope split" left (crashes, small UI, map + satellite, one tile rebuild, release essentials, naming); then 0.12.1; the cut is the owner's |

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
- Landed before the cut: T1333 (the source split) and T1382 (the source files into publisher folders), both DONE
  2026-12-08; step 3's two typed credits are T1466. The old checkout is deleted (owner 2026-12-08).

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

## Scope split (owner 2026-12-07, for credits; replaces the order of steps 3-6 below)
Owner: "can we split this up into 0.12 and patch release following? we want to scope for credits here": flaky tests
after 0.12; step 1 split into appearance (in) and performance (the pan lag "might be fixed by map box", patch);
step 5 "all good to do"; step 6 "the super easy or essential items"; step 7 "needed just before release"; "group
steps better too so we avoid pr churn ... like all small ui etc etc together". One PR per batch, batches on disjoint files.

0.12.0 (each lane's brief, folders, gates, handoff: `T1411-files/batches.md`):
1. App crashes (one PR): T1060, T1093, T1123, T1282, T1381, T1375 (owner: "All six in 0.12").
2. Small UI (`ui` agent; in flight T1380/T1100 #694, T797/T1075/T1407 #695, T1379/T1403, T1292): left T1377, T1111,
   T552's rest, T1148's rest (the cache read on the phones).
3. Map and satellite: T1378 (pick A, 2026-12-03, a switch on every map), T1264, T1091 with T1104, T733 (moved to 0.12.1, owner 2026-12-08), T1303.
4. One tile rebuild, after T1438 + T1439 (other chat): T1440-T1447 all in 0.12 (owner: "in 0.12 we did a lot of work
   making sure they were good already"), with T1394's label points in the same rebuild. Order as in T1324.
5. Release (5a) and feeds (5b) essentials, mostly S: T1276, T1064, T1393, T1147, T1130, T1353, T1226, T1230, T1253, T1339, T1136, T1161, T1114.
6. Just before the cut: T1196, then T1191 + T1425 (data build, binding diff to the owner), T1199, T883's rest (Python's list); last, after all changes, T1276's data-only staging rehearsal, then tag `v0.12.0-rc.1` and upload it to Play internal and TestFlight internal, not Play closed until the owner has tested internal (owner 2026-12-08).
Then the cut (owner's): the phone pass (T1073, T1338, T1354, T1317), T1414's cut list.

0.12.1 (the patch after), owner 12-09 order: T1493 CI/CD, then the data build (T1410 folded into it), then 0.12.1's own work (T1300, T1265, T1135, T1144, T1193, T1174 folded into it 12-09; T1141 in part); performance T1376 (measured on Mapbox first), T733 (owner 2026-12-08) and T1154's bench; T1386; T1164; tooling medium T1103, T1135, T1144, T1193, T560, T667, T1455, T558, T1174, T1141, T1074, T1166, T240 (T404 merged in);
T1413 as lanes pass; T1462 (owner 2026-12-08). UI scope frozen 2026-12-10 (owner "D"): `T1411-files/ui-0.12.1-scope.md`. Postponed past 0.12: the Mapbox nonprofit application (T1155).
Added 2026-12-15 (owner, T1599): T1140 (HIGH), T1100, T1380, T1125, T1365, T1465, T726, T1601.
Step 2 is closed: corridors built; T79's corridor half done, pools parked; the web has no corridor (tests `map-props-gate.test.ts`, `layers.test.ts`).

## Steps 3-6
Now batches 1-5 of "Scope split" above, or 0.12.1 (the old lists: git history before the 2026-12-07 split).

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
Older closed owner answers, moved out for the budget: `T1411-files/owner-history.md`.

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
- [x] 2026-12-04 — T1191 (the naming model) against the app-only scope → "this seems obsolete? "; shown it is half
  done (access tags built, the composer never built): "Keep it in 0.12.0" (2026-12-04). Step 7 above.
- [x] 2026-12-07 — the 0.12.0 / 0.12.1 split ("Scope split" above). Tile chain T1440-T1447 → "in 0.12 we did a lot of
  work making sure they were good already" (all in 0.12). Crashes → "All six in 0.12 (Recommended)". T79 → "close
  corridor and pools parked. make sure no corridor layer in web too." (checked: none; two tests guard it). T1155's
  handoff extras → "we are on mapbox now so dont need the first 2 and the application to mapbox non profit can be
  postponed".
- [x] 2026-12-09 — the anglers' 0.12.0 notes (A five, B large text, C three, D naming Mapbox) → "A: Five bullets".
- [x] 2026-12-09 — #725 fails CI's title check: T1480's ticket file is only in #722, never on release/0.12.0 → "A: Add ticket": copied onto #725 (06ace8e08).
- [x] 2026-12-11 — the internal test of 0.12.1's UI (#813-#816) + step 13 (#817): the cut computes 0.12.0, release/0.12.0
  exists → "PR build, no data release": `make pr-build` on this PR, staging's current data (follow-ups: notes page).
