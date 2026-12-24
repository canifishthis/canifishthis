/** (T1093) the phone's `here()` and `watch()` when its Location is off: the system's prompt first, then the environment's mark. */
import { describe, expect, it, vi } from "vitest";
import { isEnvironment } from "@app/core";

const OFF = Object.assign(new Error("Location request failed due to unsatisfied device settings"), { code: "ERR_LOCATION_SETTINGS_UNSATISFIED" });
const fix = { coords: { latitude: 49.1, longitude: -122.3, accuracy: 20 } };
const mocks = vi.hoisted(() => ({ watch: vi.fn(), current: vi.fn(), last: vi.fn(), enable: vi.fn(), calls: [] as string[] }));
vi.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: async () => ({ granted: true }),
  getForegroundPermissionsAsync: async () => ({ granted: true }),
  enableNetworkProviderAsync: () => { mocks.calls.push("enable"); return mocks.enable(); },
  getLastKnownPositionAsync: () => { mocks.calls.push("last"); return mocks.last(); },
  getCurrentPositionAsync: (o: unknown) => { mocks.calls.push("current"); return mocks.current(o); },
  watchPositionAsync: mocks.watch,
}));
vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => {} }) } }));

describe("locate.native, the phone's Location off (T1093)", () => {
  it("here(): the system's turn-on prompt is asked BEFORE any fix is read; accepted, the fix follows", async () => {
    const { locate } = await import("./locate.native");
    mocks.calls.length = 0;
    mocks.enable.mockResolvedValueOnce(undefined); mocks.last.mockResolvedValueOnce(null); mocks.current.mockResolvedValueOnce(fix);
    expect(await locate!.here({ ask: true })).toMatchObject({ lat: 49.1, lon: -122.3 });
    expect(mocks.calls).toEqual(["enable", "last", "current"]);
  });
  it("here(): declined, no fix is read and the refusal is the environment's (shown, never reported)", async () => {
    const { locate } = await import("./locate.native");
    mocks.calls.length = 0;
    mocks.enable.mockRejectedValueOnce(new Error("Location settings are not satisfied."));
    const e = await locate!.here({ ask: true }).catch((x: unknown) => x);
    expect([isEnvironment(e), mocks.calls]).toEqual([true, ["enable"]]);
  });
  it("here() without ask (the open's centring, the distance read) never asks the system's prompt", async () => {
    const { locate } = await import("./locate.native");
    mocks.calls.length = 0;
    mocks.last.mockResolvedValueOnce(fix);
    await locate!.here();
    expect(mocks.calls).toEqual(["last"]);
  });
  // MUTATION: drop `mayShowUserSettingsDialog` -> Android asks to turn Location on at every open
  it("(T1813) the position calls never raise Android's own question: only a press asks, through the one call above", async () => {
    const { locate } = await import("./locate.native");
    mocks.current.mockClear(); mocks.watch.mockClear();
    mocks.last.mockResolvedValueOnce(null); mocks.current.mockResolvedValueOnce(fix);
    await locate!.here();
    mocks.watch.mockResolvedValueOnce({ remove: () => {} });
    locate!.watch!(() => {}, () => {})();
    expect([mocks.current.mock.calls[0]![0], mocks.watch.mock.calls[0]![0]]).toEqual([
      { accuracy: 4, mayShowUserSettingsDialog: false }, { accuracy: 4, mayShowUserSettingsDialog: false, timeInterval: 2_000, distanceInterval: 2 }]);
  });
  it("here(): a refused last-known or current fix is the environment's", async () => {
    const { locate } = await import("./locate.native");
    mocks.enable.mockResolvedValue(undefined);
    mocks.last.mockRejectedValueOnce(OFF);
    const a = await locate!.here().catch((e: unknown) => e);
    mocks.last.mockResolvedValueOnce(null); mocks.current.mockRejectedValueOnce(OFF);
    const b = await locate!.here().catch((e: unknown) => e);
    expect([a === OFF, isEnvironment(a), isEnvironment(b)]).toEqual([true, true, true]);
  });
  it("watch(): a start the phone refuses, and an error the watch reports, reach the caller marked the environment's", async () => {
    const { locate } = await import("./locate.native");
    const got: unknown[] = [];
    mocks.watch.mockRejectedValueOnce(OFF);
    const stop = locate!.watch!(() => {}, (e) => got.push(e));
    await new Promise((r) => setTimeout(r, 5));
    stop();
    mocks.watch.mockImplementationOnce(async (_o: unknown, _cb: unknown, onError: (r: string) => void) => { onError("Location is currently unavailable."); return { remove: () => {} }; });
    const stop2 = locate!.watch!(() => {}, (e) => got.push(e));
    await new Promise((r) => setTimeout(r, 5));
    stop2();
    expect(got.map((e) => isEnvironment(e))).toEqual([true, true]);
  });
});
