/**
 * (T1189) THE FORECAST ROW OVER A RECORDED REAL FEED: a trimmed copy of the public gauge feed of 2026-11-28 (`dev/feeds/
 * forecast-row-2026-11-28.json`, with the watershed groups' members from the release bundle). It pins the four groups
 * that sat near `FORECAST_SURE_COVER` (Harrison 0.05, Okanagan River 0.08, Duncan Lake 0.42, Comox 0.43-0.47) and the two
 * that straddle it (Campbell River 0.52 then 0.50, Toba Inlet 0.53), so a change to the threshold, the weights or who
 * votes shows up here. The feed carries no level forecast: the Level row says so.
 */
import { describe, expect, it } from "vitest";
import recorded from "../dev/feeds/forecast-row-2026-11-28.json";
import { codedChange, FORECAST_ROW_DAYS, FORECAST_SURE_COVER, forecastRowVM, type Horizon } from "@app/core";
import { basinChange, basinForecastDays, basinStandings } from "./standing";
import type { BasinMember } from "./index";

type Fixture = { groups: Record<string, { name: string; members: BasinMember[] }>; stations: Record<string, unknown> };
const fx = recorded as unknown as Fixture;
const idx = { stations: fx.stations } as unknown as Parameters<typeof basinForecastDays>[1];
const TODAY = new Date(2026, 10, 28, 12);
const row = (id: string, q: "discharge" | "level" = "discharge") => {
  const g = fx.groups[id]!;
  const days = basinForecastDays(g.members, idx, q, FORECAST_ROW_DAYS)!;
  return { days, vm: forecastRowVM(g.name, days, 0 as Horizon, q, TODAY) };
};
const covers = (id: string) => row(id).days.slice(1).map((d) => Math.round(d.cover * 100) / 100);

describe("the forecast row over the 2026-11-28 feed", () => {
  it("pins the coverage of the near-threshold groups", () => {
    expect(FORECAST_SURE_COVER).toBe(0.5);
    expect(covers("HARR")).toEqual([0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05]);
    expect(covers("OKAN")).toEqual([0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08]);
    expect(covers("DUNC")).toEqual([0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42]);
    expect(covers("COMX")).toEqual([0.47, 0.47, 0.47, 0.43, 0.43, 0.43, 0.43]);
    expect(covers("CAMB")).toEqual([0.52, 0.52, 0.52, 0.5, 0.5, 0.5, 0.5]);
    expect(covers("TOBA")).toEqual([0.53, 0.53, 0.53, 0.53, 0.53, 0.53, 0.53]);
  });
  it("(T2117) a day the feed is not sure of at the group's gauges is pale, a day ahead and in flow alone", () => {
    const g = fx.groups["TOBA"]!, stations = structuredClone(fx.stations) as Record<string, { ahead?: Record<string, { far?: true; apart?: true }> }>;
    for (const m of g.members) for (const [n, mark] of [["2", "far"], ["3", "apart"]] as const) if (stations[m.station]?.ahead?.[n]) stations[m.station]!.ahead![n]![mark] = true;
    const doubts = (q: "discharge" | "level") => basinForecastDays(g.members, { stations } as unknown as typeof idx, q, 4)!.map((d) => d.doubt ?? false);
    expect([doubts("discharge"), doubts("level")]).toEqual([[false, false, true, true, false], Array(5).fill(false)]);
  });
  it("the four are pale all week, Campbell River and Toba Inlet are sure, and the sure groups are sure", () => {
    const states = (id: string) => row(id).vm.tiles.slice(1).map((t) => t.state);
    for (const id of ["HARR", "OKAN", "DUNC", "COMX"]) expect(states(id), id).toEqual(Array(7).fill("unsure"));
    expect(states("TOBA")).toEqual(Array(7).fill("sure"));
    expect(states("CAMB")).toEqual(Array(7).fill("sure"));      // 0.50 is the line: sure at it
    for (const id of ["GUIC", "SHUL", "COWN"]) expect(states(id), id).toEqual(Array(7).fill("sure"));
  });
  it("the finished sentences, whole", () => {
    const said = (id: string) => row(id).vm.sentence;
    expect(said("HARR")).toBe("Harrison River: high now, forecast unsure");
    expect(said("OKAN")).toBe("Okanagan River: very low now, forecast unsure");
    expect(said("DUNC")).toBe("Duncan Lake: normal now, forecast unsure");
    expect(said("COMX")).toBe("Comox: very high now, forecast unsure");
    expect(said("CAMB")).toBe("Campbell River: very high now, high from Sun, normal from Wed");
    expect(said("TOBA")).toBe("Toba Inlet: high now, very high on Tue, high from Wed");
    expect(said("COWN")).toBe("Cowichan: high now, then goes up and down between normal and very high");   // its gauges flip between clamp values day to day (publisher side)
    expect(said("GUIC")).toBe("Guichon Creek: low all week");
  });
  it("Toba Inlet: the group's Now is from its 4 gauges", () => {
    const { days, vm } = row("TOBA");
    expect(days[0]!.percentile).toBeCloseTo(0.855, 3);          // High
    expect(vm.tiles[0]!.word).toBe("High");                      // the Now tile keeps the group's full Now
    expect(vm.tiles[1]!.move).toBeNull();                        // (T1299) this feed is from before the move: no arrow
  });
  it("(T1863) every day of the row is the map's own colour of that watershed on that day", () => {
    for (const id of Object.keys(fx.groups)) for (const q of ["discharge", "level"] as const) {
      const members = fx.groups[id]!.members;
      const map = Array.from({ length: FORECAST_ROW_DAYS + 1 }, (_, d) => basinStandings(new Map([[id, members]]), idx, q, d as Horizon).get(id) ?? null);
      expect(basinForecastDays(members, idx, q, FORECAST_ROW_DAYS)!.map((d) => d.percentile), `${id} ${q}`).toEqual(map);
    }
  });
  it("(T1299) the feed's move reaches the tiles through the group: Flow only, an older feed none", () => {
    expect(row("COWN").vm.moves).toBe(false);
    // the same feed with every Cowichan gauge's day 1 up by half and day 2 down by a tenth
    type Row = { ahead?: Record<string, Record<string, unknown>> };
    const stations = structuredClone(fx.stations) as Record<string, Row>;
    for (const m of fx.groups.COWN!.members) {
      const ah = stations[m.station as string]?.ahead;
      if (ah?.["1"]?.discharge !== undefined) ah["1"].move = 1.5;
      if (ah?.["2"]?.discharge !== undefined) ah["2"].move = 0.9;
    }
    const moved = { stations } as unknown as Parameters<typeof basinForecastDays>[1];
    const days = basinForecastDays(fx.groups.COWN!.members, moved, "discharge", FORECAST_ROW_DAYS)!;
    expect(days[1]!.move).toBeCloseTo(1.5, 10);
    expect(days[2]!.move).toBeCloseTo(0.9, 10);
    expect(days[3]!.move).toBeNull();
    const vm = forecastRowVM("Cowichan", days, 0 as Horizon, "discharge", TODAY);
    expect(vm.tiles.slice(0, 4).map((t) => t.move)).toEqual([null, "upLot", "down", null]);
    expect(vm.moves).toBe(true);
    const level = basinForecastDays(fx.groups.COWN!.members, moved, "level", FORECAST_ROW_DAYS)!;
    expect(level.every((d) => d.move === null)).toBe(true);
  });
  it("Level: the feed has no level forecast, so the row says no forecast for level", () => {
    const v = row("COWN", "level").vm;
    expect(v.note).toBe("No forecast for level");
    expect(v.tiles.slice(1).every((t) => t.state === "missing")).toBe(true);
  });
  it("an absent feed is offline, not 'no reading'", () => {
    const none = basinForecastDays(fx.groups.COWN!.members, null as never, "discharge", FORECAST_ROW_DAYS);
    expect(none).toBeNull();
    expect(forecastRowVM("X", none, 0, "discharge", TODAY)).toMatchObject({ offline: true, sentence: "Could not load the river readings" });
  });
});

describe("(T2103) the feed's marks reach the row", () => {
  const members = [{ station: "A", areaKm2: 100, years: { discharge: 40, level: 40 } }] as unknown as BasinMember[];
  const feed = (day: object, change: object) => ({ stations: { A: { percentile: 0.5, discharge: 0.5, parameter: "discharge", ahead: { 1: { discharge: 0.15, ...day } }, change } } }) as unknown as typeof idx;
  it("far or apart: the day is pale, as the river's page says it is not sure", () => {
    for (const mark of [{ far: true }, { apart: true }]) expect(basinForecastDays(members, feed(mark, {}), "discharge", 1)![1]!.doubt).toBe(true);
    expect(basinForecastDays(members, feed({}, {}), "discharge", 1)![1]!.doubt).toBeUndefined();
  });
  it("the change is the map's own value for the group, with its mark and its last day", () => {
    const c = codedChange(1.5), f = feed({}, { discharge: c, far: true, ends: "2026-12-03" });
    expect(basinChange(members, f)).toEqual({ percentile: basinStandings(new Map([["g", members]]), f, "discharge", "change").get("g"), unsure: true, ends: "2026-12-03" });
    expect(basinChange(members, feed({}, { discharge: c }))).toMatchObject({ unsure: false, ends: null });
    expect(basinChange(members, feed({}, { discharge: c, lowWater: true }))).toMatchObject({ unsure: true });   // a rise ELF alone gives
    expect(basinChange(members, feed({}, { discharge: codedChange(0.7), lowWater: true }))).toMatchObject({ unsure: false });
    expect(basinChange(members, feed({}, {}))).toMatchObject({ percentile: null });
  });
  it("the last day is that of the gauges that vote: none with too short a record, or no catchment beside one that has", () => {
    const row = (ends?: string) => ({ percentile: 0.5, discharge: 0.5, parameter: "discharge", change: { discharge: codedChange(1.5), ...(ends ? { ends } : {}) } });
    const f = { stations: { A: row("2026-12-03"), B: row("2026-12-08") } } as unknown as typeof idx;
    const beside = (o: object) => basinChange([...members, { ...members[0]!, station: "B", ...o }] as unknown as BasinMember[], f)!.ends;
    expect(beside({})).toBe("2026-12-08");
    expect(beside({ years: { discharge: 1, level: 1 } })).toBe("2026-12-03");
    expect(beside({ areaKm2: null })).toBe("2026-12-03");
  });
});
