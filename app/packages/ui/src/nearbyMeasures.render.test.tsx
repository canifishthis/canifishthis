// @vitest-environment jsdom
/** (T2143) A gauge nearby speaks for FLOW alone: its level is another river's, so it never offers the Level switch here. */
import { expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Panel, SectionId, StationId, WaterSource } from "@app/data";
import { useConditionsView, useSpeakerMeasures } from "./panel/conditions";

const S = 1 as SectionId, member = (s: string, near?: number) => ({ station: s as StationId, role: "up" as const, areaKm2: 10, years: { discharge: 30, level: 30 },
                                                                      regulated: false, sameRiver: false, ...(near ? { near } : {}) });
const source = (panel: Panel) => ({
  panelsFor: async () => new Map([[S, panel]]), lakeStationsFor: async () => new Map(), gaugeParameters: async () => ["discharge", "level"], gaugeNow: async () => null,
} as unknown as WaterSource);

it("gauges nearby: flow only; the panel's own gauge keeps its level", async () => {
  const src = source({ areaKm2: 10, members: [member("OWN")], near: { members: [member("A", 1)] } });
  const { result } = renderHook(() => useSpeakerMeasures(src, S));
  await waitFor(() => expect(result.current.state).toBe("ready"));
  expect(result.current.state === "ready" && result.current.value).toEqual([["discharge"], ["discharge", "level"]]);
});

const NOW = new Date().toISOString();
const dammed = { ...source({ areaKm2: 100, members: [member("BIG")], near: { members: [] } }),
  gaugeForSection: async () => ({ station: "BIG", name: "BIG", trust: "good" }), traceToGauge: async () => [], routesFor: async () => [],
  gaugeNow: async () => ({ fetchedAt: Date.now(), value: { discharge: 900, level: 3, parameter: "discharge", percentile: 0.95, at: NOW } }) } as unknown as WaterSource;
const feed = { index: async () => ({ listed: ["BIG"], stations: { BIG: { percentile: 0.95, parameter: "discharge", level: 0.95, reports: ["discharge", "level"], observedAt: NOW } } }) } as never;

// MUTATION: `picked` without `unfit`, or `panelStations` keeping another river's gauge below a dam (T2216) -> "BIG"
it.each([["discharge"], ["level"]] as const)("below a big dam, asked for %s: the box opens on no gauge of another river, and the reason is the dam", async (quantity) => {
  const { result } = renderHook(() => useConditionsView(dammed, S, null, 0, { feed, quantity }));
  await waitFor(() => expect(result.current.settled).toBe(true));
  await new Promise((r) => setTimeout(r, 50));
  expect(result.current.lead).toBeNull();
  expect(result.current.panel.answer).toEqual({ ok: false, why: "below-dam" });
  expect(result.current.noGauge).toBeNull();   // the reason is said once
});
