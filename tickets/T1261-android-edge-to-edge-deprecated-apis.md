# T1261 — Play Console warning: deprecated edge-to-edge APIs (Android 15)

Status: OPEN — B8 2026-12-16: no code of ours calls the deprecated APIs; waits on a React Native / Expo upgrade (see the end).

Holds the Play Console warnings family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1261 | Play Console warning: deprecated edge-to-edge APIs (Android 15) | OPEN | — | find which library calls the deprecated APIs (build check), then fix or upgrade it; no release assigned; plus T1262, T1263 (merged) |

Release: next release
Affects: mobile app

Source: the owner, 2026-11-27, read in Google Play Console (Android, closed testing), verbatim: "Your app uses deprecated APIs or parameters for edge-to-edge
One or more of the APIs you use or parameters that you set for edge-to-edge and window display have been deprecated in Android 15. To fix this, migrate away from these APIs or parameters."

## What a read-only look found (2026-11-27; guesses are labelled)
- Stack: Expo SDK 58 (`expo` 58.0.19), `react-native` 0.88.0, `@maplibre/maplibre-react-native` 11.5.0,
  `react-native-safe-area-context` 5.10.1, `react-native-gesture-handler` 3.3.0 (`app/apps/mobile/package.json`).
- `app.json` and `app.config.js` set no edge-to-edge key, no status bar colour and no navigation bar colour. The only
  status bar code is `<StatusBar barStyle=...>` in `app/apps/mobile/src/App.tsx` (line 711).
- No `expo-navigation-bar` or `expo-status-bar` dependency was seen. Plugins that touch the Android project:
  `plugins/with-*.js` (signing, R8, gradle memory, backup rules, portrait feature); none sets window flags.
- GUESS (not proven): the deprecated calls come from a library or from React Native's own `StatusBar` colour setters,
  not from our code. Candidates: React Native `StatusBar`, the MapLibre native view, `expo-notifications`,
  `expo-splash-screen`, `react-native-screens` (if present). Play's pre-launch / App Bundle details name the calling class; read that first.

## Work
1. Open Play Console > the warning's "details": it lists the deprecated API and where it is called from. Record it here.
2. If it is a library: check for a newer version that migrated (SDK 58 targets Android 15 edge-to-edge by default); upgrade only
   through the usual dependency PR with its checks. If it is our `StatusBar` use: drop the colour props on Android.
3. Look at the app on an Android 15 device or emulator with gesture and 3-button navigation: top bar, bottom tabs and the map sheet
   must not sit under the system bars. Any look change goes to the owner as whole options (2-4 complete options, one question).

## Acceptance
The warning is gone after the next Play upload (or the details show only third-party code we cannot change, said here); an
Android 15 walk with no content under the system bars; the owner's look answer recorded where one was asked.

Depends: none. Size: S-M. Priority: normal. Owner: yes only if a look changes. Default: fix the code path, keep today's look.

## Owner

- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [ ] 2026-11-27 — If Play Console shows a date for the 16 KB requirement, or says whether it blocks production access, write it here. Default: we read Play's public page. (from T1263)

## Merged in 2026-12-04 (T1412)

### T1262 — Play Console warning: orientation and resizability limits on large screens (Android 16) (from T1262-android-large-screen-resizability.md)
Status was OPEN; no commits. Source: the owner, 2026-11-27, read in Google Play Console (Android, closed testing), verbatim:
"Remove resizability and orientation restrictions in your app to support large screen devices
From Android 16, Android will ignore resizability and orientation restrictions for large screen devices, such as foldables and tablets. This may lead to layout and usability issues for your users."
Found (read-only, 2026-11-27): `app.json` has `"orientation": "portrait"` (becomes `screenOrientation="portrait"`);
`plugins/with-optional-portrait.js` (T913) only marks the portrait hardware feature optional. No `resizeableActivity` set
anywhere (platform default; the generated manifest not checked). `ios.supportsTablet` is false. Layout uses
`useWindowDimensions` (`app/apps/mobile/src/App.tsx`); whether any screen assumes a phone-width portrait window is unknown.
Left:
1. Decide with the owner: keep the portrait lock for phones (Android 16 ignores it only on screens of 600 dp and wider) and
   make the layout hold at tablet and foldable sizes, or drop the lock. Default: keep the lock for phones, make large screens work.
2. Walk the app in an emulator at tablet and foldable sizes, both orientations and split-screen: map, water page, sheets,
   guided tour, report form; list what breaks.
3. Any look change (wider layout, side panel, max width) goes to the owner as whole options, one sheet each, one question.
4. `with-optional-portrait` stays if the lock stays; if the lock goes, remove the plugin in the same PR.
Acceptance: a written walk list with screenshots at phone, tablet and foldable sizes; no clipped or unusable screen in
either orientation; the owner's pick recorded for any look change; the Play warning gone or explained.
Size M. Priority normal. Owner: yes (look options). Default: phones stay portrait, large screens get a layout that works with no new look.

### T1263 — Play Console warning: native libraries not aligned for 16 KB memory pages (from T1263-android-16kb-native-library-alignment.md)
Status was OPEN; no commits. Priority HIGH (install or start failure on 16 KB devices). Source: the owner, 2026-11-27, read in
Google Play Console (Android, closed testing), verbatim: "Recompile your app with 16 KB native library alignment
Your app uses native libraries that are not aligned to support devices with 16 KB memory page sizes. These devices may not be able to install or start your app, or the app may start and then crash."
Found (read-only, 2026-11-27): native code shipped: MapLibre native (`@maplibre/maplibre-react-native` 11.5.0, Vulkan variant
per `app.json`; pinned or local build via `plugins/with-pinned-maplibre.js` / `with-local-maplibre.js`), Hermes and React
Native 0.88 core, Expo modules (`expo-sqlite`, `expo-image-manipulator`, `expo-notifications`, `expo-location`, ...),
react-native-gesture-handler, and `modules/bg-download`, `modules/exit-info`, `modules/memory-trim`. Which `.so` files are NOT
16 KB aligned is UNKNOWN until a built AAB or APK is checked (guess: a prebuilt third-party `.so`, MapLibre or a pinned fork).
R8 does not touch `.so` alignment.
Left:
1. Check a release build: `zipalign -c -P 16 -v 4 <apk>` (APK from the AAB), `unzip -v` / `llvm-readelf -l` on each
   `lib/arm64-v8a/*.so` (LOAD alignment 0x4000 or more); or Play Console > App Bundle Explorer lists the unaligned libraries.
   Record the list here.
2. For each unaligned library: upgrade its package to a 16 KB build; for a pinned MapLibre rebuild with NDK r28 or newer (or
   r27 with the 16 KB flag); our own modules: check CMake flags; `useLegacyPackaging` must not be on.
3. Test on an Android 15 emulator image with 16 KB pages: install, start, open the map, a water page, a download.
4. Confirm Play's deadline and whether this warning blocks production access or only updates (read Play's page); record the date.
Acceptance: the unaligned list recorded; a build whose `zipalign -c -P 16` passes; the app starts and the map draws on a 16 KB
emulator; the Play warning gone after the next upload; Play's deadline written here. Size M (L if MapLibre must be rebuilt).
Owner line moved to the Owner block above (from T1263).

## 2026-12-09: Play's details on 0.11.0 (version code 50), read by the owner
- 16 KB: the only library Play names is `base/lib/arm64-v8a/libmemorytrim.so`, our own `modules/memory-trim`. Cause: React
  Native 0.88 builds with NDK r27.1, which aligns to 4 KB unless asked. Fixed in batch 6 (T1411): the module's CMakeLists links
  with `-Wl,-z,max-page-size=16384`; an NDK r27.1 compile of the file shows LOAD alignment 0x1000 before and 0x4000 after. Left:
  check the 0.12.0 AAB (`zipalign -c -P 16`, every `lib/arm64-v8a/*.so`) before Play internal, and the warning gone after upload.
- 2026-12-09 ~18:50 MST, 0.12.0 AAB (versionCode 52, from 7cbd7de7f, uploaded to internal 18:44): `llvm-readelf -lW` (NDK
  28.2) on all 27 `base/lib/arm64-v8a/*.so`: every LOAD aligned 0x4000, libmemorytrim.so included. `zipalign -c -P 16
  -v 4` (build-tools 37.0.0) on the universal APK from bundletool-all 1.18.3 (owner: "U can run the jar"): Verification
  successful, 0 BAD. Left: Play's 16 KB warning gone on versionCode 52 (owner reads Play Console).
- Edge-to-edge: the callers Play names are `com.facebook.react.views.view.WindowUtilKt.enableEdgeToEdge` (React Native) and
  `expo.modules.imagepicker.ExpoCropImageActivity.onCreate` (expo-image-picker), plus R8-obfuscated `ym2.x`, `jg4.h`, `jg4.k`
  (read the build's mapping file). APIs: `setStatusBarColor`, `setNavigationBarColor`, cutout modes DEFAULT and SHORT_EDGES.
  None is our code: wait for library upgrades.
- Large screens: Play still names `MainActivity` `screenOrientation="PORTRAIT"`; plan unchanged (phones keep the lock).

## 2026-12-16: batch B8 (1.0.1), code check
Searched `app/apps/mobile/{src,modules,plugins,app.json}` for `setStatusBarColor`, `setNavigationBarColor`, `enableEdgeToEdge`,
`layoutInDisplayCutoutMode` and the translucent flags: none is ours; the only status bar use is `<StatusBar barStyle>` (App.tsx,
no colour props). Both named callers are libraries: React Native `WindowUtilKt.enableEdgeToEdge` (RN 0.88.0; 0.89.x exists, a
framework upgrade, not a small fix) and `expo-image-picker` `ExpoCropImageActivity.onCreate` (58.0.10 is already npm `latest`).
Nothing to change here. Left: after the next RN/Expo SDK upgrade, read Play's details again; the owner decides whether the
warning (a warning, not a block) is worth that upgrade. The R8-named frames (`ym2.x`, `jg4.h/k`) need the mapping of the
build Play read (versionCode 50); the kept mappings are of later builds and name other classes. No Android 15 device walk was
run (emulators 5580/5584 are held by other lanes); left for a device run.
