// @vitest-environment node
/**
 * (T1154 L4) ONE MAP ENGINE PER BUILD, AND THE DEFAULT BUILD IS TODAY'S. The resolved Expo config (`app.config.js` over
 * `app.json`, as Expo hands it in) is pinned here as it was BEFORE the engine switch existed (taken again from main on
 * 2026-12-03): every plugin, in order, with its options, and everything else passed through from app.json. Each case
 * evaluates the config in a fresh Node process that sees only the variables the case sets (app.config.js reads them when
 * it loads), so nothing of the caller's environment decides the answer. No prebuild runs: the config's mods are not applied here (`r8-config.test.ts` runs
 * the one Android mod that matters to MapLibre, `with-pinned-maplibre`).
 *
 * (T1155) THE MAPBOX TRIAL'S BUILD: its plugins (the rest of the config today's), its refusals (production, no token, a
 * token that is not one public token), the token's two sources (never in a process's output; each case has a home of its
 * own, never the Mac's), Metro's engine folder, and autolinking's one SDK.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS, read by Expo's and Metro's configs (no types)
import engines from "../apps/mobile/map-engine.js";
// @ts-expect-error -- plain CommonJS config plugin (no types)
import trial from "../apps/mobile/plugins/with-mapbox-trial.js";
import mapApps from "../packages/core/src/mapApps.json";

const APP = resolve(__dirname, "..");
const MOBILE = resolve(APP, "apps/mobile");
const read = (p: string) => readFileSync(resolve(APP, p), "utf8");
const appJson = JSON.parse(read("apps/mobile/app.json")).expo;

/** What a process needs to run at all; nothing else of the caller's environment reaches the config (r8-config.test.ts). */
const RUNS_A_PROCESS = ["PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "USER", "SHELL"];
function inNode(script: string, extra: Record<string, string>) {
  const env: NodeJS.ProcessEnv = {};
  for (const k of RUNS_A_PROCESS) if (process.env[k] !== undefined) env[k] = process.env[k];
  Object.assign(env, extra);
  return spawnSync(process.execPath, ["-e", script], { cwd: MOBILE, env, encoding: "utf8" });
}
const CONFIG = "process.stdout.write(JSON.stringify(require('./app.config.js')({ config: require('./app.json').expo })))";
function resolvedConfig(extra: Record<string, string>) {
  const r = inNode(CONFIG, extra);
  expect(r.stderr).toBe("");
  expect(r.status).toBe(0);
  return JSON.parse(r.stdout);
}

/** the pinned MapLibre's version (app/tools/maplibre-android/pin.env) and a stand-in of its local maven repo */
const PINNED = /^MLN_VERSION=(\S+)$/m.exec(read("tools/maplibre-android/pin.env"))![1]!;
/** the pinned MapLibre iOS release (app/tools/maplibre-ios/pin.env, T1326): every config hands it to the binding */
const IOS_PINNED = /^MLN_IOS_VERSION=(\S+)$/m.exec(read("tools/maplibre-ios/pin.env"))![1]!;
const scratch: string[] = [];
afterAll(() => { for (const d of scratch) rmSync(d, { recursive: true, force: true }); });
function repoOf(version: string) {
  const repo = mkdtempSync(join(tmpdir(), "t1154-m2-"));
  scratch.push(repo);
  const dir = join(repo, "org", "maplibre", "gl", "android-sdk-vulkan", version);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `android-sdk-vulkan-${version}.aar`), "");
  return repo;
}

/** the splash ground per theme and the launcher icon's ground, read where app.config.js reads them */
const ground = (theme: string) => JSON.parse(read(`packages/map/style/themes/${theme}.json`)).values["color.ui.card"];
const iconGround = read("apps/mobile/assets/icon/icon-ground.txt").trim();
/** app.json's own entry for a plugin (undefined when app.json does not list it, which fails the comparison) */
const listed = (name: string) => appJson.plugins.find((p: unknown) => (Array.isArray(p) ? p[0] : p) === name);

/** TODAY'S RESOLVED CONFIG (taken before T1154 L4): app.json, the icon's ground, and this plugin list in this order. */
function today({ production, local }: { production: boolean; local: string | null }) {
  return {
    ...appJson,
    ios: { ...appJson.ios, infoPlist: { LSApplicationQueriesSchemes: mapApps.ios.map((a: { scheme: string }) => a.scheme) } },
    android: { ...appJson.android, adaptiveIcon: { ...appJson.android.adaptiveIcon, backgroundColor: iconGround } },
    plugins: [
      listed("expo-image-picker"),
      listed("expo-location"),
      ["@maplibre/maplibre-react-native", {
        android: { nativeVariant: "vulkan", ...(local ? { nativeVersion: local } : {}) }, ios: { nativeVersion: IOS_PINNED },
      }],
      listed("expo-notifications"),
      "expo-background-task",
      "./plugins/with-upload-signing",
      "./plugins/with-r8",
      "./plugins/with-gradle-memory",
      "./plugins/with-backup-rules",
      "./plugins/with-optional-portrait",
      "./plugins/with-map-queries",
      ["expo-splash-screen", {
        backgroundColor: ground("light"), image: "./assets/splash/splash-light.png", imageWidth: 192, resizeMode: "contain",
        dark: { backgroundColor: ground("dark"), image: "./assets/splash/splash-dark.png" },
      }],
      ...(local ? ["./plugins/with-local-maplibre"] : []),
      ["./plugins/with-pinned-maplibre", { production }],
    ],
  };
}

describe("the resolved Expo config is today's", () => {
  const CONTACT = { EXPO_PUBLIC_CONTACT: "support@canifishthis.ca" };
  it("a bare config (`pnpm android`, a bare prebuild): no local MapLibre, not production", () => {
    expect(resolvedConfig({})).toEqual(today({ production: false, local: null }));
  });
  it("a test-bed / staging Android config: the pinned local MapLibre handed to the binding's plugin", () => {
    expect(resolvedConfig({ MLN_LOCAL_MAVEN: repoOf(PINNED) })).toEqual(today({ production: false, local: PINNED }));
  });
  it("a production MapLibre config (build-apk.sh switched back): the contact, the pinned local MapLibre", () => {
    expect(resolvedConfig({ ...CONTACT, EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_MAP_ENGINE: "maplibre", MLN_LOCAL_MAVEN: repoOf(PINNED) }))
      .toEqual(today({ production: true, local: PINNED }));
  });
  it("an EAS production profile switched back to MapLibre: production, no local MapLibre", () => {
    expect(resolvedConfig({ ...CONTACT, EAS_BUILD_PROFILE: "production", EXPO_PUBLIC_MAP_ENGINE: "maplibre" }))
      .toEqual(today({ production: true, local: null }));
  });
  it("the default engine named outright (EXPO_PUBLIC_MAP_ENGINE=maplibre) is the same config", () => {
    expect(engines.DEFAULT_MAP_ENGINE).toBe("maplibre");
    expect(resolvedConfig({ EXPO_PUBLIC_MAP_ENGINE: "maplibre" })).toEqual(today({ production: false, local: null }));
    expect(resolvedConfig({ EXPO_PUBLIC_MAP_ENGINE: "maplibre", MLN_LOCAL_MAVEN: repoOf(PINNED) }))
      .toEqual(today({ production: false, local: PINNED }));
  });
});

describe("EXPO_PUBLIC_MAP_ENGINE: one engine per build, an unknown one fails by name (W46)", () => {
  const refusal = (value: string) => `Error: EXPO_PUBLIC_MAP_ENGINE="${value}" is not a map engine of this app; the engines `
    + `are: ${engines.MAP_ENGINES.join(", ")} (app/apps/mobile/map-engine.js, T1154)`;
  it("unset is the default engine; each engine this app has is itself", () => {
    expect(engines.mapEngine({})).toBe(engines.DEFAULT_MAP_ENGINE);
    expect(engines.MAP_ENGINES).toContain(engines.DEFAULT_MAP_ENGINE);
    for (const e of engines.MAP_ENGINES) expect(engines.mapEngine({ EXPO_PUBLIC_MAP_ENGINE: e })).toBe(e);
  });
  it.each(["nope", "", "MapLibre", " maplibre"])("%j is refused, never read as maplibre", (value) => {
    expect(() => engines.mapEngine({ EXPO_PUBLIC_MAP_ENGINE: value })).toThrow(refusal(value).slice("Error: ".length));
  });
  it("the Expo config stops on it, naming the value and the engines", () => {
    const r = inNode(CONFIG, { EXPO_PUBLIC_MAP_ENGINE: "nope" });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(`\n${refusal("nope")}\n`);
  });
  it("Metro's config stops on it (every bundle: web, Android, iOS), naming the value and the engines", () => {
    const r = inNode("require('./metro.config.js')", { EXPO_PUBLIC_MAP_ENGINE: "nope" });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(`\n${refusal("nope")}\n`);
  });
});

// ---- (T1155) the Mapbox trial's build: its plugins, its refusals, its token, its folder ----------------------------
/** A home of its own for each case, never the Mac's (which may hold the real token): `token` written as the file holds it. */
function homeWith(token: string | null) {
  const home = mkdtempSync(join(tmpdir(), "t1155-home-"));
  scratch.push(home);
  if (token !== null) {
    mkdirSync(join(home, ".canifishthis"), { recursive: true });
    writeFileSync(join(home, ".canifishthis", "mapbox-token"), token);
  }
  return home;
}
/** A made-up public token: what the build must carry and never print. */
const TOKEN = "pk.T1155-test-token-never-printed";
const MAPBOX = { EXPO_PUBLIC_MAP_ENGINE: "mapbox" };

/** TODAY'S PLUGINS with the MapLibre binding's entry, in its place, as the Mapbox binding's, and MapLibre's own plugins gone. */
function mapboxPlugins() {
  const plugins = today({ production: false, local: null }).plugins
    .map((p) => (Array.isArray(p) && p[0] === "@maplibre/maplibre-react-native" ? ["@rnmapbox/maps", { RNMapboxMapsVersion: "11.33.0" }] : p))
    .filter((p) => !(Array.isArray(p) && p[0] === "./plugins/with-pinned-maplibre"));
  return [...plugins, "./plugins/with-mapbox-trial"];
}

describe("(T1155) a Mapbox build's config", () => {
  it("is an engine of this app", () => {
    expect(engines.MAP_ENGINES).toEqual(["maplibre", "mapbox"]);
  });
  it("swaps MapLibre's binding plugin for Mapbox's (Maps SDK 11.33.0) and drops MapLibre's own; the rest is today's", () => {
    const home = homeWith(`${TOKEN}\n`);
    expect(resolvedConfig({ ...MAPBOX, HOME: home })).toEqual({ ...today({ production: false, local: null }), plugins: mapboxPlugins() });
    // a local MapLibre repo in the environment (build-apk.sh sets one) is not MapLibre's to use here: no MapLibre is linked
    expect(resolvedConfig({ ...MAPBOX, HOME: home, MLN_LOCAL_MAVEN: repoOf(PINNED) }).plugins).toEqual(mapboxPlugins());
  });
  const PRODUCTION = [
    ["the app's production environment", { EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_CONTACT: "support@canifishthis.ca" }],
    ["the EAS production profile", { EAS_BUILD_PROFILE: "production", EXPO_PUBLIC_CONTACT: "support@canifishthis.ca" }],
  ] as const;
  it.each(PRODUCTION)("(T1411) is made for production (%s): Mapbox is the release's engine", (_name, env) => {
    const home = homeWith(TOKEN);
    expect(resolvedConfig({ ...MAPBOX, ...env, HOME: home })).toEqual({ ...today({ production: true, local: null }), plugins: mapboxPlugins() });
  });
  it.each(PRODUCTION)("(T1411) a production config that names no engine is refused (%s): never MapLibre without a word", (_name, env) => {
    const r = inNode(CONFIG, { ...env, HOME: homeWith(TOKEN) });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("app.config.js: a production build names its map engine: EXPO_PUBLIC_MAP_ENGINE=mapbox (the "
      + "release's, map-engine.js RELEASE_MAP_ENGINE) or maplibre (the switch back)");
  });
  it("(T1411) the release builds' engine is Mapbox; a build that names one keeps it, an unknown one fails by name", () => {
    expect(engines.RELEASE_MAP_ENGINE).toBe("mapbox");
    expect(engines.releaseEngine({})).toBe("mapbox");
    expect(engines.releaseEngine({ EXPO_PUBLIC_MAP_ENGINE: "" })).toBe("mapbox");
    expect(engines.releaseEngine({ EXPO_PUBLIC_MAP_ENGINE: "maplibre" })).toBe("maplibre");
    expect(() => engines.releaseEngine({ EXPO_PUBLIC_MAP_ENGINE: "nope" })).toThrow('EXPO_PUBLIC_MAP_ENGINE="nope" is not a map engine');
    // the release's eas.json profile names it too (a production config must)
    const eas = JSON.parse(readFileSync(join(APP, "apps/mobile/eas.json"), "utf8"));
    expect(eas.build.production.env.EXPO_PUBLIC_MAP_ENGINE).toBe(engines.RELEASE_MAP_ENGINE);
  });
});

describe("(T1155) the Mapbox token: the environment, else ~/.canifishthis/mapbox-token, never printed", () => {
  /**
   * The CLI's one process (T1155 review): `expo start` / `run:android` evaluates app.config.js (which reads the token)
   * and runs Metro, whose Expo serializer copies EVERY `EXPO_PUBLIC_*` variable into a development bundle. After the
   * config and Metro's config are loaded in one process, no `EXPO_PUBLIC_*` variable may hold the token.
   */
  const METRO = "require('./app.config.js')({ config: require('./app.json').expo }); require('./metro.config.js');"
    + `const leak = Object.keys(process.env).filter((k) => k.startsWith('EXPO_PUBLIC_') && (process.env[k] || '').includes(${JSON.stringify(TOKEN.slice(3))}));`
    + "process.stdout.write(leak.length ? 'leak ' + leak.join(',') : 'unread')";
  const neverPrinted = (r: { stdout: string; stderr: string }) => {
    expect(r.stdout).not.toContain(TOKEN.slice(3));
    expect(r.stderr).not.toContain(TOKEN.slice(3));
  };
  it("from the file (the token alone, one line): the config is made; Metro never reads it (no token in the bundle)", () => {
    const home = homeWith(`${TOKEN}\n`);
    const c = inNode(CONFIG, { ...MAPBOX, HOME: home });
    expect(c.status).toBe(0);
    neverPrinted(c);
    expect(engines.mapboxToken({}, home)).toBe(TOKEN);
    const m = inNode(METRO, { ...MAPBOX, HOME: home });
    expect([m.status, m.stdout, m.stderr]).toEqual([0, "unread", ""]);
  });
  it("from the environment, which wins over the file; its name is not EXPO_PUBLIC_ (Expo would bundle it), never written back", () => {
    const home = homeWith("pk.the-file-token-not-taken");
    const env: Record<string, string> = { [engines.TOKEN_VAR]: ` ${TOKEN} ` };
    expect(engines.mapboxToken(env, home)).toBe(TOKEN);
    expect(env).toEqual({ [engines.TOKEN_VAR]: ` ${TOKEN} ` });
    expect(engines.mapboxToken({}, homeWith(`${TOKEN}\n`))).toBe(TOKEN);
    expect(engines.TOKEN_VAR).toBe("MAPBOX_PUBLIC_TOKEN");
  });
  it("neither: the config STOPS, naming both places (W46)", () => {
    const home = homeWith(null);
    const why = `a Mapbox build (EXPO_PUBLIC_MAP_ENGINE=mapbox) needs the trial's public token: set ${engines.TOKEN_VAR} or write it `
      + `to ${join(home, ".canifishthis", "mapbox-token")} (the token alone, one line; T1155's token plan)`;
    const r = inNode(CONFIG, { ...MAPBOX, HOME: home });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(`\nError: ${why}\n`);
  });
  it.each([
    ["empty", "\n", "is empty"],
    ["two lines", `${TOKEN}\n${TOKEN}\n`, "is not one line"],
    ["a secret token", "sk.T1155-secret-never-printed", 'is not a public token ("pk.")'],
  ])("refuses a token file that is %s, without printing it", (_name, file, says) => {
    const r = inNode(CONFIG, { ...MAPBOX, HOME: homeWith(file) });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(says);
    neverPrinted(r);
    expect(r.stderr).not.toContain("secret-never-printed");
  });
  it("a MapLibre build reads no token and needs none", () => {
    const r = inNode(METRO, { HOME: homeWith(null) });
    expect([r.status, r.stdout, r.stderr]).toEqual([0, "unread", ""]);
  });
});

describe("(T1155) one engine per build: Metro's folder and autolinking's SDK", () => {
  const GATEWAY = resolve(APP, "packages/map/src/native/engine.ts");
  /** The resolver's answer for one request: what it asked the context's own resolver for. */
  const IMAGERY_GATEWAY = resolve(APP, "packages/core/src/engine-imagery/index.ts");
  const ask = (engine: string, origin: string, name: string, platform = "android") => {
    const asked: string[] = [];
    const ctx = { originModulePath: origin, resolveRequest: (_c: unknown, n: string) => { asked.push(n); return { type: "sourceFile", filePath: n }; } };
    engines.engineResolver(engine, APP)(ctx, name, platform);
    return asked;
  };
  it("(T1411) the gateways exist, each with its default engine's file; a phone bundle of Mapbox gets Mapbox's imagery, the web never", () => {
    for (const g of engines.ENGINE_GATEWAYS) expect(readFileSync(resolve(APP, g), "utf8")).toContain('from "./maplibre"');
    expect(ask("mapbox", IMAGERY_GATEWAY, "./maplibre")).toEqual(["./mapbox"]);
    expect(ask("mapbox", IMAGERY_GATEWAY, "./maplibre", "ios")).toEqual(["./mapbox"]);
    expect(ask("mapbox", IMAGERY_GATEWAY, "./maplibre", "web")).toEqual(["./maplibre"]);
    expect(ask("mapbox", GATEWAY, "./maplibre", "web")).toEqual(["./maplibre"]);
    expect(ask("maplibre", IMAGERY_GATEWAY, "./maplibre")).toEqual(["./maplibre"]);
  });
  it("a Mapbox build's Metro sends native/engine.ts's ./maplibre to ./mapbox, and only that request from only that file", () => {
    expect(ask("mapbox", GATEWAY, "./maplibre")).toEqual(["./mapbox"]);
    expect(ask("mapbox", GATEWAY, "../tile-hold")).toEqual(["../tile-hold"]);
    expect(ask("mapbox", resolve(APP, "packages/map/src/Map.native.tsx"), "./maplibre")).toEqual(["./maplibre"]);
    expect(ask("mapbox", resolve(APP, "packages/map/src/native/maplibre/index.ts"), "./maplibre")).toEqual(["./maplibre"]);
  });
  it("a MapLibre build redirects nothing, and its Metro config sets no resolver of its own (today's)", () => {
    expect(ask("maplibre", GATEWAY, "./maplibre")).toEqual(["./maplibre"]);
    const probe = "process.stdout.write(typeof require('./metro.config.js').resolver.resolveRequest)";
    expect(inNode(probe, { HOME: homeWith(null) }).stdout).toBe("object");     // null: Metro's own
    expect(inNode(probe, { ...MAPBOX, HOME: homeWith(TOKEN) }).stdout).toBe("function");
  });
  it("autolinking links the build's engine's SDK only (react-native.config.js), both platforms", () => {
    const deps = (env: Record<string, string>) => {
      const r = inNode("process.stdout.write(JSON.stringify(require('./react-native.config.js')))", env);
      expect([r.status, r.stderr]).toEqual([0, ""]);
      return JSON.parse(r.stdout);
    };
    const off = { platforms: { android: null, ios: null } };
    expect(deps({})).toEqual({ dependencies: { "@rnmapbox/maps": off } });
    expect(deps({ EXPO_PUBLIC_MAP_ENGINE: "maplibre" })).toEqual({ dependencies: { "@rnmapbox/maps": off } });
    expect(deps(MAPBOX)).toEqual({ dependencies: { "@maplibre/maplibre-react-native": off } });
    const bad = inNode("require('./react-native.config.js')", { EXPO_PUBLIC_MAP_ENGINE: "nope" });
    expect(bad.status).toBe(1);
  });
});

describe("(T1155) plugins/with-mapbox-trial: cleartext to the loopback only, ATS as today, the telemetry key", () => {
  it("a release build: https everywhere, cleartext only to 127.0.0.1 (no subdomains), system trust anchors", () => {
    const xml: string = trial.releaseSecurityConfig();
    expect(xml).toContain('<base-config cleartextTrafficPermitted="false">');
    expect(xml).toContain('<certificates src="system" />');
    expect([...xml.matchAll(/cleartextTrafficPermitted="true"/g)].length).toBe(1);
    expect(xml).toContain('<domain-config cleartextTrafficPermitted="true">\n    <domain includeSubdomains="false">127.0.0.1</domain>');
    expect(xml).not.toContain("localhost");
  });
  it("the manifest names it; one that already names another config is refused", () => {
    const manifest = (nsc?: string) => ({ manifest: { application: [{ $: { "android:name": ".MainApplication",
      ...(nsc ? { "android:networkSecurityConfig": nsc } : {}) } }] } });
    expect(trial.setManifest(manifest()).manifest.application[0].$["android:networkSecurityConfig"]).toBe("@xml/network_security_config");
    expect(() => trial.setManifest(manifest("@xml/other"))).toThrow("one owner of the network security config (T1155)");
  });
  it("iOS: arbitrary loads off, local networking on, the in-app opt-out key, the token; the rest of the plist kept", () => {
    expect(trial.setInfoPlist({ CFBundleName: "x", NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } }, TOKEN)).toEqual({
      CFBundleName: "x", MGLMapboxMetricsEnabledSettingShownInApp: true, MBXAccessToken: TOKEN,
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true } });
  });
  it("Android: the token as Mapbox's own string resource, mapbox_access_token, XML-escaped", () => {
    expect(trial.tokenResource(TOKEN)).toContain(
      `<string name="mapbox_access_token" translatable="false" tools:ignore="UnusedResources">${TOKEN}</string>`);
    expect(trial.tokenResource("pk.a&b<c")).toContain(">pk.a&amp;b&lt;c</string>");
  });
  it("the plugin writes the token into the native project at prebuild, read by mapboxToken (never the Expo config)", () => {
    const src = readFileSync(resolve(APP, "apps/mobile/plugins/with-mapbox-trial.js"), "utf8");
    expect(src).toMatch(/"app\/src\/main\/res\/values"[\s\S]*"mapbox_access_token\.xml"\), tokenResource\(mapboxToken\(\)\)\)/);
    expect(src).toMatch(/setInfoPlist\(c\.modResults, mapboxToken\(\)\)/);
  });
});
