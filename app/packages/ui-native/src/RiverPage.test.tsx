/** (T2196) A RIVER'S CONDITIONS PAGE WITH ITS OWN GAUGE, in the states where its five rows can't be drawn: nothing goes missing without a word. */
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Panel, Parameter, SectionId, WaterSource } from "@app/data";
import { clearPanelCache, feedMoved } from "@app/ui";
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
  // and (T2207) the page of before stood there until they were in, and then turned into this one
  it("whether the gauge is on this water is not in yet: the loading sign, neither \"no gauge\" nor the old page", async () => {
    page({}, "late");
    for (let i = 0; i < 10; i++) { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); expect(document.body.textContent).not.toMatch(/No gauge (here|on this)/); expect(screen.queryByTestId("gauge-card")).toBeNull(); }
    await waitFor(() => expect(screen.queryByTestId("loading-state")).toBeTruthy());
  });
  // MUTATION PIN (T2207): the estimate for a water with no gauge stood here until the gauge's own reading came
  it("its own gauge's reading is late: the loading sign, never \"No gauge here\"", async () => {
    const base = source({ runs: [runOf("CLEVER")] });
    let go = () => {};
    const gate = new Promise<void>((r) => { go = r; }), src = { ...base, gaugeNow: async (st: never) => { await gate; return base.gaugeNow(st); } } as never;
    render(<ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={feed as never} scroll={false} />);
    for (let i = 0; i < 15; i++) { await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); expect([document.body.textContent!.includes("No gauge here"), screen.queryByTestId("gauge-card"), screen.queryByTestId("creek-days")]).toEqual([false, null, null]); }
    go();
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
  });
  it("(T2207) no rank, so the plain chart: the app still says that it is not sure of the forecast drawn", async () => {
    const far = { index: async () => ({ listed: ["G"], stations: { G: { percentile: null, parameter: "discharge" as const, ice: true, forecast: true, ahead: { 1: { discharge: 0.5, model: "CLEVER", far: true } } } } }) };
    render(<ConditionsPanel source={source({ runs: [runOf("CLEVER")], reading: { percentile: null, standing: "no-record", ice: true } as never })} section={SEC} palette={LIGHT} feed={far as never} scroll={false} />);
    await waitFor(() => expect(screen.queryByTestId("plain-chart")).toBeTruthy());
    await waitFor(() => expect(screen.queryByTestId("forecast-doubt")?.textContent).toBe("The app is not sure of this forecast. It starts far from today's reading."));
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
  /** two gauges of this river: "G" reads flow and level and is compared by flow, "H" reads only level; the page around the panel holds its Flow or Level, as `WaterViews` does */
  const pair = (opens: Parameter, late: (st: string) => Promise<void> = async () => {}) => {
    const two: Panel = { areaKm2: 50, members: [PANEL.members[0]!, { ...PANEL.members[0]!, station: "H" as never }] };
    const g = outlookGauge({ runs: [runOf("CLEVER")], reading: { level: 3.2, parameter: "discharge", percentile: 0.45, ranks: { discharge: 0.45, level: 0.01 } } });
    const h = outlookGauge({ reading: { discharge: null, level: 1.4, parameter: "level", percentile: 0.45 } }), base = source({});
    const src = { ...base, panelsFor: async () => new Map([[SEC, two]]),
      panelRoutes: async () => ["G", "H"].map((st) => ({ station: st, name: st === "G" ? "Upper gauge" : "Lower gauge", lat: 49, lon: -122, role: "up", path: [SEC] })),
      gaugeWaters: async () => ({ waters: ["gnis:1"], gauges: new Map(["G", "H"].map((st) => [st, { item: "gnis:1", section: 7 }])) }),
      gaugeParameters: async (st: string) => (st === "G" ? ["discharge", "level"] : ["level"]),
      gaugeNow: async (st: string) => { await late(st); return (st === "G" ? g : h).gaugeNow(st as never); },
      gaugeSeries: async (...a: Parameters<typeof g.gaugeSeries>) => (String(a[0]) === "G" ? g : h).gaugeSeries(...a) } as never;
    const both = { index: async () => ({ listed: ["G", "H"], stations: { G: { percentile: 0.45, parameter: "discharge", discharge: 0.45, level: 0.01 }, H: { percentile: null, observedAt: new Date(Date.now() - 3_600_000).toISOString() } } }) };
    const Page = () => { const [q, setQ] = useState<Parameter>(opens); return <ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={both as never} scroll={false} parameter={q} onParameter={setQ} offer={["discharge", "level"]} />; };
    render(<Page />);
  };
  const head = () => screen.queryByTestId("water-now")?.textContent?.replace(/\u00a0/g, " ") ?? "";
  const choose = async (name: RegExp) => {
    const at = await screen.findByTestId("gauge-pick");
    fireEvent.click(at.matches("[role=button]") ? at : at.querySelector("[role=button]")!);
    const row = () => screen.queryAllByRole("radio").find((e) => name.test(e.getAttribute("aria-label") ?? ""));
    await waitFor(() => { if (!row()) fireEvent.click(screen.getByRole("button", { name: /not reporting.*Show/ })); expect(row()).toBeTruthy(); });
    fireEvent.click(row()!);
  };
  const OLD = () => [screen.queryByTestId("gauge-card") !== null, document.body.textContent!.includes("Estimate for this spot"), document.body.textContent!.includes("No gauge here")];
  const watch = async (ms: number) => { for (let t = 0; t < ms; t += 15) { await act(async () => { await new Promise((r) => setTimeout(r, 15)); }); expect(OLD()).toEqual([false, false, false]); } };
  // MUTATION PIN (T2207, review): the last question's answer taken for the new one's: the old page stood there until the new answer came
  it("another gauge of the river is picked and its reading is late: the page stays, dimmed, until it is in", async () => {
    let go = () => {};
    const gate = new Promise<void>((r) => { go = r; });
    pair("discharge", async (st) => { if (st === "H") await gate; });
    await waitFor(() => expect(head()).toMatch(/^Flow nowNormal30 m³\/s · 3.2/));
    await choose(/Lower gauge/);
    await watch(200);
    expect(screen.queryByTestId("conditions-kept")).toBeTruthy();
    expect([screen.getByTestId("gauge-pick").textContent!.includes("Upper gauge"), head().includes("30 m³/s")]).toEqual([true, true]);   // never the new name over the old number
    go();
    await waitFor(() => expect(head()).toMatch(/^(Water level|Level) nowNormal1.4/));
    expect(screen.queryByTestId("conditions-kept")).toBeNull();
  });
  it("another part of the river is opened and its gauges' places are late: the same", async () => {
    const TWO = 8 as SectionId, base = source({ runs: [runOf("CLEVER")] });
    let go = () => {};
    const gate = new Promise<void>((r) => { go = r; });
    const two: Panel = { ...PANEL, members: [PANEL.members[0]!, { ...PANEL.members[0]!, station: "H" as never }] };
    const src = { ...base, panelsFor: async (s: readonly SectionId[]) => new Map(s.map((x) => [x, x === SEC ? PANEL : two])),
      gaugeWaters: async (...a: Parameters<typeof base.gaugeWaters>) => { if (a[0] === TWO) await gate; return base.gaugeWaters(...a); } } as never;
    const at = (s: SectionId) => <ConditionsPanel source={src} section={s} palette={LIGHT} feed={feed as never} scroll={false} />;
    const { rerender } = render(at(SEC));
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    rerender(at(TWO));
    await watch(200);
    go();
    await waitFor(() => expect([screen.queryByTestId("conditions-kept"), screen.queryByTestId("water-now") !== null]).toEqual([null, true]));
  });
  it("another water is opened in its place and is late: the river's page does not stay under the new name", async () => {
    const TWO = 8 as SectionId, base = source({ runs: [runOf("CLEVER")] });
    const src = { ...base, panelsFor: async (s: readonly SectionId[]) => (s.includes(TWO) ? new Promise(() => {}) : new Map(s.map((x) => [x, PANEL]))) } as never;
    const at = (s: SectionId, water: string | null) => <ConditionsPanel source={src} section={s} palette={LIGHT} feed={feed as never} scroll={false} reportAbout={{ water, place: null, part: null, partLabel: null }} />;
    const { rerender } = render(at(SEC, "gnis:1"));
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    rerender(at(TWO, null));
    await watch(100);
    expect([screen.queryByTestId("conditions-kept"), screen.queryByTestId("water-now")]).toEqual([null, null]);
  });
  // MUTATION PIN (the Mac, Fraser at Hope, 2027-01-02): after a level-only gauge the next one stayed on Level: "Flow now: Very low, 779 m³/s", the level's word over the flow
  it("a level-only gauge looked at first does not leave the next one on its level", async () => {
    pair("discharge");
    await waitFor(() => expect(head()).toMatch(/^Flow nowNormal30 m³\/s · 3.2/));
    await choose(/Lower gauge/);
    await waitFor(() => expect(head()).toMatch(/^(Water level|Level) nowNormal1.4/));
    await choose(/Upper gauge/);
    await waitFor(() => expect(head()).toMatch(/^Flow nowNormal30 m³\/s · 3.2/));
    await waitFor(() => expect(screen.getByTestId("next-days").textContent).toContain("Next days"));
  });
  it("opened from a map on Level: the word is still about the number beside it", async () => {
    pair("level");
    await waitFor(() => expect(head()).toMatch(/^Flow nowNormal30 m³\/s · 3.2/));
  });
  // MUTATION PIN (the Mac, Capilano, 2027-01-02): a number newer than the compared one lost its word, its bar and its next days
  const later = (o: object = {}) => ({ percentile: null, standing: "no-record" as const, rankedAt: new Date(Date.now() - 90 * 60_000).toISOString(), ...o });
  it("a number newer than the compared one keeps its word by its own rank", async () => {
    page({ runs: [runOf("CLEVER")], reading: later({ ownRank: 0.85, discharge: 90 }) });
    await waitFor(() => expect(head()).toMatch(/^Flow nowHigh90/));
    expect([screen.queryByTestId("standing-arrow") !== null, screen.queryByTestId("next-days") !== null, screen.queryByTestId("plain-chart"), /compared the reading/.test(document.body.textContent!)]).toEqual([true, true, null, false]);
  });
  // the gauge's file gives it no rank: no word is made up
  it.each([["not ranked", later()], ["in ice", later({ ice: true })]])("%s: no word, and the plain chart", async (_n, reading) => {
    page({ reading });
    await waitFor(() => expect(screen.queryByTestId("plain-chart")).toBeTruthy());
    expect([screen.queryByTestId("standing-bar"), /Normal|High|Low/.test(head())]).toEqual([null, false]);
  });
  // MUTATION PIN: once Level was picked on the plain chart, Flow never brought the page back after the feed had ranked the gauge
  it("the plain chart's switch turned back to the gauge's own quantity: the page is whole again", async () => {
    const both = outlookGauge({ runs: [runOf("CLEVER")], reading: { level: 3.2, parameter: "discharge", percentile: 0.45, ranks: { discharge: 0.45, level: 0.5 }, reports: ["discharge", "level"] } });
    let ranked = false;
    const src = { ...source({}), ...both, gaugeParameters: async () => ["discharge", "level"],
      gaugeNow: async (st: string) => { const r = (await both.gaugeNow(st as never))!; return ranked ? r : { ...r, value: { ...r.value, percentile: null, standing: "no-record", ranks: undefined } }; } } as never;
    render(<ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={feed as never} scroll={false} />);
    const turn = (to: string) => fireEvent.click(screen.getAllByRole("radio").find((e) => (e.getAttribute("aria-label") ?? e.textContent) === to)!);
    await waitFor(() => expect(screen.queryByTestId("plain-chart")).toBeTruthy());
    turn("Level");
    ranked = true;
    act(() => feedMoved("gauges"));
    await waitFor(() => expect(head()).toMatch(/nowNormal/));
    turn("Flow");
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    expect(screen.queryByTestId("plain-chart")).toBeNull();
  });
});
