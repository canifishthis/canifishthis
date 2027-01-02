/**
 * (T2004) A PHONE'S BROWSER HELD SIDEWAYS, THE CONDITIONS AND FACTS MAPS: the days, the runs and their buttons covered most of the map.
 * They stand beside it now. Through the real Shell on the fixture; the map renderer is a stub.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";
import { SIDE_PANEL, sidePanelOn, SIDEWAYS_MIN } from "./sidePanel";

vi.mock("./MapScreen", async () => {
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return { MapScreen: (p: { lookKey?: string; onLookDrawn?: (k: string) => void; insetBottom?: number }) =>
    <View testID="map-stub"><Drawn k={p.lookKey} on={p.onLookDrawn} /><Text testID="stub-bottom">{String(p.insetBottom)}</Text></View> };
});
vi.mock("./shell/MapFoot", async (orig) => {
  const real = await orig<typeof import("./shell/MapFoot")>(), { useLayoutClass } = await import("@app/ui");
  const Class = () => <Text testID="foot-class">{useLayoutClass()}</Text>;
  return { MapFoot: (p: React.ComponentProps<typeof real.MapFoot>) => <><real.MapFoot {...p} /><Class /></> };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

const size = (w: number, h: number) => act(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
});
afterEach(() => { cleanup(); size(390, 844); });
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
const mount = async (w: number) => {
  render(
    <LayoutWidthContext.Provider value={w}><GestureHandlerRootView>
      <Shell source={makeFixtureSource()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never}
             spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
  await settle();
};
const tab = async (name: string) => { act(() => { fireEvent.click(screen.getByRole("tab", { name })); }); await settle(); };
/** the foot's box, the room at the map's left, and where the search field's layer starts */
const layout = () => {
  const foot = screen.getByTestId("map-foot"), up = (e: HTMLElement | null, hit: (s: CSSStyleDeclaration) => boolean) => {
    for (let n = e; n; n = n.parentElement) if (hit(getComputedStyle(n))) return n;
    return null;
  };
  const map = up(screen.getByTestId("map-stub"), (s) => s.marginLeft === `${SIDE_PANEL}px`);
  return { width: getComputedStyle(foot).width, panel: screen.queryByTestId("side-panel") !== null, beside: map !== null,
           field: getComputedStyle(up(screen.getByTestId("top-bar").parentElement, (s) => s.position === "absolute")!).left,
           bottom: screen.getByTestId("stub-bottom").textContent };
};
const SIDE = { width: `${SIDE_PANEL}px`, panel: true, beside: true, field: `${SIDE_PANEL}px`, bottom: "0" };

describe("the panel beside the map", () => {
  const on = { low: true, width: SIDEWAYS_MIN, tabsRail: false, browse: true, tab: "conditions" };
  it("is for a low window from 640 px wide, on the Conditions and Facts maps", () => {
    expect(sidePanelOn(on)).toBe(true);
    expect(sidePanelOn({ ...on, tab: "runs" })).toBe(true);
    for (const other of [{ low: false }, { width: SIDEWAYS_MIN - 1 }, { tabsRail: true }, { browse: false }, { tab: "map" }, { tab: "spots" }])
      expect([other, sidePanelOn({ ...on, ...other })]).toEqual([other, false]);
  });
  it("Conditions and Facts have it, Rules and an upright phone do not", async () => {
    size(740, 360);
    await mount(740);
    expect(layout()).toMatchObject({ panel: false, beside: false, field: "0px" });
    await tab("Conditions");
    expect(layout()).toEqual(SIDE);
    await tab("Facts");
    expect(layout()).toEqual({ ...SIDE, panel: false });   // its room is kept; the card in it is empty, as this source has no run timing
    size(360, 740);
    await settle();
    expect(layout()).toMatchObject({ panel: false, beside: false, field: "0px" });
  }, 20_000);
  it("a wide phone lays the panel out as a narrow one: the fish stay in one row that scrolls", async () => {
    size(915, 412);
    await mount(915);
    await tab("Facts");
    expect(screen.getByTestId("foot-class").textContent).toBe("phone");
    size(1000, 800);
    await settle();
    expect(screen.getByTestId("foot-class").textContent).toBe("tablet");
  }, 20_000);
  it("search has the whole window", async () => {
    size(740, 360);
    await mount(740);
    await tab("Conditions");
    act(() => { fireEvent.focus(screen.getByTestId("top-bar").querySelector("input")!); });
    await waitFor(() => expect(layout()).toMatchObject({ panel: false, beside: false, field: "0px" }));
  }, 20_000);
});
