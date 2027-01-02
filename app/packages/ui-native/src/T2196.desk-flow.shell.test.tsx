/**
 * (T2196, jasij 2027-01-01 "New: flow colours") A RIVER'S CONDITIONS TAB ON A COMPUTER: the map beside it shows the flow of every river, the part still
 * edged in pink, nothing of the rules on it. One map: a change of tab recolours it. The real Shell on the fixture; the map is a stub that keeps its props.
 */
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { ItemId } from "@app/data";
import { FIXTURE_SECTIONS, makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

const map = { made: 0, props: {} as Record<string, unknown> };
vi.mock("./MapScreen", () => ({ MapScreen: function Stub(p: Record<string, unknown>) { map.props = p; useEffect(() => { map.made += 1; }, []); return <View testID="stub-map" />; } }));
vi.mock("./MiniMap", () => ({ MiniMap: () => null }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");
afterEach(cleanup);

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 300)); });
const tab = async (name: string) => { fireEvent.click(within(screen.getByTestId("desk-card")).getAllByRole("tab").find((t) => (t.getAttribute("aria-label") ?? t.textContent ?? "").startsWith(name))!); await settle(); };
const look = () => ({ focus: map.props["focus"], selection: map.props["selection"], arrows: (map.props["show"] as unknown[] | undefined)?.length ?? 0, gauge: typeof map.props["onPressGauge"] });

const openShell = (view: "regs" | "conditions" = "regs", onRoute?: (r: Route) => void) => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1440 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 820 });
  window.dispatchEvent(new Event("resize"));
  render(
    <LayoutWidthContext.Provider value={1440}><GestureHandlerRootView>
      <Shell source={makeFixtureSource()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: 1, view }))}
             {...(onRoute ? { onRoute } : {})} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never} spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
};

it("beside Conditions the map shows the flow with no river greyed and no rules; back on Rules it is the rules map again, never made anew", async () => {
  openShell();
  await waitFor(() => expect((map.props["highlight"] as unknown[] | undefined)?.length).toBeGreaterThan(0), { timeout: 20_000 });
  const rules = { focus: true, selection: "dim", arrows: 0, gauge: "undefined" }, lit = map.props["highlight"], made = map.made;
  expect(look()).toEqual(rules);
  await tab("Conditions");
  expect(look()).toEqual({ focus: false, selection: "outline", arrows: expect.any(Number), gauge: "function" });
  expect(look().arrows).toBeGreaterThan(0);
  expect(["status", "salmon", "halves", "closedParts"].map((k) => map.props[k])).toEqual([null, null, null, null]);
  expect([map.props["highlight"], map.props["water"]]).toEqual([lit, []]);   // the part edged, the water's other parts not faded
  await tab("Rules");
  expect([look(), map.made]).toEqual([rules, made]);
}, 60_000);

it("another river pressed on the map beside Conditions opens its Conditions; beside Rules, its Rules", async () => {
  const pressed = async (view: "regs" | "conditions") => {
    let route: Route | null = null;
    openShell(view, (r) => { route = r; });
    await waitFor(() => expect((map.props["highlight"] as unknown[] | undefined)?.length).toBeGreaterThan(0), { timeout: 20_000 });
    await settle();
    act(() => { (map.props["onPressFeature"] as (l: string, id: number, lat: number, lon: number) => void)("streams", Number(FIXTURE_SECTIONS.jeperson), 49.1, -121.9); });
    await waitFor(() => expect((route as unknown as { stack: unknown[] }).stack.length).toBe(2), { timeout: 5_000 });
    const views = (route as unknown as { stack: { view: string }[] }).stack.map((f) => f.view);
    cleanup();
    return views;
  };
  expect([await pressed("regs"), await pressed("conditions")]).toEqual([["regs", "regs"], ["conditions", "conditions"]]);
}, 60_000);
