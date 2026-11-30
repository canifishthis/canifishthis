# T1326 — The pinned MapLibre on iPhone too, behind a swappable map backend
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1326 | The pinned MapLibre on iPhone too, behind a swappable map backend | OPEN | — | iOS pin to ios-v7.1.0 built (PR open); owner's first iPhone build proves it compiles; the swappable backend moved to a new agent |

Owner 2026-11-29: "But the map libre build needs to be on iOS too.... It is all mobile apps it is on", then: "this Is something very important to do next build. Even if mapbox swaps in we want to do this fix first so that it is a swappable backend in case we need to pivot from mapbox."
Found at the 0.10.0 production build: only Android carries the pinned MapLibre (`app/tools/maplibre-android/pin.env`, T978: upstream main 13.7.1-main.3a6b955 for the feature-state fix, upstream PR 4919). The iPhone build links the binding's own MapLibre iOS 6.31.0 by Swift Package (`@maplibre/maplibre-react-native` 11.5.0), unpinned by us and never measured for the same defect ("iOS never carried the patch", T893). 0.9.0 and 0.10.0 (47) shipped to TestFlight that way.
Work: 1. measure the iPhone map: the feature-state cost the Android pin fixes (T512's test), pan frames (T1322), on a real iPhone. 2. pin iOS: one named MapLibre iOS version or commit in ONE pin file beside Android's, built or fetched the same way every time, and the build refuses any other (a build-id or version check on the archive, as build-apk.sh does for the AAB). 3. the swappable backend: the map engine sits behind the T1154 seam on BOTH platforms, so MapLibre stays a working backend if Mapbox comes in and a pivot back is a switch, not a rewrite; a test builds and smoke-runs each backend. 4. `deploy/staging/build-ios-testflight.sh` sets what its config check needs itself: today its Info.plist check (`expo config --type introspect`) trips the Android guard unless `MLN_LOCAL_MAVEN` is set by hand (done by hand for build 47), and the script stops after the upload without running the distribute step it documents.
Acceptance: an iPhone build names its pinned engine and refuses another; the measurement is kept with the ticket; both backends build from one switch; the iPhone script runs clean from a fresh checkout through distribution.
Depends: T1154 (the seam), the Mapbox decision (this goes first). Size: L. Owner: no. Default: n/a.

## Plan

Owner answers (2026-11-29): Q1 pin: **A**, the same upstream main commit as Android (3a6b955, MLN_VERSION 13.7.1-main.3a6b955), so both platforms run identical MapLibre. Q2 measurement: **no device bench**; others have tested the fix on iOS, so the bar is "it works", and the owner merges on that. Q3 order: **B**, pin now, measure after (the owner's run of the build is the check). Owner runs the build himself after merge.

Acceptance is revised accordingly: "the measurement is kept with the ticket" is replaced by "the iPhone build runs the map and the owner confirms it works".

**1. The angler sees.** Before: iPhone map on the stock MapLibre iOS 6.31.0, unpinned. After: the same MapLibre build as Android on both phones; same look and behaviour, with no change to what anglers see.

**2. Files to change.**
- `app/tools/maplibre-ios/pin.env` (new): the one iOS pin, naming the same upstream commit as Android's pin.
- `deploy/staging/build-ios-testflight.sh`: source the pin; refuse an archive whose MapLibre build id differs (as `build-apk.sh` does for the AAB); set the Info.plist config check's inputs itself instead of a hand-set `MLN_LOCAL_MAVEN`; run the distribute step it documents.
- `app/packages/map/src/Map.native.tsx`: take the engine from the build setting and call the engine folder, not MapLibre directly.
- `app/packages/map/src/native/maplibre/*`: the MapLibre engine behind the existing contract, no behaviour change.
- `app/packages/map/src/adapters/native.ts`: pick the adapter by the same build setting.
- `app/packages/map/src/parity.test.ts`: run the op script per engine.
- `app/layers.json`: confirm only the engine folder imports the engine package.
- `app/deps.md`: a line for any changed MapLibre dependency.
- `app/MAP.md`, `app/packages/map/README.md`: document the switch and the iOS pin.
- `tickets/T1326-…md`: this plan and the revised acceptance.

**3. Tests and commands.**
- Parity, both engines: `cd app && pnpm exec vitest run packages/map/src/parity.test.ts`
- Engine switch: `cd app && pnpm exec vitest run packages/map/src/native-style.test.ts packages/map/src/one-engine.render.test.tsx`
- Platform gate: `cd app && pnpm run platform`
- iOS guard, dry run only: `deploy/staging/build-ios-testflight.sh --dry-run`
- Real iOS build (heavy, owner runs it): `scripts/heavy.sh ios-build 20 -- deploy/staging/build-ios-testflight.sh --no-upload`

**4. Risks and how the plan avoids them.**
- The T1154 engine switch (`refactor/T1154-engine-switch`) is unreviewed: review and land it as its own PR before T1326 code.
- Upstream 3a6b955 may not build for iOS through the Expo binding: the pin is accepted only on a build that succeeds; a failure is reported, not worked around.
- A guard gets loosened (hand-set `MLN_LOCAL_MAVEN`, `|| true`): not allowed; the fix goes in the script, with `pipefail`.
- Distribution is outward-facing: the distribute step runs only when the owner says so.
- Style drift between engines: the golden `app/fixtures/map-style/composed.json` stays byte-identical; the parity test catches drift.
- Heavy jobs collide (pod install, xcodebuild): all go through `scripts/heavy.sh`, one at a time.

**5. Size and model.** Size L, about 10 files. Sonnet: the app seam, the engine folder, `Map.native.tsx`, `adapters/native.ts`, tests and docs. Opus: `pin.env`, `build-ios-testflight.sh` and the iOS guard (a release gate).

## Change of plan (owner 2026-11-29, after the build chat stopped on the plan)

The build chat found the plan's iOS pin unbuildable and stopped; the owner then ruled:
- **iOS pin = `ios-v7.1.0`, not the Android commit.** iOS MapLibre is a prebuilt Swift package fetched by exact release
  (`maplibre-gl-native-distribution`, 6.31.0 in the binding's own podspec); no iOS package was ever cut from Android's
  3a6b955 (an unreleased main commit), so "the same commit" meant compiling the framework from source. `ios-v7.1.0`
  (2026-11-25) is ahead of 9cf8446d (the feature-state fix, upstream PR #4919, in its release notes) and of 3a6b955, so the
  iPhone gets the fix. Pin: `app/tools/maplibre-ios/pin.env`; app.config.js passes it as the binding's `ios.nativeVersion`
  (the Podfile's `$MLRN_NATIVE_VERSION`); `build-ios-testflight.sh` refuses a Podfile and an archive (Package.resolved,
  `app/tools/check-resolved-maplibre.mjs`) naming another version. Both platforms now have the fix, by different
  routes: Android a main commit, iPhone a release.
- **The swappable backend (plan items 3 and the engine files) is OUT of this ticket**: a new agent takes it, with
  `refactor/T1154-engine-switch` (two unreviewed commits: `EXPO_PUBLIC_MAP_ENGINE` validation) and the Mapbox decision.
- **The Info.plist check** no longer needs a hand-set `MLN_LOCAL_MAVEN`: its config read names itself
  (`CANIFISHTHIS_CONFIG_READ_ONLY=ios-built-plist-check`, set inside `check-built-plist.mjs`) and the Android guard stands
  aside for that read only.
- **The distribute step already runs** in `build-ios-testflight.sh` (after the version files, unless `--no-distribute`);
  the ticket's "stops after the upload" was stale. A test pins it.
- **Android has a release with the fix too:** `android-v13.8.0` (2026-11-26) is ahead of 9cf8446d. Android's pin could
  move from the main commit to that tag (`app/tools/maplibre-android/pin.env` says how); not done here.

Revised acceptance: an iPhone build names its pinned MapLibre (7.1.0) and refuses another; the owner's build runs the map
and he confirms it works. **Unverified:** nothing here compiled iOS. The binding's patch
(`patches/@maplibre__maplibre-react-native@11.5.0.patch`, 9 iOS files incl. its own tile-id code) was written against MapLibre
iOS 6.31 and iOS 7 is a major version (needs iOS 15.5+, the app targets 16.4; `Mapbox.h` is gone, the binding imports
`MapLibre.h`): the owner's `scripts/heavy.sh ios-build 20 -- deploy/staging/build-ios-testflight.sh --no-upload` is the first
compile. A compile error there is reported, not worked around.
