/**
 * (T1189) THE FORECAST ROW: the short band words, the pale-day constant and its coverage, the tiles, the arrows, the
 * sentence rules (listed at `FORECAST_ROW_DAYS` in basinDays.ts), the explicit no-forecast states. Whole strings are pinned
 * (AGENTS 33). The week-shape cases are the reviewer's real misreadings (each said something false before the rework).
 */
import { describe, expect, it } from "vitest";
import { dayMove, FORECAST_ROW_DAYS, forecastRowVM, MOVE_A_LITTLE, MOVE_A_LOT, temperatureFootVM } from "./basinDays";
import { BAND_SHORT_ORDER, FORECAST_PALE_KEY, FORECAST_PALE_WORD, bandShort } from "./standing";
import { FORECAST_SURE_COVER, forecastGroup, MOVE_SURE_COVER, type ForecastGauge, type GroupForecastDay } from "./trust";

// bands: very low / low / normal / high / very high
const VL = 0.05, LO = 0.15, NO = 0.5, HI = 0.8, VH = 0.95;
const TODAY = new Date(2026, 10, 28, 12); // Sat 28 Nov 2026
type Opts = { cover?: number | readonly number[]; steady?: number | null; elsewhere?: readonly number[]; unweighed?: readonly number[];
              /** (T1299) the group's flow move per day (index 0 Now, unused) */
              moves?: readonly (number | null)[] };
const days = (ps: readonly (number | null)[], o: Opts = {}): GroupForecastDay[] =>
  ps.map((p, d) => {
    const c = o.cover ?? 1;
    return { day: d, percentile: p, elsewhere: (o.elsewhere ?? []).includes(d), unweighed: (o.unweighed ?? []).includes(d),
             cover: d === 0 ? null : typeof c === "number" ? c : c[d - 1]!,
             steadyPercentile: d === 0 ? (o.steady === undefined ? p : o.steady) : null, move: d === 0 ? null : o.moves?.[d] ?? null };
  });
const vm = (ps: readonly (number | null)[], o: Opts = {}, q: "discharge" | "level" = "discharge", on = 0 as const) =>
  forecastRowVM("Cowichan", days(ps, o), on, q, TODAY);
const said = (ps: readonly (number | null)[], o: Opts = {}) => vm(ps, o).sentence;
const g = (area: number | null, readings: (number | null)[], years = 60): ForecastGauge => ({ areaKm2: area, years, readings });

describe("the short band words", () => {
  it("are the five words, low to high, once", () => {
    expect(BAND_SHORT_ORDER.map((s) => bandShort(s))).toEqual(["Very low", "Low", "Normal", "High", "Very high"]);
    expect(bandShort("no-record")).toBeNull();
  });
  it("the pale day's label and key line are the owner's plain words (T1544)", () => {
    expect(FORECAST_PALE_WORD).toBe("forecast unsure");
    expect(FORECAST_PALE_KEY).toBe("Pale days mean the forecast is unsure");
  });
});

describe("FORECAST_SURE_COVER (PROPOSAL 0.5) and the coverage", () => {
  it("MUTATION PIN: the constant is 0.5, and the line falls exactly at it", () => {
    expect(FORECAST_SURE_COVER).toBe(0.5);
    const at = (cover: number) => vm([NO, NO, NO], { cover }).tiles[1]!.state;
    expect(at(0.5)).toBe("sure");
    expect(at(0.4999)).toBe("unsure");
  });
  it("is the share of Now's weight carried by the gauges that forecast, the same gauges every day (Harrison's shape)", () => {
    const out = forecastGroup([g(900, [VH, null, null]), g(100, [LO, HI, VL])], 2);
    expect(out.map((d) => d.cover)).toEqual([null, 0.1, 0.1]);
    expect(out[1]!.percentile).toBeCloseTo(HI, 6);
  });
  it("one steady set: it needs Now AND day 1; a gauge in it returns after a gap, one outside never joins", () => {
    const out = forecastGroup([g(100, [NO, NO, null, NO]), g(100, [NO, NO, NO, NO]), g(100, [NO, null, NO, NO]), g(100, [null, NO, NO, NO])], 3);
    expect(out.map((d) => d.cover)).toEqual([null, 2 / 3, 1 / 3, 2 / 3]);   // g3 has no day 1, g4 no Now: both outside the set
    expect(out.map((d) => d.elsewhere)).toEqual([false, true, true, true]);
  });
  it("coverage never passes 1: a gauge that forecasts but does not report now is outside the set", () => {
    const out = forecastGroup([g(100, [NO, NO]), g(100, [null, NO])], 1);
    expect(out[1]).toMatchObject({ cover: 1, elsewhere: true });
  });
  it("Now's two votes: the group's full Now and the steady set's own", () => {
    const out = forecastGroup([g(100, [HI, VH]), g(100, [LO, null])], 1);
    expect(out[0]!.steadyPercentile).toBeCloseTo(HI, 6);   // only the first gauge forecasts
    expect(out[0]!.percentile!).toBeLessThan(HI - 0.05);     // the full Now includes the low gauge
  });
  it("one gauge: sure when it forecasts, nothing when it does not", () => {
    expect(forecastGroup([g(50, [VH, HI])], 1).map((d) => d.cover)).toEqual([null, 1]);
    expect(forecastGroup([g(50, [VH, null])], 1)[1]).toMatchObject({ day: 1, percentile: null, cover: 0 });
  });
  it("no gauge reporting now: Now has no percentile and every cover is 0", () => {
    const out = forecastGroup([g(50, [null, HI, HI])], 2);
    expect(out[0]).toMatchObject({ percentile: null, steadyPercentile: null });
    expect(out.map((d) => d.cover)).toEqual([null, 0, 0]);
  });
  it("a gauge with too short a record weighs nothing; a group reporting no catchment splits equally", () => {
    expect(forecastGroup([g(100, [NO, NO], 1), g(100, [NO, null])], 1)[1]!.cover).toBe(0);
    expect(forecastGroup([g(null, [NO, NO]), g(null, [NO, null])], 1)[1]!.cover).toBe(0.5);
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
  it("the chips run over a month end and a year end", () => {
    const chips = (d: Date) => forecastRowVM("X", days([HI, HI]), 0, "discharge", d).tiles.map((t) => t.chip);
    expect(chips(new Date(2026, 11, 29, 12))).toEqual(["Now", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"]);   // Dec 29 .. Jan 5
    expect(chips(new Date(2026, 10, 29, 23, 30))).toEqual(["Now", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]); // Nov 29 .. Dec 6
    expect(chips(new Date(2028, 1, 27, 12))).toEqual(["Now", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);      // a leap Feb
  });
  it("days 9-10 are not in the row, and a day nobody forecasts is missing, never a default", () => {
    const row = vm([HI, HI, HI]);
    expect(row.tiles).toHaveLength(8);
    expect(row.tiles.slice(3).every((t) => t.state === "missing" && t.standing === null && t.word === null)).toBe(true);
    expect(row.tiles[3]!.label).toBe("Tue: no gauge forecasts this day");
  });
  it("a day only OTHER gauges forecast says so, and the note does not claim there is no forecast", () => {
    const row = vm([HI, null, null, null, null, null, null, null], { elsewhere: [1, 2, 3, 4, 5, 6, 7] });
    expect(row.tiles[1]!.label).toBe("Sun: only other gauges forecast this day");
    expect(row.note).toBe("Too few gauges forecast flow here");
    expect(row.sentence).toBe("Cowichan: high now, forecast unsure");
    expect(vm([HI, null, null, null, null, null, null, null], { elsewhere: [4, 5] }).tiles[4]!.label).toBe("Wed: only other gauges forecast this day");
  });
  it("(T1299) a move is a little from x1.1 and a lot from x1.5, the same size down; a bound is the bigger move", () => {
    expect([1.5, 1.4999, 1.1, 1.0999, 1, 1 / 1.0999, 1 / 1.1, 1 / 1.4999, 1 / 1.5, 0.2].map(dayMove))
      .toEqual(["upLot", "up", "up", "same", "same", "same", "down", "down", "downLot", "downLot"]);
    // (T1299 review) the feed's 4-decimal spelling of the down bounds is still the bigger move
    expect([0.6667, 0.6668, 0.9091, 0.9092].map(dayMove)).toEqual(["downLot", "down", "down", "same"]);
    expect([null, undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY].map(dayMove)).toEqual([null, null, null, null, null, null]);
    expect([MOVE_A_LITTLE, MOVE_A_LOT]).toEqual([1.1, 1.5]);
  });
  it("(T1299) the arrows are the flow's move, never the band: none on Now, a missing day or Level", () => {
    const moves = [null, 2, 1.2, 1, 0.85, 0.5, 3, 1.05];
    const row = vm([NO, VH, NO, NO, NO, VL, HI, null], { moves });
    expect(row.tiles.map((t) => t.move)).toEqual([null, "upLot", "up", "same", "down", "downLot", "upLot", null]);
    expect([row.moves, row.moveLine]).toEqual([true, true]);
    expect(vm([NO, VH, NO], { moves }, "level").tiles.every((t) => t.move === null)).toBe(true);
    expect([vm([NO, VH, NO], { moves }, "level").moves, vm([NO, VH, NO], { moves }, "level").moveLine]).toEqual([false, false]);
    // a feed from before T1299 carries no move: no arrow, no arrow key
    expect(vm([NO, HI, LO]).tiles.every((t) => t.move === null)).toBe(true);
    expect([vm([NO, HI, LO]).moves, vm([NO, HI, LO]).moveLine]).toEqual([false, true]);
  });
  it("(T1299) a pale day keeps its arrows", () => {
    expect(vm([HI, LO], { cover: 0.2, moves: [null, 0.5] }).tiles[1]).toMatchObject({ state: "unsure", move: "downLot" });
  });
  it("(T1299) the group's move is the voting gauges' moves, logs averaged by the vote's weights", () => {
    const mg = (area: number, readings: (number | null)[], moves: (number | null)[]): ForecastGauge => ({ areaKm2: area, years: 60, readings, moves });
    const out = forecastGroup([mg(100, [NO, NO, NO], [null, 2, 1.2]), mg(300, [NO, NO, null], [null, 1, 3]), mg(50, [NO, NO, NO], [null, null, null])], 2);
    expect(out[0]!.move).toBeNull();
    expect(out[1]!.move).toBeCloseTo(2 ** (100 / 400), 10);   // the moveless gauge is left out of the mean, never read as "no move"
    expect(out[2]!.move).toBeCloseTo(1.2, 10);                // the second gauge does not vote day 2: its move is not read
    expect(forecastGroup([g(100, [NO, NO])], 1)[1]!.move).toBeNull();
    expect(forecastGroup([mg(100, [NO, null], [null, 2])], 1)[1]!.move).toBeNull();
  });
  it("(T1299 review) a group's move needs the gauges with a move to hold half the day's vote (MOVE_SURE_COVER)", () => {
    const mg = (area: number, moves: (number | null)[]): ForecastGauge => ({ areaKm2: area, years: 60, readings: [NO, NO], moves });
    expect(MOVE_SURE_COVER).toBe(0.5);
    // a creek's x2 never speaks for the river that votes the day with no move
    expect(forecastGroup([mg(10_000, [null, null]), mg(50, [null, 2])], 1)[1]!.move).toBeNull();
    // at exactly half it speaks; just under it does not
    expect(forecastGroup([mg(100, [null, null]), mg(100, [null, 2])], 1)[1]!.move).toBeCloseTo(2, 10);
    expect(forecastGroup([mg(101, [null, null]), mg(100, [null, 2])], 1)[1]!.move).toBeNull();
  });
  it("a missing day's label is true: no steady set, short record", () => {
    const none = forecastRowVM("X", [{ day: 0, percentile: HI, cover: null, steadyPercentile: null, elsewhere: false, unweighed: false, move: null },
      { day: 1, percentile: null, cover: 0, steadyPercentile: null, elsewhere: true, unweighed: false, move: null }], 0, "discharge", TODAY);
    expect(none.tiles[1]!.label).toBe("Sun: only gauges with no reading today forecast this day");
    expect(vm([HI, null], { unweighed: [1] }).tiles[1]!.label).toBe("Sun: only gauges with too few years of data forecast this day");
    const g1 = forecastGroup([g(100, [HI, HI], 1)], 1)[1]!;
    expect(g1).toMatchObject({ percentile: null, unweighed: true });
  });
  it("a pale day keeps its band and says so aloud", () => {
    const row = vm([HI, LO], { cover: 0.3, moves: [null, 0.8] });
    expect(row.tiles[1]!.label).toBe("Sun: low, flow down a little from the day before, forecast unsure");
    expect(vm([HI, LO], { cover: 0.3 }).tiles[1]!.label).toBe("Sun: low, forecast unsure");
    expect(row.paleKey).toBe("Pale days mean the forecast is unsure");
  });
  it("the picked day is the one showing", () => {
    const row = forecastRowVM("X", days([HI, HI], { moves: [null, 1.02] }), 1, "discharge", TODAY);
    expect(row.tiles.filter((t) => t.on).map((t) => t.chip)).toEqual(["Sun"]);
    expect(row.tiles[1]!.label).toBe("Sun: high, flow about the same as the day before, showing");
    expect(forecastRowVM("X", days([HI, VH, VH], { moves: [null, 1.6, 0.6] }), 0, "discharge", TODAY).tiles.slice(1, 3).map((t) => t.label))
      .toEqual(["Sun: very high, flow up a lot from the day before", "Mon: very high, flow down a lot from the day before"]);
    expect(forecastRowVM("X", days([HI, HI], { moves: [null, 1.2] }), 0, "discharge", TODAY).tiles[1]!.label)
      .toBe("Sun: high, flow up a little from the day before");
  });
  it("a forecast day with a value and no coverage is a bug, refused", () => {
    expect(() => forecastRowVM("X", [{ day: 0, percentile: HI, cover: null, steadyPercentile: HI, elsewhere: false, unweighed: false, move: null },
      { day: 1, percentile: HI, cover: null, steadyPercentile: null, elsewhere: false, unweighed: false, move: null }], 0, "discharge", TODAY)).toThrow(/no coverage/);
  });
  it("the key is the five words in order", () => {
    expect(vm([HI]).key.map((k) => k.word)).toEqual(["Very low", "Low", "Normal", "High", "Very high"]);
  });
});

describe("the sentence", () => {
  it("NO_NOW", () => expect(said([null, HI, HI])).toBe("Cowichan: no reading now"));
  it("NO_SURE: no forecast, or pale days", () => {
    expect(said([VH])).toBe("Cowichan: very high now, no forecast");
    expect(said([HI, LO, LO, LO], { cover: 0.2 })).toBe("Cowichan: high now, forecast unsure");
  });
  it("offline is its own state, not 'no reading now'", () => {
    const v = forecastRowVM("Cowichan", null, 0, "discharge", TODAY);
    expect(v).toMatchObject({ offline: true, sentence: "Cowichan: no live gauge data", tiles: [], note: null });
    expect(vm([HI]).offline).toBe(false);
  });
  it("HOLDS: all week only when the run reaches the row's last day, else through the last sure day", () => {
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: high all week");
    expect(said([HI, HI, HI, HI, HI, null, null, null])).toBe("Cowichan: high until the end of Wed");
    expect(said([HI, HI])).toBe("Cowichan: high until the end of Sun");            // one sure day
    expect(said([HI, HI, HI, HI, HI, HI, HI, null])).toBe("Cowichan: high until the end of Fri");
  });
  it("the reading stops at the first day that is not sure (no 'all week' across a pale hole)", () => {
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 0.2, 0.2, 0.2, 1, 1] })).toBe("Cowichan: high until the end of Mon");
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 1, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: high until the end of Tue");
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { cover: [0.2, 1, 1, 1, 1, 1, 1] })).toBe("Cowichan: high now, forecast unsure");
  });
  describe("the reviewer's weeks, each said something false before", () => {
    it("a flood early in an otherwise normal week", () => expect(said([NO, VH, VH, VH, NO, NO, NO, NO]))
      .toBe("Cowichan: normal now, very high from Sun, normal from Wed"));
    it("a flood at the end", () => expect(said([NO, NO, NO, NO, NO, VH, VH, VH]))
      .toBe("Cowichan: normal now, very high from Thu"));
    it("a high week with a very high spell then back to normal", () => expect(said([HI, VH, VH, VH, HI, NO, NO, NO]))
      .toBe("Cowichan: high now, very high from Sun, high on Wed, normal from Thu"));
    it("a steady fall is not up and down", () => expect(said([VH, HI, NO, LO, LO, LO, LO, LO]))
      .toBe("Cowichan: very high now, high on Sun, normal on Mon, low from Tue"));
    it("a week that ends very low is not 'then normal'", () => expect(said([LO, NO, NO, NO, NO, VL, VL, VL]))
      .toBe("Cowichan: low now, normal from Sun, very low from Thu"));
    it("a fall that holds reads from where it falls (very high now, high all week: not 'high to very high')", () =>
      expect(said([VH, HI, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: very high now, high from Sun"));
    it("a rise that holds reads the same way round", () =>
      expect(said([HI, VH, VH, VH, VH, VH, VH, VH])).toBe("Cowichan: high now, very high from Sun"));
  });
  it("UP_AND_DOWN only when the direction reverses at least twice", () => {
    expect(said([HI, LO, HI, LO, HI, LO, HI, LO])).toBe("Cowichan: high now, then goes up and down between low and high");
    expect(said([HI, NO, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: high now, normal on Sun, high from Mon");
  });
  it("a flood in the middle is named, and the end after it", () => {
    expect(said([NO, NO, VH, NO, NO, NO, NO, NO])).toBe("Cowichan: normal now, very high on Mon, normal from Tue");
    expect(said([LO, NO, VH, VH, NO, NO, NO, NO])).toBe("Cowichan: low now, normal on Sun, very high from Mon, normal from Wed");
  });
  it("two Nows in different bands: the sentence reads the group's Now, never a phantom start clause", () => {
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { steady: VH })).toBe("Cowichan: high all week");
    expect(said([NO, NO, LO, VL, LO, LO, LO, LO], { steady: HI })).toBe("Cowichan: normal now, low on Mon, very low on Tue, low from Wed");
    expect(said([HI, VH, VH, VH, VH, VH, VH, VH], { steady: VH })).toBe("Cowichan: high now, very high from Sun");
  });
  it("BOUND: a sure run that ends before the last day closes the sentence with 'through'", () => {
    expect(said([NO, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 1, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high from Sun until the end of Tue");
    expect(said([NO, NO, HI, LO, LO, LO, LO, LO], { cover: [1, 1, 0.2, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high on Mon");
    expect(said([NO, HI, VH, VH, VH, NO, NO, NO], { cover: [1, 1, 1, 1, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high on Sun, very high from Mon until the end of Wed");
  });
  it("a change on the run's only day reads 'on', not 'from … through' the same day", () => {
    expect(said([HI, NO, NO], { cover: [1, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: high now, normal on Sun");
  });
  it("UP_AND_DOWN names both ends of the range, so no extreme hides", () => {
    expect(said([NO, LO, NO, VH, VH, NO, NO, NO])).toBe("Cowichan: normal now, then goes up and down between low and very high");
    expect(said([NO, HI, NO, VL, VL, NO, NO, NO])).toBe("Cowichan: normal now, then goes up and down between very low and high");
    expect(said([NO, LO, NO, VH, VH, NO, NO, NO], { cover: [1, 1, 1, 1, 1, 0.2, 0.2] }))
      .toBe("Cowichan: normal now, then goes up and down between low and very high until the end of Thu");
    expect(said([HI, LO, HI, LO, HI, LO, HI, LO])).toBe("Cowichan: high now, then goes up and down between low and high");
  });
  it("at most three 'from' clauses in any week (every sure week, and every bounded one)", () => {
    const bands = [VL, LO, NO, HI, VH];
    let worst = 0;
    const walk = (n: number, acc: number[], cover: number[] | number) => {
      if (acc.length === n) { const w = said([bands[acc[0]!]!, ...acc.slice(1).map((i) => bands[i]!)], { cover }); worst = Math.max(worst, w.split(" from ").length - 1); return; }
      for (let i = 0; i < 5; i++) walk(n, [...acc, i], cover);
    };
    walk(8, [], 1);
    for (const k of [1, 3, 5]) walk(6, [], Array.from({ length: 7 }, (_, d) => (d < k ? 1 : 0.2)));
    expect(worst).toBe(3);
  });
  it("a one-gauge group says what it says", () => {
    expect(forecastRowVM("Creek", forecastGroup([g(10, [HI, HI, HI, HI, HI, HI, HI, HI])], 7), 0, "discharge", TODAY).sentence)
      .toBe("Creek: high all week");
  });
});

describe("Level and Temp", () => {
  it("Level: Now has a tile, the rest are missing, and the line says it", () => {
    const row = vm([VH, null, null, null, null, null, null, null], {}, "level");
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
