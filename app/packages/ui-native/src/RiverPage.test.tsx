/** (T2196) A RIVER'S CONDITIONS PAGE WITH ITS OWN GAUGE, in the states where its five rows can't be drawn: nothing goes missing without a word. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Panel, SectionId, WaterSource } from "@app/data";
import { clearPanelCache } from "@app/ui";
import { ConditionsPanel } from "./ConditionsPanel";
import { outlookGauge, runOf } from "./outlookGauge.fixture";
import { LIGHT } from "./theme";

afterEach(cleanup);
beforeEach(clearPanelCache);
const SEC = 7 as SectionId;
const PANEL: Panel = { areaKm2: 50, members: [{ station: "G" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true }] };
const source = (o: Parameters<typeof outlookGauge>[0], sides: "told" | "lost" | "late" = "told") => ({
  ...outlookGauge(o),
  panelsFor: async () => new Map([[SEC, PANEL]]), lakeStationsFor: async () => new Map(), gaugePoints: async () => [], gaugesOnWater: async () => [], waterFor: async () => null,
  panelRoutes: async () => [{ station: "G", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC] }],
  gaugeWaters: async () => { if (sides === "late") await new Promise(() => {}); if (sides === "lost") throw new Error("no signal"); return { waters: ["gnis:1"], gauges: new Map([["G", { item: "gnis:1", section: 7 }]]) }; },
  gaugeForSection: async () => null, traceToGauge: async () => [],
}) as unknown as WaterSource;
const feed = { index: async () => ({ listed: ["G"], stations: { G: { percentile: 0.45, parameter: "discharge" as const, discharge: 0.45 } } }) };
const page = (...a: Parameters<typeof source>) => render(<ConditionsPanel source={source(...a)} section={SEC} palette={LIGHT} feed={feed as never} scroll={false} />);

describe("a river's own gauge", () => {
  it("reads: the word, when it was measured, the next days and the past year", async () => {
    page({ runs: [runOf("CLEVER")] });
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    expect([/^Measured /.test(screen.getByTestId("now-age").textContent!), screen.queryByTestId("past-year") !== null, screen.queryByTestId("plain-chart")]).toEqual([true, true, null]);
  });
  // MUTATION PIN: a gauge with no rank drawn as a page with a number and nothing under it
  it("has no normal range: the plain chart stands in for the five rows", async () => {
    page({ reading: { percentile: null, standing: "no-record" } });
    await waitFor(() => expect(screen.queryByTestId("plain-chart")).toBeTruthy());
    expect(screen.queryByTestId("next-days")).toBeNull();
  });
  it("its series can't be read: says so", async () => {
    page({ lost: () => true });
    await waitFor(() => expect(screen.queryByTestId("outlook-pending")?.querySelector("[role=button]")).toBeTruthy());
    expect(screen.queryByTestId("water-now")).toBeTruthy();
  });
  // MUTATION PIN: "not known" read as "none": a river with a gauge said to have none
  it("whether the gauge is on this water can't be read: never says that there is none", async () => {
    page({}, "lost");
    await waitFor(() => expect(screen.queryByTestId("gauge-card") ?? screen.queryByTestId("water-now")).toBeTruthy());
    expect(document.body.textContent).not.toMatch(/No gauge (here|on this)/);
  });
  // MUTATION PIN: the estimate shown before the gauges of this water are in: "No gauge here" flashed on a river with a gauge
  it("whether the gauge is on this water is not in yet: does not say that there is none", async () => {
    page({}, "late");
    for (let i = 0; i < 10; i++) { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); expect(document.body.textContent).not.toMatch(/No gauge (here|on this)/); }
    expect(document.body.textContent).not.toBe("");
  });
  // MUTATION PIN: the switch only on a gauge that reads. A reader who picks a silent one could not get back
  it("a silent gauge of two is picked: the estimate by day, and the switch is still there", async () => {
    const two: Panel = { areaKm2: 50, members: [PANEL.members[0]!, { ...PANEL.members[0]!, station: "H" as never }] };
    const base = source({}), route = (await base.panelRoutes(SEC))[0]!;
    const src = { ...base, panelsFor: async () => new Map([[SEC, two]]), panelRoutes: async () => [route, { ...route, station: "H", name: "Lower gauge" }],
      gaugeWaters: async () => ({ waters: ["gnis:1"], gauges: new Map(["G", "H"].map((g) => [g, { item: "gnis:1", section: 7 }])) }),
      gaugeNow: async (st: string) => (st === "G" ? base.gaugeNow("G" as never) : null) } as never;
    render(<ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={feed as never} scroll={false} />);
    await waitFor(() => expect(screen.queryByTestId("water-now")).toBeTruthy());
    const pick = () => screen.queryByTestId("gauge-pick");
    fireEvent.click(pick()!.matches("[role=button]") ? pick()! : pick()!.querySelector("[role=button]")!);
    fireEvent.click(screen.getByRole("button", { name: "1 gauge on this water not reporting. Show them" }));
    const row = screen.getAllByRole("radio").find((e) => /Lower gauge/.test(e.getAttribute("aria-label") ?? ""));
    fireEvent.click(row!);
    await waitFor(() => expect(screen.queryByTestId("creek-days")).toBeTruthy());
    expect(pick()).toBeTruthy();
  });
});
