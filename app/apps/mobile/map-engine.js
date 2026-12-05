/**
 * (T1154) THE PHONE MAP'S ENGINE, ONE PER BUILD: `EXPO_PUBLIC_MAP_ENGINE`, unset = `maplibre`. The engines are named
 * HERE and nowhere else (`MAP_ENGINES`), each a folder `packages/map/src/native/<engine>/`. Read by:
 *   - app.config.js, when Expo evaluates the config (`expo config`, a prebuild, an EAS build);
 *   - metro.config.js, when Metro starts (every bundle: web, Android, iOS): it also picks the engine's folder;
 *   - react-native.config.js, when autolinking runs (Gradle's settings, the Podfile): only this engine's SDK is linked.
 * A value that names no engine FAILS each of them with the same message (AGENTS W46: never a fallback to maplibre).
 * Plain CommonJS: Expo's and Metro's configs are loaded by Node before any TypeScript exists.
 *
 * (T1411, owner 2026-12-04: "the go nogo was decided we are doing mapbox on app") THE RELEASE BUILDS' ENGINE is
 * `RELEASE_MAP_ENGINE` (Mapbox): the store and staging build scripts (deploy/staging/build-apk.sh,
 * build-ios-testflight.sh) export it unless the build names another, and a production config must name its engine.
 * Switching the phones back to MapLibre is this one value (or EXPO_PUBLIC_MAP_ENGINE=maplibre on one build). A build
 * that names none (`pnpm android`, the test bed, CI's bundles) stays MapLibre: no Mapbox monthly user is spent by a test.
 *
 * (T1155) MAPBOX (`mapbox`). Its build needs the public token (`mapboxToken`), which
 * prebuild writes into the generated native project, where the SDK reads it (`plugins/with-mapbox-trial.js`): it is
 * never printed, never put in the Expo config (Expo embeds that config in the app), never in the JS bundle, never
 * committed (android/ and ios/ are generated).
 */
const { readFileSync, existsSync, realpathSync } = require("node:fs");
const { homedir } = require("node:os");
const { join, resolve } = require("node:path");

/** The phone map's engines. */
const MAP_ENGINES = ["maplibre", "mapbox"];
/** The engine of a build that names none. */
const DEFAULT_MAP_ENGINE = "maplibre";
/** (T1411) The engine the release builds use (the build scripts export it; MapLibre stays the web's and the switch-back). */
const RELEASE_MAP_ENGINE = "mapbox";
/** Each engine's map SDK: the one package autolinking links for it (`react-native.config.js`). */
const ENGINE_SDK = { maplibre: "@maplibre/maplibre-react-native", mapbox: "@rnmapbox/maps" };

/** The build's engine from its environment; an engine this app does not have throws, named. */
function mapEngine(env = process.env) {
  const value = env.EXPO_PUBLIC_MAP_ENGINE;
  if (value === undefined) return DEFAULT_MAP_ENGINE;
  if (!MAP_ENGINES.includes(value)) {
    throw new Error(`EXPO_PUBLIC_MAP_ENGINE="${value}" is not a map engine of this app; the engines are: `
      + `${MAP_ENGINES.join(", ")} (app/apps/mobile/map-engine.js, T1154)`);
  }
  return value;
}

/** (T1411) A release build's engine: the one the build names (checked), else `RELEASE_MAP_ENGINE`. */
function releaseEngine(env = process.env) {
  return env.EXPO_PUBLIC_MAP_ENGINE === undefined || env.EXPO_PUBLIC_MAP_ENGINE === "" ? RELEASE_MAP_ENGINE : mapEngine(env);
}

/**
 * (T1155) react-native.config.js's `dependencies`: every OTHER engine's SDK switched off on both platforms, so a build
 * links one map SDK. Expo's autolinking (expo-modules-autolinking 58, `reactNativeConfig/reactNativeConfig.js`)
 * deep-merges the app's `dependencies[<name>]` over the library's own config, and its Android and iOS resolvers return
 * nothing for a platform whose config is `null`: the package is not linked there.
 */
function unlinkedSdks(engine) {
  return Object.fromEntries(Object.entries(ENGINE_SDK).filter(([e]) => e !== engine)
    .map(([, sdk]) => [sdk, { platforms: { android: null, ios: null } }]));
}

/**
 * NOT `EXPO_PUBLIC_*`: Expo copies every `EXPO_PUBLIC_*` variable into a development bundle whether code reads it or
 * not (`@expo/metro-config` environmentVariableSerializerPlugin), so the token would reach the JS (T1155 review).
 */
const TOKEN_VAR = "MAPBOX_PUBLIC_TOKEN";
/** Where the Mac keeps the trial's token (T1155's token plan, beside the store keys): the token alone, one line. */
const tokenFile = (home) => join(home, ".canifishthis", "mapbox-token");

/**
 * (T1155) THE MAPBOX BUILD'S PUBLIC TOKEN: `MAPBOX_PUBLIC_TOKEN` from the environment (CI: the secret of that name), else `~/.canifishthis/mapbox-token`; both missing STOPS the build, named (W46). Only a public
 * token (`pk.`) is taken: a secret one (`sk.`) would ship inside the app. Read by app.config.js (a build without one
 * stops at the config) and by the plugin that writes it into the native project. No message here holds the token, and
 * it is never written back into the environment (where Metro, in the same process, could pass it on).
 */
function mapboxToken(env = process.env, home = homedir()) {
  let raw = env[TOKEN_VAR];
  let from = TOKEN_VAR;
  if (raw === undefined) {
    const file = tokenFile(home);
    if (!existsSync(file)) {
      throw new Error(`a Mapbox build (EXPO_PUBLIC_MAP_ENGINE=mapbox) needs the trial's public token: set ${TOKEN_VAR} `
        + `or write it to ${file} (the token alone, one line; T1155's token plan)`);
    }
    raw = readFileSync(file, "utf8");
    from = file;
  }
  const token = raw.trim();
  if (!token) throw new Error(`the Mapbox token in ${from} is empty (T1155)`);
  if (/\s/.test(token)) throw new Error(`the Mapbox token in ${from} is not one line (T1155: the token alone)`);
  if (!token.startsWith("pk.")) {
    throw new Error(`the Mapbox token in ${from} is not a public token ("pk."): a secret token would ship inside the app `
      + "(T1155)");
  }
  return token;
}

/**
 * (T1155) METRO PICKS THE ENGINE'S FOLDER: the one request `./maplibre` made by a GATEWAY (`ENGINE_GATEWAYS`, the files
 * that name an engine's file) goes to `./<engine>`. Any other request, and that request from any other file, is the
 * upstream resolver's, unchanged; under the default engine nothing is redirected at all. tsc and vitest keep reading
 * `./maplibre`. A WEB bundle is never redirected (T1411): the web map is MapLibre GL whatever the build's engine (it
 * never reaches `native/`, and its imagery stays Esri's).
 */
const ENGINE_GATEWAYS = [
  "packages/map/src/native/engine.ts",            // the phone map's engine folder (T1154)
  "packages/core/src/engine-imagery/index.ts",    // the engine's satellite imagery provider (T1411)
];
function engineResolver(engine, workspaceRoot) {
  const origins = new Set();
  for (const g of ENGINE_GATEWAYS.map((p) => resolve(workspaceRoot, p))) {
    origins.add(g);
    if (existsSync(g)) origins.add(realpathSync(g));
  }
  const target = `./${engine}`;
  return (context, moduleName, platform) => {
    const redirect = engine !== DEFAULT_MAP_ENGINE && platform !== "web" && moduleName === "./maplibre"
      && origins.has(context.originModulePath);
    // Metro's documented chain (and Expo's resolvers after it): the context's own resolver answers
    return context.resolveRequest(context, redirect ? target : moduleName, platform);
  };
}

module.exports = { MAP_ENGINES, DEFAULT_MAP_ENGINE, RELEASE_MAP_ENGINE, ENGINE_GATEWAYS, ENGINE_SDK, TOKEN_VAR, mapEngine,
                   releaseEngine, unlinkedSdks, mapboxToken, engineResolver };
