/** (T390, T894) The phone's way to a newer app, per channel: who is asked, and what the button does. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({
  os: "android", opened: [] as string[], loads: 0, offers: [] as unknown[], started: [] as boolean[], starts: true,
  files: new Map<string, unknown>(),
}));
vi.mock("react-native", () => ({ Platform: { get OS() { return phone.os; } } }));
vi.mock("@app/ui-native", () => ({ openLinkShown: async (u: string) => { phone.opened.push(u); } }));
vi.mock("./config", () => ({ ENDPOINTS: { base: "https://data.test" } }));
vi.mock("expo-in-app-updates", () => {
  phone.loads++;
  return { checkForUpdate: async () => phone.offers.shift(), startUpdate: async (now: boolean) => { phone.started.push(now); return phone.starts; } };
});
import { PLAY_STORE_URL } from "@app/core";
const failed = vi.hoisted(() => vi.fn());
vi.mock("@app/core", async (real) => ({ ...await real<object>(), reportFailure: (e: unknown) => { failed(String(e)); } }));
import { makeAppUpdater } from "./appUpdater.native";

const OWN = { version: "1.0.0", build: 10 } as Parameters<typeof makeAppUpdater>[0];
const PAGE = "https://page.test/app/android/index.html", LISTING = "https://store.test/app";
const env = (e: Record<string, string>) => {
  for (const k of ["EXPO_PUBLIC_DEV_APK_URL", "EXPO_PUBLIC_APP_STORE_URL", "EXPO_PUBLIC_APP_ENV", "EXPO_PUBLIC_APP_DISTRIBUTION"])
    vi.stubEnv(k, e[k] ?? "");
};
const play = () => { phone.os = "android"; env({ EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_APP_DISTRIBUTION: "play" }); return makeAppUpdater(OWN)!; };

beforeEach(() => {
  phone.opened.length = 0; phone.offers.length = 0; phone.started.length = 0; phone.starts = true; phone.files.clear(); failed.mockClear();
  vi.stubGlobal("fetch", async (u: string) => (phone.files.has(u) ? new Response(JSON.stringify(phone.files.get(u))) : new Response("", { status: 404 })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("makeAppUpdater (native)", () => {
  it("a build of no channel has no updater", () => {
    phone.os = "ios";
    env({});
    expect(makeAppUpdater(OWN)).toBeNull();
  });
  it("the APK page: the version file beside the page decides, the button opens the page, no store is asked", async () => {
    phone.os = "android";
    env({ EXPO_PUBLIC_DEV_APK_URL: PAGE, EXPO_PUBLIC_APP_ENV: "staging" });
    const u = makeAppUpdater(OWN)!, loads = phone.loads;
    expect([u.channel, u.installed]).toEqual(["apk-page", "1.0.0"]);
    await expect(u.check()).rejects.toThrow("HTTP 404 for https://page.test/app/android/latest.json");
    phone.files.set("https://page.test/app/android/latest.json", { version: "1.1.0", build: 11, notes: ["New."] });
    expect(await u.check()).toEqual({ available: true, version: "1.1.0", notes: ["New."] });
    phone.files.set("https://page.test/app/android/latest.json", { version: "1.0.0", build: 10 });
    expect(await u.check()).toEqual({ available: false, version: "1.0.0", notes: null });
    expect([await u.start({ immediate: false }), phone.opened, phone.loads]).toEqual(["opened", [PAGE], loads]);
  });
  it("Google Play: the file of the build Play offers names it, never the last upload's", async () => {
    const u = play();
    expect(u.channel).toBe("play");
    phone.offers.push({ updateAvailable: true, storeVersion: "12" });
    phone.files.set("https://data.test/app/android/play/12.json", { version: "1.1.0", build: 12, notes: ["Offered."] });
    phone.files.set("https://data.test/app/android/play.json", { version: "1.2.0", build: 13, notes: ["Not offered yet."] });
    expect(await u.check()).toMatchObject({ available: true, version: "1.1.0", notes: ["Offered."] });
  });
  it("Google Play: a file that is not there costs the notes, not the update, and is reported", async () => {
    const u = play();
    phone.offers.push({ updateAvailable: true, storeVersion: "12" });
    expect(await u.check()).toEqual({ available: true, version: null });
    expect(failed.mock.calls).toEqual([["Error: HTTP 404 for https://data.test/app/android/play/12.json"]]);
  });
  it("Google Play: the full-screen update only when Play allows it; else the download behind the app", async () => {
    const u = play();
    phone.offers.push({ updateAvailable: true, immediateAllowed: true }, { updateAvailable: true, immediateAllowed: false }, { updateAvailable: true, immediateAllowed: true });
    expect([await u.start({ immediate: true }), await u.start({ immediate: true }), await u.start({ immediate: false })])
      .toEqual(["downloading", "downloading", "downloading"]);
    expect(phone.started).toEqual([true, false, false]);
  });
  it("Google Play: an update no longer offered opens the listing; one the reader turned down starts nothing", async () => {
    const u = play();
    phone.offers.push({ updateAvailable: false }, { updateAvailable: true });
    expect([await u.start({ immediate: false }), phone.opened, phone.started]).toEqual(["listing", [PLAY_STORE_URL], []]);
    phone.starts = false;
    expect(await u.start({ immediate: false })).toBe("none");
  });
  it("the App Store: the store names the version, that version's iPhone file its notes, and the button opens the listing", async () => {
    phone.os = "ios";
    env({ EXPO_PUBLIC_APP_ENV: "production", EXPO_PUBLIC_APP_STORE_URL: LISTING });
    const u = makeAppUpdater(OWN)!;
    phone.offers.push({ updateAvailable: true, storeVersion: "1.1.0" });
    phone.files.set("https://data.test/app/ios/1.1.0.json", { version: "1.1.0", build: 11, notes: ["For iPhone."] });
    expect(await u.check()).toEqual({ available: true, version: "1.1.0", notes: ["For iPhone."] });
    expect([u.channel, await u.start({ immediate: false }), phone.opened]).toEqual(["app-store", "opened", [LISTING]]);
  });
});
