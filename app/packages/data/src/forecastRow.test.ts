/**
 * (T1189) THE FORECAST ROW OVER A RECORDED REAL FEED: a trimmed copy of the public gauge feed of 2026-11-28 (`dev/feeds/
 * forecast-row-2026-11-28.json`, with the watershed groups' members from the release bundle). It pins the four groups
 * that sat near `FORECAST_SURE_COVER` (Harrison 0.05, Okanagan River 0.08, Duncan Lake 0.42, Comox 0.43-0.47) and the two
 * that straddle it (Campbell River 0.52 then 0.50, Toba Inlet 0.53), so a change to the threshold, the weights or the steady
 * set shows up here. The feed carries no level forecast: the Level row says so.
 */
import { describe, expect, it } from "vitest";
import recorded from "../dev/feeds/forecast-row-2026-11-28.json";
import { FORECAST_ROW_DAYS, FORECAST_SURE_COVER, forecastRowVM, type Horizon } from "@app/core";
import { basinForecastDays } from "./standing";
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
const covers = (id: string) => row(id).days.slice(1).map((d) => Math.round(d.cover! * 100) / 100);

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
  it("the four are pale all week, Campbell River and Toba Inlet are sure, and the sure groups are sure", () => {
    const states = (id: string) => row(id).vm.tiles.slice(1).map((t) => t.state);
    for (const id of ["HARR", "OKAN", "DUNC", "COMX"]) expect(states(id), id).toEqual(Array(7).fill("unsure"));
    expect(states("TOBA")).toEqual(Array(7).fill("sure"));
    expect(states("CAMB")).toEqual(Array(7).fill("sure"));      // 0.50 is the line: sure at it
    for (const id of ["GUIC", "SHUL", "COWN"]) expect(states(id), id).toEqual(Array(7).fill("sure"));
  });
  it("the finished sentences, whole", () => {
    const said = (id: string) => row(id).vm.sentence;
    expect(said("HARR")).toBe("Harrison River: high now, forecast from few gauges");
    expect(said("OKAN")).toBe("Okanagan River: very low now, forecast from few gauges");
    expect(said("DUNC")).toBe("Duncan Lake: normal now, forecast from few gauges");
    expect(said("COMX")).toBe("Comox: very high now, forecast from few gauges");
    expect(said("CAMB")).toBe("Campbell River: very high now, high from Sun, normal from Wed");
    expect(said("TOBA")).toBe("Toba Inlet: high now, very high on Tue, high from Wed");
    expect(said("COWN")).toBe("Cowichan: high now, then goes up and down between normal and very high");   // its gauges flip between clamp values day to day (publisher side)
    expect(said("GUIC")).toBe("Guichon Creek: low all week");
  });
  it("Toba Inlet: the group's Now (4 gauges) and the 2 that forecast fall in different bands; both are pinned", () => {
    const { days, vm } = row("TOBA");
    expect(days[0]!.percentile).toBeCloseTo(0.855, 3);          // High
    expect(days[0]!.steadyPercentile).toBeCloseTo(0.916, 3);    // Very high
    expect(vm.tiles[0]!.word).toBe("High");                      // the Now tile keeps the group's full Now
    expect(vm.tiles[1]!.move).toBeNull();                        // (T1299) this feed is from before the move: no arrow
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
    expect(forecastRowVM("X", none, 0, "discharge", TODAY)).toMatchObject({ offline: true, sentence: "X: no gauge feed to read" });
  });
});
