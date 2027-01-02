# Dependencies, and why

Every top-level dependency needs a line here (`pnpm deps`, AGENTS 30, fails otherwise): the gate reads a name in
backticks at the start of a list line. Versions live in the `package.json` files, not here. Expo-managed modules are pinned
exactly to what the SDK's `bundledNativeModules.json` names (`npx expo install --check` is the authority), each at least
two weeks old; the SDK is pinned as a set, never one module alone. Packages with native code are also pinned in the root
`package.json` `pnpm.overrides`, so there is one copy. Three packages carry patches in `patches/`
(`pnpm.patchedDependencies`).

## Build / test (dev only)

- `typescript` — the language; its compiler API is also the floating-promise gate (`tools/check-promises.mjs`)
  and how the layer gate reads a file's imports (`tools/check-boundaries.mjs`, T1138).
- `vitest` — test runner, also for the conformance suites.
- `knip` — the unused file / export / dependency guard in `pnpm check`; allowances are in `knip.jsonc`.
- `jsdom` — a DOM for tests, so components are mounted, not read as source.
- `@testing-library/react` — mounts `@app/ui-native` through react-native-web in tests. Native-only behaviour stays a known gap.
- `scheduler` — React's own task queue (react-dom 19.3's copy, exact): the render tests' waits end only after React's queued work, effects included (T1493 B2, `tools/render-setup.ts`). Test-only; nothing new installed.
- `@types/scheduler` — the types for `scheduler` above (the typecheck reads `tools/render-setup.ts`). Types only.
- `@commitlint/config-conventional` — the Conventional Commits rules (W48) every commit and PR title is checked
  against, through `tools/check-commits.mjs` and `tools/commitlint.config.mjs`.
- `@commitlint/lint` — the checker `tools/check-commits.mjs` runs (the CLI package is not needed).
- `@commitlint/load` — reads `tools/commitlint.config.mjs` for it.
- `@commitlint/parse` — `tools/check-commits.test.ts` only: the release command's bump (Python) and the check parse alike.
- `@commitlint/is-ignored` — the same test's other half: commitlint's list of skipped messages (merges, reverts).
- `pngjs` — `tools/build-play-graphics.mjs` writes the Play store graphics without a browser; never in a bundle.
- `@types/pngjs` — types for it (the feeds worker's `test/cards.test.ts` decodes share cards with it).
- `esbuild` — bundles the public gauge page's chart (`tools/seo/gauges.ts`) and writes the map's worker for older browsers each time Metro starts (`apps/mobile/gl-worker.js`); already present under vite, named at that version.
- `@resvg/resvg-js` — rasterises the favicon into app icons (`tools/build-icons.mjs`) and each water's share card
  (`tools/seo/share.ts`); a prebuilt binary, never in the app.
- `@maplibre/maplibre-gl-style-spec` — test only: validates the generated style against the renderer's own schema.
- `pdf-lib` — test only: the append tests (`ui-native/src/regs/appendPdf.ts`) build small books with it.
- `axe-core` — NOT installed: `tools/a11y-walk.mjs` fetches a pinned build from cdnjs at run time; nothing ships.

## Runtime: one phone tree, three targets

- `expo` — the toolchain (Metro, `babel-preset-expo`, Continuous Native Generation: `android/` and `ios/` derive from `app.json`) (and `reloadAppAsync`: T1330, a data update applied by restarting the app).
- `react` — the single pinned React for the whole workspace, exact, also in `pnpm.overrides` (AGENTS 27; `README.md` "One React").
- `react-native` — the iOS/Android renderer, the version the SDK ships against.
- `react-native-web` — renders `@app/ui-native` unchanged in a browser: why mobile web cannot diverge from the app.
- `react-dom` — react-native-web's mount target; never imported by our source (`layers.json`).
- `@expo/metro-runtime` — the web dev client (Fast Refresh, error overlay).
- `babel-preset-expo` — declared because `babel.config.js` names it and Babel resolves presets from the config's directory.
- `@types/react` — types, on the pinned React's line.
- `react-native-svg` — the one drawing primitive, so no charting library: the hydrograph's scales and paths are computed in
  `@app/ui/hydrograph` and drawn as shapes. Also the icons (Lucide path data copied into `ui-native/src/icons.tsx`, ISC
  notice in `LICENSES/lucide.txt`; Lucide itself is not a dependency) and the fish loader.
- `react-native-gesture-handler` — one recogniser API for the phone and mobile web: the iOS edge-back swipe, the view
  swipe, the sheet drag, the chart's pinch/pan. Callbacks on JS (no reanimated, no worklets plugin); every threshold is
  `@app/core` `gestures.ts`.
- `expo-font` — registers the typefaces; loaded in `apps/mobile` only (`ui-native/type.ts` names faces, never loads them).
- `@expo-google-fonts/bricolage-grotesque` — the display face; bundled, so it works offline.
- `@expo-google-fonts/archivo` — the text face.
- `@expo-google-fonts/jetbrains-mono` — figures (readings, station ids); mono so columns align. The three TTFs are the
  phone's faces and the source of the web's lossless WOFF2 (`tools/seo/fonts/`).
- `expo-splash-screen` — the native splash (config plugin at prebuild); `apps/mobile/src/splash.ts` holds it until the boot spinner draws.
- `maplibre-gl` — the web map renderer (6.x, T1252), only in `packages/map/src/web/` (layers.json). Its worker is its own file (`apps/mobile/gl-worker.js`,
  `src/web/glWorker.ts`; without it no tile loads, once blamed on pmtiles). `zoomLevelsToOverscale: undefined` keeps GL 5's overzoom (6 slices z14+ tiles). A bump re-reads `tools/gl-internals.test.ts` and walks the map in a browser.
- `@rnmapbox/maps` — the phone map renderer (T1155; T1433: every phone build, MapLibre stays the web's): the Mapbox SDK
  binding (10.3.19 exact, Maps SDK 11.33.0, unpatched), imported only by `packages/map/src/native/mapbox/` (layers.json and
  check-boundaries' engine rule; only the phone map, `native/`, reaches it; listed in
  `apps/mobile` too for autolinking; needs a development build, not Expo Go). Prebuild needs its public token
  (`apps/mobile/mapbox-token.js`). Bump it only with the emulator and simulator walks re-run.
- `polygon-clipping` (0.15.7 exact) — (T1411) the satellite corridors on a phone: the union of a river's 400 m band and the plain ground outside every saved corridor (a box with the corridors as holes), which a fill cannot draw from overlapping shapes. Pure JavaScript (two small dependencies, `splaytree`, `robust-predicates`), imported only by `packages/core/src/corridors.ts` (`@app/core/corridors`, reached from a phone's files alone), so no web bundle carries it.
- `pmtiles` — the `pmtiles://` protocol: one archive read by byte range, from R2 on the web and local storage on the phone.
- `com.github.luben:zstd-jni` (1.6.0-2, Gradle, not npm: `apps/mobile/modules/tile-server/android/build.gradle`) — (T1445) the Android tile server's zstd decoder with a trained dictionary (PMTiles compression 4); no pure-Java decoder takes a dictionary. Native, BSD-2, 0.23 MB per ABI in the APK, its own narrow R8 rules cover it (`plugins/r8-keep-rules.pro` rule 12). The iPhone reads the same codec through zstd 1.5.7's decoder vendored under `tile-server/ios/zstd/` (BSD-3, decode-only); the web through our own decode-only wasm build of it (`packages/map/src/web/zstd/`, rebuilt by `tile-server/tools/zstd-wasm/build.sh`).
- `@protomaps/basemaps` — the OSM basemap style, so the ground looks like every other OSM map.
- `expo-sqlite` — the native bundle driver (opens a database from bytes).
- `sql.js` — the WEB driver: plain wasm, no worker, OPFS or `SharedArrayBuffer` (which would force cross-origin isolation).
  The `Db` seam is four methods, so two drivers stay cheap.
- `@types/sql.js` — types for it.
- `fflate` — (T1572 also `@app/core` `spotLink.ts`: a shared spot's link is deflate-raw, read by the app and the site's `/spot/` page; Hermes has no CompressionStream) gzip for the release files (`fetchVerified` checks the decoded bytes) and the regs blobs' raw-DEFLATE
  inflate with a preset dictionary, which `DecompressionStream` cannot do and Hermes lacks.
- `expo-file-system` — the phone's files: the spots file no update touches, spot photos, the release install.
- `@react-native-community/netinfo` — the phone hears itself go offline (named in `ui-native/src/connectivity.native.ts`, lazy;
  the one-tile probe stays as the fallback).
- `expo-image-picker` — a spot's photo from the library or camera (`apps/mobile/src/pickPhoto.native.ts` only; the web uses a file input).
- `expo-image-manipulator` — resizes photos for the phone backup and the photo of a clarity answer (`packages/data/src/spots/backupSet.native.ts` and `sentPhoto.native.ts` only).
- `expo-location` — "At my location", foreground only, asked for on the reader's tap (`apps/mobile/src/locate.native.ts` only).
- `expo-notifications` — LOCAL notifications (gauge alerts, new data) and, on iPhone only, the push token sent to our own
  feeds worker (`apps/mobile/src/notify.native.ts`, `pushToken.ios.ts`). Android asks for no token.
- `expo-background-task` — the phone's periodic check (WorkManager / BGTaskScheduler), `notify.native.ts` only.
- `expo-task-manager` — its required peer: `defineTask` names the JS the system runs.
- `expo-in-app-updates` — Play's in-app update / the App Store lookup (`apps/mobile/src/appUpdater.native.ts` only; the web stub imports nothing).
  Patched (`patches/expo-in-app-updates@0.13.0.patch`, T1765: Play's update no longer restarts the app by itself).
- `react-native-safe-area-context` — the system bars' real insets; read in one place (`apps/mobile` App.tsx).
- `react-native-pdf` — opens the rule book inside the app at the cited page, natively (`ui-native/src/regs/PdfViewer.native.tsx`;
  web keeps the browser's viewer). Patched once (`patches/react-native-pdf@7.0.5.patch`: one load per file).
- `react-native-blob-util` — `react-native-pdf`'s required peer; not imported by our code.

No package: `apps/mobile/modules/bg-download` is a local Expo module (Kotlin, Swift) that hands the first install's big
files to Android's `DownloadManager` / one iOS background `URLSession`, so they continue with the app closed; the JS
half is `packages/data/src/release/bgDownload.ts`, bound in `apps/mobile/src/bgDownload.ts`. Its one Gradle test
dependency, `junit:junit` (testImplementation only, never in the APK), runs the JVM test of the claim (`TailMoveTest`, T1590).
`apps/mobile/modules/tile-server` (Kotlin, Swift, T1155 Mapbox builds): serves the installed PMTiles on 127.0.0.1 with each tile's ids.
