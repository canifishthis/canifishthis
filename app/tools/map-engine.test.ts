// @vitest-environment node
/**
 * (T1154, T1155, T1433) THE PHONE MAP'S BUILD: ONE ENGINE, MAPBOX, IN EVERY PHONE BUILD. The resolved Expo config
 * (`app.config.js` over `app.json`, as Expo hands it in) is pinned here whole: every plugin, in order, with its options,
 * and everything else passed through from app.json. Each case evaluates the config in a fresh Node process that sees
 * only the variables the case sets, so nothing of the caller's environment decides the answer. No prebuild runs: the
 * config's mods are not applied here.
 *
 * Also: the token's two sources and its refusals (never in a process's output; each case has a home of its own, never
 * the Mac's), Metro with no resolver of its own, no engine switch left anywhere, and the Mapbox plugin.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error -- plain CommonJS, read by the config plugin and the build scripts (no types)
import token from "../apps/mobile/mapbox-token.js";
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

const scratch: string[] = [];
afterAll(() => { for (const d of scratch) rmSync(d, { recursive: true, force: true }); });

/** the splash ground per theme and the launcher icon's ground, read where app.config.js reads them */
const ground = (theme: string) => JSON.parse(read(`packages/map/style/themes/${theme}.json`)).values["color.ui.card"];
const iconGround = read("apps/mobile/assets/icon/icon-ground.txt").trim();
/** app.json's own entry for a plugin (undefined when app.json does not list it, which fails the comparison) */
const listed = (name: string) => appJson.plugins.find((p: unknown) => (Array.isArray(p) ? p[0] : p) === name);

/** THE RESOLVED CONFIG: app.json, the icon's ground, and this plugin list in this order (the Mapbox binding in app.json's place). */
function today() {
  return {
    ...appJson,
    ios: { ...appJson.ios, infoPlist: { LSApplicationQueriesSchemes: mapApps.ios.map((a: { scheme: string }) => a.scheme) } },
    android: { ...appJson.android, adaptiveIcon: { ...appJson.android.adaptiveIcon, backgroundColor: iconGround } },
    plugins: [
      listed("expo-image-picker"),
      listed("expo-location"),
      listed("@rnmapbox/maps"),
      listed("expo-notifications"),
      "expo-background-task",
      "./plugins/with-upload-signing",
      "./plugins/with-r8",
      "./plugins/with-gradle-memory",
      "./plugins/with-image-decoders",
      "./plugins/with-backup-rules",
      "./plugins/with-optional-portrait",
      "./plugins/with-map-queries",
      "./plugins/with-no-foreground-services",
      "./plugins/with-left-to-right",
      "./plugins/with-new-links",
      ["expo-splash-screen", {
        backgroundColor: ground("light"), image: "./assets/splash/splash-light.png", imageWidth: 192, resizeMode: "contain",
        dark: { backgroundColor: ground("dark"), image: "./assets/splash/splash-dark.png" },
      }],
      "./plugins/with-mapbox-trial",
    ],
  };
}

/** A home of its own for each case, never the Mac's (which may hold the real token): `token` written as the file holds it. */
function homeWith(t: string | null) {
  const home = mkdtempSync(join(tmpdir(), "t1155-home-"));
  scratch.push(home);
  if (t !== null) {
    mkdirSync(join(home, ".canifishthis"), { recursive: true });
    writeFileSync(join(home, ".canifishthis", "mapbox-token"), t);
  }
  return home;
}
/** A made-up public token: what the build must carry and never print. */
const TOKEN = "pk.T1155-test-token-never-printed";

describe("(T1433) the resolved Expo config: Mapbox in every phone build", () => {
  const CONTACT = { EXPO_PUBLIC_CONTACT: "support@canifishthis.ca" };
  it("a bare config (`pnpm android`, a bare prebuild, the test bed)", () => {
    expect(resolvedConfig({ HOME: homeWith(TOKEN) })).toEqual(today());
  });
  it.each([
    ["the app's production environment", { ...CONTACT, EXPO_PUBLIC_APP_ENV: "production" }],
    ["the EAS production profile", { ...CONTACT, EAS_BUILD_PROFILE: "production" }],
  ])("a production config (%s) is the same config: no engine to name", (_name, env) => {
    expect(resolvedConfig({ ...env, HOME: homeWith(TOKEN) })).toEqual(today());
  });
  it("an engine named the old way changes nothing: there is no switch to read", () => {
    expect(resolvedConfig({ EXPO_PUBLIC_MAP_ENGINE: "maplibre", HOME: homeWith(TOKEN) })).toEqual(today());
  });
  it("app.json names the Mapbox binding with the Maps SDK it is built with (11.33.0, the binding's own minimum)", () => {
    expect(listed("@rnmapbox/maps")).toEqual(["@rnmapbox/maps", { RNMapboxMapsVersion: "11.33.0" }]);
  });
  it("(T1433) the switch is gone: no map-engine.js, no react-native.config.js, no EXPO_PUBLIC_MAP_ENGINE in eas.json", () => {
    expect([existsSync(join(MOBILE, "map-engine.js")), existsSync(join(MOBILE, "react-native.config.js"))]).toEqual([false, false]);
    expect(read("apps/mobile/eas.json")).not.toContain("EXPO_PUBLIC_MAP_ENGINE");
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
    const c = inNode(CONFIG, { HOME: home });
    expect(c.status).toBe(0);
    neverPrinted(c);
    expect(token.mapboxToken({}, home)).toBe(TOKEN);
    const m = inNode(METRO, { HOME: home });
    expect([m.status, m.stdout, m.stderr]).toEqual([0, "unread", ""]);
  });
  it("from the environment, which wins over the file; its name is not EXPO_PUBLIC_ (Expo would bundle it), never written back", () => {
    const home = homeWith("pk.the-file-token-not-taken");
    const env: Record<string, string> = { [token.TOKEN_VAR]: ` ${TOKEN} ` };
    expect(token.mapboxToken(env, home)).toBe(TOKEN);
    expect(env).toEqual({ [token.TOKEN_VAR]: ` ${TOKEN} ` });
    expect(token.mapboxToken({}, homeWith(`${TOKEN}\n`))).toBe(TOKEN);
    expect(token.TOKEN_VAR).toBe("MAPBOX_PUBLIC_TOKEN");
  });
  /** The token as a prebuild asks for it (`plugins/with-mapbox-trial.js` `mapboxToken()`), in a process of its own. */
  const READ = "require('./mapbox-token.js').mapboxToken()";
  it("neither: the prebuild STOPS, naming both places (W46)", () => {
    const home = homeWith(null);
    const why = `a phone build needs the Mapbox public token: set ${token.TOKEN_VAR} or write it `
      + `to ${join(home, ".canifishthis", "mapbox-token")} (the token alone, one line; T1155's token plan)`;
    const r = inNode(READ, { HOME: home });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(`\nError: ${why}\n`);
  });
  it.each([
    ["empty", "\n", "is empty"],
    ["two lines", `${TOKEN}\n${TOKEN}\n`, "is not one line"],
    ["a secret token", "sk.T1155-secret-never-printed", 'is not a public token ("pk.")'],
  ])("refuses a token file that is %s, without printing it", (_name, file, says) => {
    const r = inNode(READ, { HOME: homeWith(file) });
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(says);
    neverPrinted(r);
    expect(r.stderr).not.toContain("secret-never-printed");
  });
  it("a JS bundle (Metro, the Expo config) reads no token and needs none: only a prebuild writes it", () => {
    const r = inNode(`require('./app.config.js')({ config: require('./app.json').expo }); ${METRO}`, { HOME: homeWith(null) });
    expect([r.status, r.stdout, r.stderr]).toEqual([0, "unread", ""]);
  });
});

describe("(T1433) Metro resolves as it always has: no engine resolver", () => {
  it("its config sets no resolver of its own", () => {
    const probe = "process.stdout.write(typeof require('./metro.config.js').resolver.resolveRequest)";
    expect(inNode(probe, { HOME: homeWith(null) }).stdout).toBe("object");     // null: Metro's own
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
