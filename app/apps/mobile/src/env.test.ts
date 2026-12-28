/** (T232) The environment a build reads, resolved from its build variables, platform and development switch. */
import { describe, expect, it } from "vitest";
import { endpointsFor, envOfOrigin, ORIGINS, resolveChannel, resolveEnv } from "./env";

const STAGING = "https://data-staging.canifishthis.ca";

describe("resolveEnv", () => {
  it("unset: the web is local, a phone is staging — never production by default", () => {
    expect(resolveEnv({ web: true, switchable: false })).toEqual(
      { env: "local", built: "local", origin: ORIGINS.local, switchable: false });
    expect(resolveEnv({ web: false, switchable: true })).toEqual(
      { env: "staging", built: "staging", origin: STAGING, switchable: true });
  });

  it("EXPO_PUBLIC_APP_ENV picks the environment; production is used only when named", () => {
    expect(resolveEnv({ web: true, appEnv: "staging", switchable: false }).origin).toBe(STAGING);
    expect(resolveEnv({ web: false, appEnv: " production ", switchable: false })).toEqual(
      { env: "production", built: "production", origin: "https://data.canifishthis.ca", switchable: false });
  });

  it("a misspelt environment fails at start instead of reading some other data", () => {
    expect(() => resolveEnv({ web: false, appEnv: "stage", switchable: false }))
      .toThrow('EXPO_PUBLIC_APP_ENV="stage" is not one of local, staging, production');
  });

  it("EXPO_PUBLIC_DATA_BASE: a known origin names its environment; any other is the build's own origin", () => {
    expect(resolveEnv({ web: true, dataBase: `${STAGING}/`, switchable: false }))
      .toEqual({ env: "staging", built: "staging", origin: STAGING, switchable: false });
    expect(resolveEnv({ web: false, appEnv: "local", dataBase: "http://192.168.1.20:39217/", switchable: false }).origin)
      .toBe("http://192.168.1.20:39217");
  });

  it("the development switch wins only in a switchable build, and switching away leaves the build's base behind", () => {
    const lan = { web: false, appEnv: "local", dataBase: "http://192.168.1.20:39217", override: "staging" };
    expect(resolveEnv({ ...lan, switchable: false })).toMatchObject({ env: "local", origin: "http://192.168.1.20:39217" });
    expect(resolveEnv({ ...lan, switchable: true })).toEqual(
      { env: "staging", built: "local", origin: STAGING, switchable: true });
    // back to the build's own environment: its explicit base again
    expect(resolveEnv({ ...lan, override: "local", switchable: true }).origin).toBe("http://192.168.1.20:39217");
    // a stored value that is no environment (an older build's, a corrupt file) is ignored
    expect(resolveEnv({ web: false, override: "qa", switchable: true }).env).toBe("staging");
  });

  it("envOfOrigin knows the three origins, slash or not", () => {
    expect([envOfOrigin(`${STAGING}/`), envOfOrigin(ORIGINS.production), envOfOrigin("https://x.test"), envOfOrigin("")])
      .toEqual(["staging", "production", null, null]);
  });
});

describe("endpointsFor", () => {
  it("hangs every URL the app reads off one origin", () => {
    const e = endpointsFor(STAGING);
    expect([e.manifest, e.release, e.tiles.atlas, e.feed, e.dfoFeed, e.inSeason, e.stocking, e.charts, e.sqlWasm]).toEqual([
      `${STAGING}/release/manifest.json`, `${STAGING}/release/`, `${STAGING}/atlas.pmtiles`, `${STAGING}/feeds/live`,
      `${STAGING}/feeds/dfo`, `${STAGING}/feeds/inseason`, `${STAGING}/feeds/stocking`, `${STAGING}/charts`, `${STAGING}/`]);
  });
});

describe("(T251) the update channel", () => {
  it("test moves only what the update service checks under test/; the release files and feed folders stay live", () => {
    const live = endpointsFor(STAGING), test = endpointsFor(STAGING, "test");
    expect([test.manifest, test.checks.gauges, test.checks.dfo, test.checks.inseason]).toEqual([
      `${STAGING}/test/release/manifest.json`, `${STAGING}/test/feeds/live/index.json`,
      `${STAGING}/test/feeds/dfo/index.json`, `${STAGING}/test/feeds/inseason/index.json`]);
    expect([test.release, test.feed, test.dfoFeed, test.inSeason, test.tiles.atlas])
      .toEqual([live.release, live.feed, live.dfoFeed, live.inSeason, live.tiles.atlas]);
    expect(live.checks.gauges).toBe(`${STAGING}/feeds/live/index.json`);
  });
  it("named by the build, switched in a switchable build only; a typo throws", () => {
    expect(resolveChannel({ switchable: false })).toBe("live");
    expect(resolveChannel({ named: "test", switchable: false })).toBe("test");
    expect(resolveChannel({ named: "test", switchable: false, override: "live" })).toBe("test");
    expect(resolveChannel({ switchable: true, override: "test" })).toBe("test");
    expect(resolveChannel({ switchable: true, override: "qa" })).toBe("live");
    expect(() => resolveChannel({ named: "tset", switchable: false })).toThrow();
  });
});

describe("one switch (T404): every environment's hosts are its own", () => {
  it("no environment reads, reports or crashes to another's host", async () => {
    const { REPORT_URLS } = await import("./env");
    const host = (u: string) => new URL(u).host;
    expect(host(ORIGINS.production)).toBe("data.canifishthis.ca");
    expect(host(REPORT_URLS.production ?? "")).toBe("feeds.canifishthis.ca");
    for (const u of [ORIGINS.production, REPORT_URLS.production ?? ""]) expect(u).not.toMatch(/staging|localhost/);
    for (const u of [ORIGINS.staging, REPORT_URLS.staging ?? ""]) expect(u).toMatch(/staging/);
    // every URL the app reads hangs off the one origin
    const e = endpointsFor(ORIGINS.production);
    const urls = [e.manifest, e.release, e.feed, e.hydat, e.dfoFeed, e.inSeason, e.stocking, e.alertFeed, e.sqlWasm,
                  ...Object.values(e.tiles), ...Object.values(e.checks)];
    expect(urls.filter((u) => !u.startsWith(`${ORIGINS.production}/`))).toEqual([]);
  });
});

describe("pushUrlFor (T739)", () => {
  it("is the report worker's /push (staging's, production's, a test bed's stub); none without a report address", async () => {
    const { pushUrlFor, reportUrlFor } = await import("./env");
    expect(pushUrlFor(reportUrlFor("staging"))).toBe("https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/push");
    expect(pushUrlFor(reportUrlFor("production"))).toBe("https://feeds.canifishthis.ca/push");
    expect(pushUrlFor(reportUrlFor("staging", "http://127.0.0.1:39257/report"))).toBe("http://127.0.0.1:39257/push");
    expect(pushUrlFor(reportUrlFor("production", "off"))).toBeNull();
  });
});

describe("mapGuardUrlFor (T1386)", () => {
  it("is the report worker's /map/start; none without a report address", async () => {
    const { mapGuardUrlFor, reportUrlFor } = await import("./env");
    expect(mapGuardUrlFor(reportUrlFor("staging"))).toBe("https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/map/start");
    expect(mapGuardUrlFor(reportUrlFor("production"))).toBe("https://feeds.canifishthis.ca/map/start");
    expect(mapGuardUrlFor(reportUrlFor("production", "off"))).toBeNull();
  });
});

describe("crashUrlFor (T242)", () => {
  it("is the report worker's /crash; none where there is no report address; the override wins", async () => {
    const { crashUrlFor, reportUrlFor } = await import("./env");
    expect(crashUrlFor(reportUrlFor("staging"))).toBe("https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/crash");
    // (T404) production reports and crashes go to the production feeds worker, never staging's
    expect(crashUrlFor(reportUrlFor("production"))).toBe("https://feeds.canifishthis.ca/crash");
    expect(crashUrlFor(reportUrlFor("production", "off"))).toBeNull();
    expect(crashUrlFor("https://x.example/report", "off")).toBeNull();
    expect(crashUrlFor(null, "https://y.example/c")).toBe("https://y.example/c");
  });
});
