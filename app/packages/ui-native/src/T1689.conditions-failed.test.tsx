/**
 * (T1689) CONDITIONS WHEN THE GAUGES CANNOT BE READ. A download that failed said "This water has no gauge" on a gauged river, with no
 * way to ask again; and the gauges' own map, drawn where no answer can be made, stayed on the last part's place after a part step.
 * The real `WaterConditions` and `ConditionsPanel` over the fixture source; the map is a stub that keeps the camera it opened on, as
 * the real one does.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { Text } from "react-native";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, Panel, SectionId, WaterSource } from "@app/data";
import { clearAnswers, clearPanelCache, RETRY_WAITS_MS } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MiniMap", () => ({
  MiniMap: ({ camera }: { camera: { lat: number; lon: number } }) => {
    const [opened] = useState(camera);
    return <Text testID="map-opened-at">{`${opened.lat.toFixed(2)},${opened.lon.toFixed(2)}`}</Text>;
  },
}));
const { ConditionsPanel } = await import("./ConditionsPanel");
const { WaterConditions } = await import("./WaterViews");

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true }); vi.setSystemTime(Date.parse("2026-09-04T06:05:00Z"));
                   clearPanelCache(); clearAnswers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const WATER = "gnis:8634" as ItemId;
const base = makeFixtureSource();
const [SEC, NEXT] = (await base.water(WATER))!.sections as unknown as [SectionId, SectionId];
const PANEL: Panel = { areaKm2: 50, members: [{ station: "G1" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 },
                                                regulated: false, sameRiver: true }] };
const at = (s: SectionId) => (s === SEC ? { lat: 49.31, lon: -121.77 } : { lat: 54.5, lon: -128.6 });
const source = (panels: WaterSource["panelsFor"], lakes: WaterSource["lakeStationsFor"] = async () => new Map()): WaterSource => ({
  ...base, panelsFor: panels, lakeStationsFor: lakes,
  panelRoutes: async (s: SectionId) => [{ station: "G1", name: "Gauge Creek near Town", ...at(s), role: "up", path: [s] }],
  gaugePoints: async () => [], gaugeForSection: async () => null, traceToGauge: async () => [], gaugeSeries: async () => null,
  gaugeParameters: async () => ["discharge", "level"],
  gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000, value: { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                                                        at: "2026-09-04T06:00:00Z", parameter: "discharge" } }),
} as unknown as WaterSource);

describe("the gauges of a water could not be read", () => {
  for (const [what, build] of [
    ["its panel", (down: () => boolean) => source(async (ss) => { if (down()) throw new Error("503"); return new Map(ss.map((s) => [s, PANEL])); })],
    ["its lake's station", (down: () => boolean) => source(async (ss) => new Map(ss.map((s) => [s, PANEL])),
                                                           async () => { if (down()) throw new Error("503"); return new Map(); })],
  ] as const)
    it(`${what}: says so with Try again, never "no gauge", and Try again brings the page`, async () => {
      let down = true;
      render(<WaterConditions source={build(() => down)} item={WATER} tapSid={SEC} palette={LIGHT} opening="discharge" from={at(SEC)} />);
      await waitFor(() => expect(screen.queryByTestId("conditions-failed")).not.toBeNull());
      expect(screen.getByTestId("conditions-failed").textContent).toBe("⚠The app could not load the gauges for this waterTry again");
      expect(document.body.textContent).not.toMatch(/no gauge/i);
      expect(document.body.textContent).not.toMatch(/No nearby gauge/);
      down = false;
      fireEvent.click(within(screen.getByTestId("conditions-failed")).getByText("Try again"));
      await waitFor(() => expect(screen.queryByTestId("reading-figure")?.textContent).toBe("12.5"));
      expect(screen.queryByTestId("conditions-failed")).toBeNull();
    });

  it("(T2005) a weak line lost them: the page mends itself, with no press, and keeps the line while it asks", async () => {
    let down = true, asked = 0;
    const src = source(async (ss) => { asked += 1; if (down) throw new Error("503"); return new Map(ss.map((s) => [s, PANEL])); });
    const at0 = Date.now();
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: at0 });   // this test turns the clock itself
    render(<WaterConditions source={src} item={WATER} tapSid={SEC} palette={LIGHT} opening="discharge" from={at(SEC)} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    const before = asked;
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_WAITS_MS[0]!); });
    expect([asked > before, screen.getByTestId("conditions-failed").textContent])
      .toEqual([true, "⚠The app could not load the gauges for this waterTry again"]);
    down = false;
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_WAITS_MS[1]! + 5_000); });
    expect([screen.queryByTestId("conditions-failed"), screen.queryByTestId("reading-figure")?.textContent]).toEqual([null, "12.5"]);
  });

  // (T2025) the same file holds the routes to the gauges and the matched gauge: Try again never asked for them, and the line stayed for good
  const roads = (panel: () => boolean, way: () => boolean): WaterSource => {
    const s = source(async (ss) => { if (panel()) throw new Error("503"); return new Map(ss.map((x) => [x, PANEL])); });
    const or = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => async (...a: A) => { if (way()) throw new Error("503"); return f(...a); };
    return { ...s, panelRoutes: or(s.panelRoutes!), gaugeForSection: or(s.gaugeForSection) };
  };
  it("the routes lost with the panel: one press of Try again brings the page", async () => {
    let down = true;
    render(<WaterConditions source={roads(() => down, () => down)} item={WATER} tapSid={SEC} palette={LIGHT} opening="discharge" from={at(SEC)} />);
    await waitFor(() => expect(screen.queryByTestId("conditions-failed")).not.toBeNull());
    down = false;
    fireEvent.click(within(screen.getByTestId("conditions-failed")).getByText("Try again"));
    await waitFor(() => expect(screen.queryByTestId("conditions-failed")).toBeNull());
    expect(screen.getByTestId("reading-figure").textContent).toBe("12.5");
  });
  it("only the routes lost: the answer stands, nothing is said, and they are asked for again by themselves", async () => {
    let down = true, asked = 0;
    const src = roads(() => false, () => { asked += 1; return down; });
    const at0 = Date.now();
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: at0 });
    render(<WaterConditions source={src} item={WATER} tapSid={SEC} palette={LIGHT} opening="discharge" from={at(SEC)} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    expect([screen.queryByTestId("conditions-failed"), screen.queryByTestId("reading-figure")?.textContent]).toEqual([null, "12.5"]);
    const before = asked;
    down = false;
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_WAITS_MS[0]! + 1_000); });
    const after = asked;
    expect(after).toBeGreaterThan(before);
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_WAITS_MS[1]! + RETRY_WAITS_MS[2]!); });
    expect(asked).toBe(after);
  });

  it("a water that has none still says that", async () => {
    render(<WaterConditions source={source(async () => new Map())} item={WATER} tapSid={SEC} palette={LIGHT} opening="discharge" from={at(SEC)} />);
    await waitFor(() => expect(document.body.textContent).toMatch(/This water has no gauge\./));
    expect(screen.queryByTestId("conditions-failed")).toBeNull();
  });
});

it("the gauges' map opens again on the part stepped to", async () => {
  const src = source(async (ss) => new Map(ss.map((s) => [s, PANEL])));
  const page = (s: SectionId) => <ConditionsPanel source={src} section={s} palette={LIGHT} tiles={{} as never} theme="light" from={at(s)} />;
  const v = render(page(SEC));
  await waitFor(() => expect(screen.queryByTestId("map-opened-at")?.textContent).toBe("49.31,-121.77"));
  v.rerender(page(NEXT));
  await waitFor(() => expect(screen.queryByTestId("map-opened-at")?.textContent).toBe("54.50,-128.60"));
});
