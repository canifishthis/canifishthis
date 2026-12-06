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

// (T1155, T1433) the phone map is Mapbox in every build (MapLibre stays the web's only, owner 2026-12-05): app.json lists
// the binding's plugin with the Maps SDK it is built with (11.33.0, its own minimum); beside it, what the app project
// needs (plugins/with-mapbox-trial.js, below), which writes the public token into the native project at prebuild, read by
// mapbox-token.js: never into this config, which Expo embeds in the app

// (T1003) R8 is on for every release build, production included (plugins/with-r8.js); its one escape, R8 off for a
// test-bed comparison build (CANIFISHTHIS_NO_R8="<reason>"), is never a production build
if (production && require("./plugins/with-r8").r8OffReason() !== null) {
  throw new Error("app.config.js: CANIFISHTHIS_NO_R8 (R8 off) is for a test-bed comparison build only; a production build has R8 on (T1003)");
}

// (T739) No Android push (owner 2026-11-16 12:08, on Firebase: "we dont want this right now"): no `google-services.json`,
// no Firebase config here; push is iPhone only (APNs, `src/pushToken.ios.ts`).

module.exports = ({ config }) => ({
  ...config,
  // the adaptive icon's solid background: the icon's own ground (the splash below keeps the boot screen's `color.ui.card`)
  ios: { ...config.ios, infoPlist: { ...config.ios?.infoPlist, LSApplicationQueriesSchemes: mapApps.ios.map((a) => a.scheme) } },
  android: { ...config.android, adaptiveIcon: { ...config.android?.adaptiveIcon, backgroundColor: iconGround } },
  plugins: [
    ...(config.plugins ?? []),
    ["expo-splash-screen", {
      backgroundColor: ground("light"),
      image: "./assets/splash/splash-light.png",
      imageWidth: 192,
      resizeMode: "contain",
      dark: { backgroundColor: ground("dark"), image: "./assets/splash/splash-dark.png" },
    }],
    "./plugins/with-mapbox-trial",
  ],
});
