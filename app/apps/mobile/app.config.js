// Dynamic part of the Expo config; app.json is the rest (Expo hands it in as `config`).
//
// THE NATIVE SPLASH (T244): expo-splash-screen's plugin wants a literal ground colour per theme. The app's colours live
// in the theme files and nowhere else (tools/check-colours.mjs), so the ground is read from them here: the boot screen's
// own ground, `color.ui.card`, per theme. The picture is the boot loader's frame 0 (`pnpm splash`, tools/build-splash.mjs):
// since T843 the coho (`CohoLoader`, 192 dp wide, `COHO_WIDTH`), at the size the boot screen draws it, so the hand-off to
// the live loader has nothing to jump between.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
// (T1423) the iPhone's map-app schemes for "Directions", from the one table (packages/core/src/mapApps.json)
const mapApps = require("../../packages/core/src/mapApps.json");

const ground = (theme) =>
  JSON.parse(readFileSync(join(__dirname, "../../packages/map/style/themes", `${theme}.json`), "utf8")).values["color.ui.card"];

// The launcher icon's ground: the icon's own colour (assets/icon/icon-ground.txt, written by tools/build-icons.mjs from the
// chosen mark), not the boot screen's `color.ui.card` — the two are separate since the round-4 mark (owner 2026-11-08).
const iconGround = readFileSync(join(__dirname, "assets/icon/icon-ground.txt"), "utf8").trim();

// (T86) a production build names a contact (the app's Contact page, the store listing), or it is not made: config.ts
// reads a missing EXPO_PUBLIC_CONTACT as null and the app would ship with no way to reach anyone.
const production = process.env.EXPO_PUBLIC_APP_ENV === "production" || process.env.EAS_BUILD_PROFILE === "production";
if (production && !process.env.EXPO_PUBLIC_CONTACT?.trim()) {
  throw new Error("app.config.js: a production build needs EXPO_PUBLIC_CONTACT (support@canifishthis.ca; eas.json sets it)");
}

// (T273, T1411 review) the test bed's switch (EXPO_PUBLIC_PAN_PROBE=1: the probes, and the corridor seed's links, which put
// a corridor in the store with no download) is for test-bed builds only: a production build carrying it is not made
if (production && process.env.EXPO_PUBLIC_PAN_PROBE) {
  throw new Error("app.config.js: EXPO_PUBLIC_PAN_PROBE is for test-bed builds only; unset it for production");
}

// (T420) the map lab is a staging/test-bed tool (COORD-068: git show caf593bb6:docs/COORD-068.md): a production build carrying its flag is not made
if (production && process.env.EXPO_PUBLIC_MAP_LAB) {
  throw new Error("app.config.js: EXPO_PUBLIC_MAP_LAB is for staging and test-bed builds only; unset it for production");
}

// (T1154) the phone map's engine, one per build (map-engine.js: EXPO_PUBLIC_MAP_ENGINE, unset = maplibre): an engine this
// app does not have stops the config here, named, never a fallback to maplibre
const engines = require("./map-engine");
const mapbox = engines.mapEngine() === "mapbox";

// (T1411, owner 2026-12-04: "the go nogo was decided we are doing mapbox on app") A PRODUCTION CONFIG NAMES ITS ENGINE: the
// release scripts export map-engine.js RELEASE_MAP_ENGINE (Mapbox), eas.json's production profile names it, so a store
// build is never MapLibre by default without a word. (T1155) Mapbox's public token is read here as Metro reads it (the
// environment, else ~/.canifishthis/mapbox-token) so a build without one stops at the config, named; it is never put in
// this config (Expo embeds the config in the app).
if (production && !process.env.EXPO_PUBLIC_MAP_ENGINE) {
  throw new Error(`app.config.js: a production build names its map engine: EXPO_PUBLIC_MAP_ENGINE=${engines.RELEASE_MAP_ENGINE} (the release's, map-engine.js RELEASE_MAP_ENGINE) or maplibre (the switch back)`);
}
if (mapbox) engines.mapboxToken();
/** (T1155) the Maps SDK the trial's binding (@rnmapbox/maps 10.3.19) is built with: its own minimum, 11.33.0 */
const MAPBOX_SDK = "11.33.0";
/** app.json's MapLibre plugin entry, in its place, as the Mapbox binding's: refused when app.json has none to replace */
const withMapboxInstead = (plugins) => {
  const at = plugins.findIndex((p) => (Array.isArray(p) ? p[0] : p) === "@maplibre/maplibre-react-native");
  if (at < 0) throw new Error("app.config.js: app.json lists no @maplibre/maplibre-react-native plugin for the Mapbox build to replace (T1155)");
  return plugins.map((p, i) => (i === at ? ["@rnmapbox/maps", { RNMapboxMapsVersion: MAPBOX_SDK }] : p));
};

// (T420, T893, T978) every Android build carries a locally built MapLibre, production too: the pinned upstream commit with
// no patch (app/tools/maplibre-android/pin.env, owner 2026-11-22); build-apk.sh refuses any other AAR and checks the
// APK/AAB carries its build id; plugins/with-pinned-maplibre.js refuses a production Android config without it

// (T1003) R8 is on for every release build, production included (plugins/with-r8.js); its one escape, R8 off for a
// test-bed comparison build (CANIFISHTHIS_NO_R8="<reason>"), is never a production build
if (production && require("./plugins/with-r8").r8OffReason() !== null) {
  throw new Error("app.config.js: CANIFISHTHIS_NO_R8 (R8 off) is for a test-bed comparison build only; a production build has R8 on (T1003)");
}

// (T420) with MLN_LOCAL_MAVEN set, MapLibre's own plugin is told the local SDK version (with-local-maplibre.js adds the repo)
// (a Mapbox build links no MapLibre: its repo is not read)
const localMaplibre = !mapbox && process.env.MLN_LOCAL_MAVEN ? require("./plugins/with-local-maplibre").localVersion(process.env.MLN_LOCAL_MAVEN) : null;
// (T1326) every iPhone build carries the pinned MapLibre iOS release (app/tools/maplibre-ios/pin.env), whatever the
// platform being configured: the binding's ios.nativeVersion becomes the Podfile's $MLRN_NATIVE_VERSION (its own 6.31.0 otherwise)
const iosPin = Object.fromEntries(readFileSync(join(__dirname, "../../tools/maplibre-ios/pin.env"), "utf8").split("\n")
  .map((l) => /^([A-Z_]+)=(\S+)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]));
if (!iosPin.MLN_IOS_VERSION) throw new Error("app.config.js: app/tools/maplibre-ios/pin.env names no MLN_IOS_VERSION");
const withLocalMaplibreVersion = (plugins) => plugins.map((p) =>
  Array.isArray(p) && p[0] === "@maplibre/maplibre-react-native"
    ? [p[0], { ...p[1], ios: { ...p[1]?.ios, nativeVersion: iosPin.MLN_IOS_VERSION },
        ...(localMaplibre ? { android: { ...p[1]?.android, nativeVersion: localMaplibre } } : {}) }] : p);

// (T739) No Android push (owner 2026-11-16 12:08, on Firebase: "we dont want this right now"): no `google-services.json`,
// no Firebase config here; push is iPhone only (APNs, `src/pushToken.ios.ts`).

module.exports = ({ config }) => ({
  ...config,
  // the adaptive icon's solid background: the icon's own ground (the splash below keeps the boot screen's `color.ui.card`)
  ios: { ...config.ios, infoPlist: { ...config.ios?.infoPlist, LSApplicationQueriesSchemes: mapApps.ios.map((a) => a.scheme) } },
  android: { ...config.android, adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: iconGround } },
  plugins: [
    ...(mapbox ? withMapboxInstead(config.plugins ?? []) : withLocalMaplibreVersion(config.plugins ?? [])),
    ["expo-splash-screen", {
      backgroundColor: ground("light"),
      image: "./assets/splash/splash-light.png",
      imageWidth: 192,
      resizeMode: "contain",
      dark: { backgroundColor: ground("dark"), image: "./assets/splash/splash-dark.png" },
    }],
    // (T420, T978) set by build-apk.sh / session.sh for every Android build (the pinned upstream repo); unset (a bare
    // `expo prebuild`, `pnpm android`, an EAS build), the binding's stock MapLibre from Maven Central …
    // (T1155) a Mapbox build has none of MapLibre's plugins: instead, cleartext to the app's own tile server on the
    // loopback only, and the telemetry opt-out key (plugins/with-mapbox-trial.js)
    ...(mapbox ? ["./plugins/with-mapbox-trial"] : [
      ...(process.env.MLN_LOCAL_MAVEN ? ["./plugins/with-local-maplibre"] : []),
      // … which an Android PRODUCTION config now refuses, naming the fix, and any other Android config warns about
      // (T978 review: "every Android build uses the pinned build"); an Android mod, so the iPhone build never meets it
      ["./plugins/with-pinned-maplibre", { production }],
    ]),
  ],
});
