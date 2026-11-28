/**
 * (T1189) THE FORECAST ROW: the short band words, the pale-day constant and its coverage, the tiles, the arrows, the
 * sentence rules, the explicit no-forecast states. Whole strings are pinned (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { ALL_WEEK_FROM, FORECAST_ROW_DAYS, forecastRowVM, forecastSentence, temperatureFootVM } from "./basinDays";
import { BAND_SHORT_ORDER, FORECAST_PALE_WORD, bandShort } from "./standing";
import { FORECAST_SURE_COVER, forecastGroup, type ForecastGauge, type GroupForecastDay } from "./trust";

// bands: very low / low / normal / high / very high
const VL = 0.05, LO = 0.15, NO = 0.5, HI = 0.8, VH = 0.95;
const TODAY = new Date(2026, 10, 28, 12); // Sat 28 Nov 2026
const days = (ps: readonly (number | null)[], cover: number | readonly number[] = 1): GroupForecastDay[] =>
  ps.map((p, d) => ({ day: d, percentile: p, cover: d === 0 ? null : typeof cover === "number" ? cover : cover[d - 1]! }));
const vm = (ps: readonly (number | null)[], cover: number | readonly number[] = 1, q: "discharge" | "level" = "discharge") =>
  forecastRowVM("Cowichan", days(ps, cover), 0, q, TODAY);
const g = (area: number | null, readings: (number | null)[], years = 60): ForecastGauge => ({ areaKm2: area, years, readings });

describe("the short band words", () => {
  it("are the five words, low to high, once", () => {
    expect(BAND_SHORT_ORDER.map((s) => bandShort(s))).toEqual(["Very low", "Low", "Normal", "High", "Very high"]);
    expect(bandShort("no-record")).toBeNull();
  });
  it("the pale day's label is one named word, said as coverage not shakiness", () => {
    expect(FORECAST_PALE_WORD).toBe("forecast unsure");
  });
});

describe("FORECAST_SURE_COVER (PROPOSAL 0.5) and the coverage", () => {
  it("MUTATION PIN: the constant is 0.5, and the line falls exactly at it", () => {
    expect(FORECAST_SURE_COVER).toBe(0.5);
    const at = (cover: number) => vm([NO, NO, NO], [cover, cover]).tiles[1]!.state;
    expect(at(0.5)).toBe("sure");
    expect(at(0.4999)).toBe("unsure");
  });
  it("is the share of Now's weight carried by the gauges that forecast, the same gauges every day (Harrison's shape)", () => {
    // a big mainstem gauge reports now and forecasts nothing; a small creek forecasts every day
    const out = forecastGroup([g(900, [VH, null, null]), g(100, [LO, HI, VL])], 2);
    expect(out.map((d) => d.cover)).toEqual([null, 0.1, 0.1]);
    expect(out[1]!.percentile).toBeCloseTo(HI, 6);   // the creek alone speaks, and is called unsure by its cover
  });
  it("uses one steady set: a gauge in the day-1 set returns after a gap; one outside it never joins", () => {
    const out = forecastGroup([g(100, [NO, NO, null, NO]), g(100, [NO, NO, NO, NO]), g(100, [NO, null, NO, NO])], 3);
    expect(out.map((d) => d.cover)).toEqual([null, 2 / 3, 1 / 3, 2 / 3]);   // g3 has no day 1: day 3 is not its to speak
  });
  it("one gauge: sure when it forecasts, nothing when it does not", () => {
    expect(forecastGroup([g(50, [VH, HI])], 1).map((d) => d.cover)).toEqual([null, 1]);
    const none = forecastGroup([g(50, [VH, null])], 1);
    expect(none[1]).toEqual({ day: 1, percentile: null, cover: 0 });
  });
  it("no gauge reporting now: Now has no percentile and every cover is 0", () => {
    const out = forecastGroup([g(50, [null, HI, HI])], 2);
    expect(out[0]!.percentile).toBeNull();
    expect(out.map((d) => d.cover)).toEqual([null, 0, 0]);
  });
  it("a gauge with too short a record weighs nothing; a group reporting no catchment splits equally", () => {
    expect(forecastGroup([g(100, [NO, NO], 1), g(100, [NO, null])], 1)[1]!.cover).toBe(0);
    expect(forecastGroup([g(null, [NO, NO]), g(null, [NO, null])], 1)[1]!.cover).toBe(0.5);
  });
  it("is clamped to 1 when a gauge forecasts but does not report", () => {
    expect(forecastGroup([g(100, [NO, NO]), g(100, [null, NO])], 1)[1]!.cover).toBe(1);
  });
});

describe("the tiles", () => {
  it("are Now + 7 days, named by weekday from the day passed in", () => {
    const row = vm([HI, HI, HI, HI, HI, HI, HI, HI]);
    expect(FORECAST_ROW_DAYS).toBe(7);
    expect(row.tiles.map((t) => t.chip)).toEqual(["Now", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(row.tiles.map((t) => t.state)).toEqual(["now", ...Array(7).fill("sure")]);
    expect(row.tiles[0]!.word).toBe("High");
  });
  it("days 9-10 are not in the row, and days the group does not have are missing, never a default", () => {
    const row = vm([HI, HI, HI]);                       // only days 1-2 given
    expect(row.tiles).toHaveLength(8);
    expect(row.tiles.slice(3).every((t) => t.state === "missing" && t.standing === null && t.word === null)).toBe(true);
    expect(row.tiles[3]!.label).toBe("Tue: no gauge forecasts this day");
  });
  it("arrows are against the day before: up, down, same (SAME_BAND: the same band), none after a gap", () => {
    const row = vm([NO, HI, HI, NO, null, LO, VL, VL]);
    expect(row.tiles.map((t) => t.trend)).toEqual([null, "up", "same", "down", null, null, "down", "same"]);
  });
  it("a pale day keeps its band and says so aloud", () => {
    const row = vm([HI, LO], 0.3);
    expect(row.tiles[1]).toMatchObject({ state: "unsure", standing: "below", word: "Low", trend: "down" });
    expect(row.tiles[1]!.label).toBe("Sun: low, down from the day before, forecast unsure");
    expect(row.paleKey).toBe("Pale days: forecast unsure");
  });
  it("the picked day is the one showing", () => {
    const row = forecastRowVM("X", days([HI, HI]), 1, "discharge", TODAY);
    expect(row.tiles.filter((t) => t.on).map((t) => t.chip)).toEqual(["Sun"]);
    expect(row.tiles[1]!.label).toBe("Sun: high, same as the day before, showing");
  });
  it("the key is the five words in order", () => {
    expect(vm([HI]).key.map((k) => k.word)).toEqual(["Very low", "Low", "Normal", "High", "Very high"]);
  });
});

describe("the sentence (rules: see ALL_WEEK_FROM)", () => {
  const s = (ps: (number | null)[], cover: number | readonly number[] = 1, name = "Cowichan") =>
    forecastSentence(name, forecastRowVM(name, days(ps, cover), 0, "discharge", TODAY).tiles);
  it("NO_NOW", () => expect(s([null, HI, HI])).toBe("Cowichan: no reading now"));
  it("NO_FORECAST", () => expect(s([VH])).toBe("Cowichan: very high now, no forecast"));
  it("ALL_PALE (days exist, none sure)", () => expect(s([HI, LO, LO, LO], 0.2, "Harrison River")).toBe("Harrison River: high now, forecast unsure"));
  it("HOLDS all week / through a day", () => {
    expect(ALL_WEEK_FROM).toBe(6);
    expect(s([HI, HI, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: high all week");
    expect(s([HI, HI, HI, HI, HI, null, null, null])).toBe("Cowichan: high through Wed");
  });
  it("a pale tail is not read: the span stops at the last sure day", () => {
    expect(s([HI, HI, HI, HI, HI, HI, HI, HI], [1, 1, 1, 0.2, 0.2, 0.2, 0.2])).toBe("Cowichan: high through Tue");
  });
  it("TWO_BANDS on one side of normal, nearer normal first", () => {
    expect(s([HI, VH, HI, VH, HI, VH, HI, VH])).toBe("Cowichan: high to very high all week");
    expect(s([LO, VL, LO, VL, LO, VL, LO, VL])).toBe("Cowichan: low to very low all week");
  });
  it("UP_AND_DOWN", () => expect(s([HI, LO, HI, LO, HI, LO, HI, LO])).toBe("Cowichan: high now, then up and down"));
  it("THEN: the middle sure day against Now", () => {
    expect(s([NO, LO, LO, LO, LO, LO, LO, LO], 1, "Chilliwack River")).toBe("Chilliwack River: normal now, then low");
    expect(s([NO, NO, NO, NO, HI, HI, HI, HI])).toBe("Cowichan: normal now, then high");
    expect(s([HI, HI, NO, NO, NO, NO, NO, NO])).toBe("Cowichan: high now, then normal");
  });
  it("a one-gauge group says what it says", () => {
    expect(forecastRowVM("Creek", forecastGroup([g(10, [HI, HI, HI, HI, HI, HI, HI, HI])], 7), 0, "discharge", TODAY).sentence)
      .toBe("Creek: high all week");
  });
});

describe("Level and Temp", () => {
  it("Level: Now has a tile, the rest are missing, and the line says it", () => {
    const row = vm([VH, null, null, null, null, null, null, null], 0, "level");
    expect(row.note).toBe("No forecast for level");
    expect(row.sentence).toBe("Cowichan: very high now, no forecast");
    expect(row.tiles.slice(1).every((t) => t.state === "missing")).toBe(true);
    expect(row.paleKey).toBeNull();
  });
  it("a flow row with forecasts has no note", () => expect(vm([HI, HI]).note).toBeNull());
  it("Temp: current bands only, no group sentence", () => {
    expect(temperatureFootVM()).toEqual({
      title: "Water temperature now", note: "No forecast for temperature",
      key: [{ band: "cool", label: "under 18 °C" }, { band: "warm", label: "18–20 °C" }, { band: "critical", label: "20 °C and over" }],
    });
  });
});
