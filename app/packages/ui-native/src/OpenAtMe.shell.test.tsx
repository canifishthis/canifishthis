/**
 * (T384, owner 2026-11-04: "when we open the app default should be the persons current location") THE OPEN AT MY
 * LOCATION, through the real Shell: permission already given → the map is told to centre on the fix (at the open's
 * zoom, a town's); never asked → asked once (the store says so after); asked before, refused, or no location → today's
 * default, nothing read; a start link (a water) → the link, nothing read. The map renderer is a line saying what the
 * Shell handed it (no WebGL in jsdom).
 */
import { useContext, type ComponentProps } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { StatusIndex } from "@app/core";
import { parseManifest, type ItemId } from "@app/data";
import { HOME, OPEN_ZOOM, openWater, reduce, type Locate, type LocatePermission, type LocationAskStore, type PairingInput, type Route, type StatusSource } from "@app/ui";
import { MapTopContext } from "./shell/mapRoom";
import { LIGHT } from "./theme";

type Stub = { camera: { lat: number; lon: number; zoom: number };
              me?: { on: boolean; fix: { lat: number; lon: number } | null; centre: number; zoom?: number | null; notice: string | null; offered: boolean; press: () => void } | null };
vi.mock("./MapScreen", () => ({
  MapScreen: function MapScreen(p: Stub) {
    const tell = useContext(MapTopContext);   // the map's buttons tell where they end
    return <Text testID="map-state" onPress={p.me?.press} onLayout={(e) => tell?.("rail", e.nativeEvent.layout.height)}>{`camera ${p.camera.lat},${p.camera.lon},${p.camera.zoom} · me ` +
      (p.me?.on && p.me.fix ? `${p.me.fix.lat},${p.me.fix.lon} centre ${p.me.centre} zoom ${p.me.zoom}` : "off")}</Text>;
  },
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
import type { WalkthroughStore } from "./Walkthrough";
const { Shell } = await import("./Shell");

afterEach(cleanup);
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});

const FIX = { lat: 49.1, lon: -122.3, accuracy: 20 };
const locateAs = (p: LocatePermission) => {
  const here = vi.fn(async () => {
    if (p === "denied") throw Object.assign(new Error("location permission refused"), { environment: true });
    return FIX;
  });
  return { permission: vi.fn(async () => p), here } satisfies Locate;
};
const memory = (v: string | null = null): LocationAskStore & { v: string | null } => {
  const s = { v, read: () => s.v, write: (t: string) => { s.v = t; } };
  return s;
};

type Hold = NonNullable<ComponentProps<typeof Shell>["cameraHold"]>;
function mount(o: { start?: Route; locate: Locate; ask?: LocationAskStore | null; hold?: Hold; last?: { lat: number; lon: number; zoom: number }; tour?: WalkthroughStore; more?: Partial<ComponentProps<typeof Shell>> }) {
  render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={o.start}
             locate={o.locate} locationAsk={o.ask ?? null} cameraHold={o.hold ?? {}} lastCamera={o.last ?? null} walkthrough={o.tour ?? null} {...o.more} />   {/* the app always hands a hold; empty on a cold start */}
    </GestureHandlerRootView>,
  );
}
const state = () => screen.getByTestId("map-state").textContent;

describe("(T384) the app opens on the reader's location", () => {
  it("permission already given: the map is told to centre on the fix, at the open's zoom", async () => {
    const loc = locateAs("granted");
    mount({ locate: loc });
    await waitFor(() => expect(state()).toContain(`me ${FIX.lat},${FIX.lon} centre 1 zoom ${OPEN_ZOOM}`));
    expect(loc.here).toHaveBeenCalledTimes(1);
  });

  describe("(T2120) a fresh start opens where the map was left", () => {
    const MERRITT = { lat: 50.11, lon: -120.79, zoom: 11 };
    it("no location: the map opens there; with none kept, on Chilliwack as before", () => {
      const at = [MERRITT, undefined].map((last) => { mount({ locate: locateAs("denied"), last }); const s = state(); cleanup(); return s; });
      expect(at).toEqual(["camera 50.11,-120.79,11 · me off", "camera 49.15,-121.85,10 · me off"]);
    });
    it("location given: the reader's place still comes first; a held camera (a link's spot, a remount) too", async () => {
      mount({ locate: locateAs("granted"), last: MERRITT });
      await waitFor(() => expect(state()).toContain(`me ${FIX.lat},${FIX.lon} centre 1 zoom ${OPEN_ZOOM}`));
      cleanup();
      mount({ locate: locateAs("denied"), last: MERRITT, hold: { browse: { current: { lat: 54, lon: -128, zoom: 7 } } } });
      expect(state()).toContain("camera 54,-128,7");
    });
  });

  it("(T2009) the place comes after a search was opened: the dot alone, the map stays where it was", async () => {
    let answer: (f: typeof FIX) => void = () => {};
    const loc: Locate = { permission: async () => "granted", here: vi.fn(() => new Promise<typeof FIX>((r) => { answer = r; })) };
    mount({ locate: loc });
    await waitFor(() => expect(loc.here).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("combobox"));
    await act(async () => answer(FIX));
    expect(state()).toContain(`me ${FIX.lat},${FIX.lon} centre 0`);
  });

  it("(T1957) a recreated activity (the app's hold has a camera already): the map comes back where it was, nothing read", async () => {
    const hold: Hold = {}, loc = locateAs("granted");
    mount({ locate: loc, hold });
    await waitFor(() => expect(state()).toContain("centre 1"));
    cleanup();
    mount({ locate: loc, hold });
    await new Promise((r) => setTimeout(r, 20));
    expect([loc.here.mock.calls.length, state()]).toEqual([1, expect.stringContaining("me off")]);
  });

  it("never asked: asked once on this open (kept), and the map waits for nothing meanwhile", async () => {
    const loc = locateAs("prompt"), ask = memory();
    mount({ locate: loc, ask });
    expect(screen.getByTestId("map-state")).toBeTruthy();   // drawn before any answer
    await waitFor(() => expect(state()).toContain(`centre 1 zoom ${OPEN_ZOOM}`));
    expect([loc.here.mock.calls.length, ask.v]).toEqual([1, "asked"]);
  });

  it("(T2120) a new device's tour is walked first: the question comes when it is skipped", async () => {
    const loc = locateAs("prompt"), ask = memory(), tour = memory();
    mount({ locate: loc, ask, tour });
    await waitFor(() => expect(screen.getByTestId("guide-skip")).toBeTruthy());
    await new Promise((r) => setTimeout(r, 20));
    expect([loc.here.mock.calls.length, ask.v]).toEqual([0, null]);
    fireEvent.click(screen.getByTestId("guide-skip"));
    await waitFor(() => expect([loc.here.mock.calls.length, ask.v]).toEqual([1, "asked"]));
  });

  it("asked on an earlier open, refused for good, or no store: today's default, nothing read", async () => {
    for (const [loc, ask] of [[locateAs("prompt"), memory("asked")], [locateAs("denied"), memory()],
                              [locateAs("unavailable"), memory()], [locateAs("prompt"), null]] as const) {
      mount({ locate: loc, ask });
      await waitFor(() => expect(loc.permission).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 0));
      expect([loc.here.mock.calls.length, state()]).toEqual([0, expect.stringContaining("me off")]);
      cleanup();
    }
  });

  it("a refusal on the ask: today's default stays; the rail's line says why", async () => {
    const loc = locateAs("prompt");
    loc.here.mockRejectedValueOnce(Object.assign(new Error("location permission refused"), { environment: true }));
    mount({ locate: loc, ask: memory() });
    await waitFor(() => expect(loc.here).toHaveBeenCalled());
    expect(state()).toContain("me off");
  });

  it("a start link (a water) wins: nothing is asked or read", async () => {
    const loc = locateAs("granted");
    mount({ locate: loc, start: reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: null, view: "regs" })) });
    await new Promise((r) => setTimeout(r, 20));
    expect([loc.permission.mock.calls.length, loc.here.mock.calls.length]).toEqual([0, 0]);
  });
});

/** a proven pair: the Rules map's card is drawn */
const H = "0123456789abcdef";
const STATUS: StatusSource = { key: "t2197", load: async () => ({ handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base", profileOf: () => null, profileCodeOn: () => "base",
                                                                 waterCodeOn: () => "base" } as unknown as StatusIndex) };
const PAIRING: PairingInput = { kind: "release", held: { tiles: null, basemap: null, release: "r-1", files: {} }, manifest: parseManifest({ format: "app-manifest/2", data_release: "r-t2197",
  tiles: { compatible: [`${H}.*`], assets: null, mask: null, current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } }, basemap: null, files: {}, regulations: { valid_until: null, versions: null } }) };
/** jsdom lays nothing out: a view is told its box by hand, as react-native-web's own handler would be */
const laid = (id: string, height: number) => act(() => (screen.getByTestId(id) as unknown as { __reactLayoutHandler: (e: object) => void })
  .__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } }));
it("(T2197) why the location is not shown stands over the map, never with the open key: the key hides it and gives it back, the button shuts the key", async () => {
  const loc = { permission: vi.fn(async () => "denied" as const), here: vi.fn(async () => { throw Object.assign(new Error("location permission refused"), { environment: true }); }) } satisfies Locate;
  mount({ locate: loc, more: { status: STATUS, pairing: PAIRING } });
  await waitFor(() => screen.getByTestId("map-key-chip"));
  laid("map-area", 700); laid("map-state", 170);
  const box = () => screen.queryByTestId("my-location-box") !== null, open = () => screen.queryByTestId("map-popup") !== null;
  const key = () => fireEvent.click(screen.getByTestId("map-key-chip"));
  fireEvent.click(screen.getByTestId("map-state"));
  await waitFor(() => expect([box(), open()]).toEqual([true, false]));
  key(); laid("map-popup-room", 300);
  expect([box(), open()]).toEqual([false, true]);
  key();
  expect([box(), open()]).toEqual([true, false]);
  key(); laid("map-popup-room", 300);
  fireEvent.click(screen.getByTestId("map-state"));   // MUTATION: an open key would keep the answer to the press out of sight
  await waitFor(() => expect([box(), open()]).toEqual([true, false]));
  fireEvent.click(screen.getByTestId("my-location-notice"));
  expect(box()).toBe(false);
});
