# T1433 — Drop the MapLibre engine from the phones: Mapbox is the only phone map, the web stays MapLibre

Status: DONE — step 1 the removal (#636, `ee2760eed`); step 2 the re-layout (#639, `17d768555`)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1433 | Drop the MapLibre engine from the phones: Mapbox is the only phone map, the web stays MapLibre | DONE | `ee2760eed`, `17d768555` | nothing: follow-ups are T1434 (the phone's Developer card way in) |

Source: owner 2026-12-05, asked "would it be better to just remove maplibre engine?", then "for mobile not web". Told the
phone engine is chosen per build (`app/apps/mobile/map-engine.js`): release builds are Mapbox, every other build
(`pnpm android`, the test bed, CI bundles) stays MapLibre so tests spend no Mapbox monthly users, and switching back
is one value. He answered: "testing while spending users is okay we have no real users but lots of headroom. so right
now it is oky." and "I am thinking it is cleaner to drop maplibre now maybe. We really want our code base to be simple
yet effective. we still have map libre on web so that should test map libre code inherently if we ever need to switch
back." Claude agreed, with one correction: the web (MapLibre GL JS) shares the style and the core logic, not the
phone's MapLibre Native adapter; switching back after this is reverting this ticket's PR and proving it again, not one
value.

## What changes
- The phone app has one map engine, Mapbox (`@rnmapbox/maps`). Every phone build is Mapbox: dev, test bed, CI, store.
- Removed: `app/packages/map/src/native/maplibre/`; `@maplibre/maplibre-react-native` and its patch; the engine
  switch (`EXPO_PUBLIC_MAP_ENGINE`, `MAP_ENGINES`, `RELEASE_MAP_ENGINE`, `DEFAULT_MAP_ENGINE`) and what reads it
  (`app.config.js`, `metro.config.js`, `react-native.config.js`, the build scripts); `with-local-maplibre.js`,
  `with-pinned-maplibre.js`, `check-resolved-maplibre.mjs`, `.github/workflows/maplibre-android.yml`, `cache/maplibre`
  use; the R8 MapLibre floors and the `libmaplibre.so` check (`app/tools/r8-report.mjs`, keep rules); the test bed's
  engine choice. The engine seam (`native/engine.ts`) shrinks to what one engine needs, or folds into the Mapbox folder.
- Kept: the web on MapLibre GL JS and PMTiles, `layers.source.json` and the style build (both engines read the same
  style spec), the tile server, every shared hook and core rule.
- The Mapbox token is needed by every phone build now: the test bed and CI read it as release builds do
  (`~/.canifishthis/mapbox-token`, the Actions secret `MAPBOX_PUBLIC_TOKEN`); never printed or committed.
- Test devices: Mapbox monthly users are no longer a limit ("spending users is okay"); the device rules in the restart
  page and memory are relaxed to match, with T1386's usage warnings as the guard.

## The clean-up that goes with it (owner 2026-12-05)
"take this lane as a moment to clean up stuff and make the flow better aybe we better splitting of the components etc so
that maps are mostly seperate and the web vs mobile switches are flawless etc." With the removal, the map code is laid
out again:
- Two maps, mostly separate: the web map (MapLibre GL JS) and the phone map (Mapbox), each in its own folder with its
  own entry. They share only what is truly the same: the style (`layers.source.json`), core rules (status, spots,
  colours, words), shared hooks. No adapter layer that exists only because there were two phone engines.
- The web / phone switch is by file everywhere (AGENTS 34a), with nothing left in shared code that asks which platform
  or engine it is on; `pnpm platform` and the boundary check stay green with no new allowances. A test or guard that
  a phone-only feature (corridors, spots, Parking menu) cannot reach the web bundle.
- Data flows one way: core decides, hooks read, components draw (rules 23-25). Duplicates found on the way are merged,
  each named in the PR. No behaviour change: the same answers and the same look on web and phone, proved by the suites
  and same-place pictures before and after.
- Done in steps a reviewer can follow (the removal first, then the re-layout), one review round.

## How to do it
- One lane, after the four pick lanes merge. Find every reader with `git grep -i maplibre`: a mention for the WEB
  stays, a phone-native one goes. Each removal named in the PR.
- Proof: `pnpm check`, the app suites, a Mapbox Android build and an iPhone simulator build, and a test-bed walk on
  each (map, water page, Conditions, satellite, offline). The web unchanged (its suite and a picture).
- Docs: `app/MAP.md`, `app/README.md`, `docs/agents/restart/map-engine.md`, AGENTS lines that name two phone engines
  (34b's MapLibre floor), the ui-change skill's "both engines" wording (now: web MapLibre + phone Mapbox).

## Not in this ticket
- The web stays MapLibre (owner: "for mobile not web").
- Any change to how the map looks.

Size: L (the removal) plus the re-layout; it may be two PRs.

## Step 1 (the removal), 2026-12-05
- Removed: the MapLibre engine folder, the binding and its patch, the engine switch and its readers, the local MapLibre
  Android/iOS builds and pins, the MapLibre R8 floors and keep rules, the test bed's engine choice. The web is unchanged.
- The phone/web imagery difference is now a platform file pair (`core/src/engine-imagery/index.{web,native}.ts`).
- The phone's composed styles were re-recorded as Mapbox's: only tile urls and the anchor spelling moved (checked).
- Found on the way: on Mapbox one idle said "drawn whole" twice (`Map.native.tsx` `whole`); now once per lit + fit.

## Step 2 (the re-layout), 2026-12-05
- Each map in its own folder of `app/packages/map/src/`: the web's `web/` (entry `WebMap.tsx`, its renderer and hooks),
  the phone's `native/` (entry `PhoneMap.tsx`, its renderer and style, one hook or part per job, the SDK in `mapbox/`).
  The root keeps what both share and the switch, `Map.web.tsx` / `Map.native.tsx` (AGENTS 34a).
- Folded in, as they existed only for two phone engines: `adapters/`, `native/engine.ts`, `native/engineStyle.ts`,
  `native/mapbox/dialect.ts` and `index.ts`. Merged: the three style adapters (`baseAdapter`), the two copy targets.
- Guards: layers.json has a web layer (maplibre-gl named only there); only `native/` reaches `native/mapbox/`.
  Allowances moved with their code, totals unchanged; none added.
- Test bed: the kept `n1_pixel_mapbox` / `n1_iphone_mapbox` are the defaults; `--fresh` is refused on both.
- Pictures (same place, before and after): `T1433-files/step2-*`.
