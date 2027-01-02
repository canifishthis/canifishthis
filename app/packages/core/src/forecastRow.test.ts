/**
 * (T1189) THE FORECAST ROW: the short band words, the pale-day constant and its coverage, the tiles, the arrows, the
 * sentence rules (listed at `FORECAST_ROW_DAYS` in basinDays.ts), the explicit no-forecast states. Whole strings are pinned
 * (AGENTS 33). The week-shape cases are the reviewer's real misreadings (each said something false before the rework).
 */
import { describe, expect, it } from "vitest";
import { codedChange } from "./change";
import { dayMove, FORECAST_ROW_DAYS, forecastRowVM, MOVE_A_LITTLE, MOVE_A_LOT, temperatureFootVM } from "./basinDays";
import { BAND_SHORT_ORDER, FORECAST_PALE_KEY, FORECAST_PALE_WORD, bandShort } from "./standing";
import { basinStanding, FORECAST_SURE_COVER, forecastGroup, MOVE_SURE_COVER, type ForecastGauge, type GroupForecastDay } from "./trust";

// bands: very low / low / normal / high / very high
const VL = 0.05, LO = 0.15, NO = 0.5, HI = 0.8, VH = 0.95;
const TODAY = new Date(2026, 10, 28, 12); // Sat 28 Nov 2026
type Opts = { cover?: number | readonly number[]; /** Now's own cover (T1863) */ now?: number; unweighed?: readonly number[];
              /** (T1299) the group's flow move per day (index 0 Now, unused) */
              moves?: readonly (number | null)[] };
const days = (ps: readonly (number | null)[], o: Opts = {}): GroupForecastDay[] =>
  ps.map((p, d) => {
    const c = o.cover ?? 1;
    return { day: d, percentile: p, unweighed: (o.unweighed ?? []).includes(d),
             cover: d === 0 ? o.now ?? 1 : typeof c === "number" ? c : c[d - 1]!, move: d === 0 ? null : o.moves?.[d] ?? null };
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
  it("is the share of the group's weight that has a number for the day (Harrison's shape)", () => {
    const out = forecastGroup([g(900, [VH, null, null]), g(100, [LO, HI, VL])], 2);
    expect(out.map((d) => d.cover)).toEqual([1, 0.1, 0.1]);
    expect(out[1]!.percentile).toBeCloseTo(HI, 6);
  });
  it("(T1863) every gauge with a number for a day votes it, whether or not it has one now or tomorrow", () => {
    const out = forecastGroup([g(100, [NO, NO, null, NO]), g(100, [NO, NO, NO, NO]), g(100, [NO, null, NO, NO]), g(100, [null, NO, NO, VH])], 3);
    expect(out.map((d) => d.cover)).toEqual([0.75, 0.75, 0.75, 1]);
    expect(out[3]!.percentile!).toBeCloseTo(basinStanding([NO, NO, NO, VH].map((percentile) => ({ percentile, areaKm2: 100, years: 60 })))!, 10);
  });
  it("(T2117) a day is pale where half or more of its vote is from forecasts the feed is not sure of; Now never is", () => {
    const at = (big: boolean, small: boolean) => {
      const out = forecastGroup([{ ...g(500, [NO, LO, LO]), doubts: [big, big, false] }, { ...g(500, [NO, NO, NO]), doubts: [small, false, false] }, { ...g(100, [NO, NO, NO]), doubts: [false, false, false] }], 2);
      return out.map((d) => d.doubt ?? false);
    };
    expect([at(true, false), at(false, false)]).toEqual([[false, false, false], [false, false, false]]);            // 500 of 1,100
    const one = forecastGroup([{ ...g(500, [NO, LO, NO]), doubts: [true, true, false] }], 2);
    expect(one.map((d) => d.doubt ?? false)).toEqual([false, true, false]);
    expect(forecastGroup([{ ...g(500, [NO, LO]), doubts: [false, true] }, g(500, [NO, NO])], 1)[1]!.doubt).toBe(true);
    const v = forecastRowVM("Chilliwack River", one, 0, "discharge", TODAY);
    expect([v.sentence, v.tiles.map((t) => t.state), v.paleKey]).toEqual(["Chilliwack River: normal now, forecast unsure", ["now", "unsure", "sure", ...Array(v.tiles.length - 3).fill("missing")], FORECAST_PALE_KEY]);
  });
  it("one gauge: sure when it forecasts, nothing when it does not", () => {
    expect(forecastGroup([g(50, [VH, HI])], 1).map((d) => d.cover)).toEqual([1, 1]);
    expect(forecastGroup([g(50, [VH, null])], 1)[1]).toEqual({ day: 1, percentile: null, cover: 0, unweighed: false, move: null });
  });
  it("(T1863) no gauge has a number now: Now has no percentile and no cover, its days are whole", () => {
    const out = forecastGroup([g(50, [null, HI, HI])], 2);
    expect(out.map((d) => [d.percentile === null, d.cover])).toEqual([[true, 0], [false, 1], [false, 1]]);
  });
  it("no gauge has any number: no percentile, no cover, on any day", () => {
    expect(forecastGroup([g(50, [null, null])], 1).map((d) => [d.percentile, d.cover, d.unweighed])).toEqual([[null, 0, false], [null, 0, false]]);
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
  it("a missing day's label is true: gauges with a short record", () => {
    expect(vm([HI, null], { unweighed: [1] }).tiles[1]!.label).toBe("Sun: only gauges with too few years of data forecast this day");
    expect(vm([HI, null], { unweighed: [1] })).toMatchObject({ note: "Too few gauges forecast flow here", sentence: "Cowichan: high now, forecast unsure" });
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
  it("the key is the five words in order", () => {
    expect(vm([HI]).key.map((k) => k.word)).toEqual(["Very low", "Low", "Normal", "High", "Very high"]);
  });
});

describe("the sentence", () => {
  it("NO_NOW: no reading now; a pale day ahead is said", () => {
    expect(said([null])).toBe("Cowichan: no reading now");
    expect(said([null, HI, HI], { cover: 0.2 })).toBe("Cowichan: forecast unsure");
  });
  it("(T1863) NO_START: no reading now, or one from a small part of the group: the days alone, never set against that Now", () => {
    expect(said([null, HI, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: high from Sun");
    expect(said([LO, HI, HI, VH, VH, VH, VH, VH], { now: 0.004 })).toBe("Cowichan: high from Sun, very high from Tue");
    expect(said([HI, HI, HI, HI], { now: 0.004 })).toBe("Cowichan: high from Sun until the end of Tue");
    expect(said([HI, HI], { now: 0.004 })).toBe("Cowichan: high on Sun");
    expect(said([NO, HI, LO, HI, LO, HI, LO, HI], { now: 0.004 })).toBe("Cowichan: goes up and down between low and high");
    // the line is the forecast days' own
    expect(said([LO, HI, HI, HI, HI, HI, HI, HI], { now: 0.5 })).toBe("Cowichan: low now, high from Sun");
    expect(said([LO, HI, HI, HI, HI, HI, HI, HI], { now: 0.4999 })).toBe("Cowichan: high from Sun");
    // with no day to say, Now is all there is
    expect(said([LO], { now: 0.004 })).toBe("Cowichan: low now, no forecast");
  });
  it("(T1863) a creek with a reading now does not speak for the big river that forecasts (the Klinaklini, 2026-12-24)", () => {
    const week = forecastGroup([g(5786, [null, 0.76, 0.76, 0.81, 0.95, 0.95, 0.95, 0.95], 40), g(23, [0.15, 0.23, 0.23, 0.29, 0.29, 0.29, 0.29, 0.29], 40)], 7);
    expect(forecastRowVM("Klinaklini River", week, 0, "discharge", TODAY).sentence).toBe("Klinaklini River: high from Sun, very high from Wed");
  });
  it("NO_SURE: no forecast, or pale days", () => {
    expect(said([VH])).toBe("Cowichan: very high now, no forecast");
    expect(said([HI, LO, LO, LO], { cover: 0.2 })).toBe("Cowichan: high now, forecast unsure");
  });
  it("offline is its own state, not 'no reading now'", () => {
    const v = forecastRowVM("Cowichan", null, 0, "discharge", TODAY);
    expect(v).toMatchObject({ offline: true, sentence: "Could not load the river readings", tiles: [], note: null });
    expect(vm([HI]).offline).toBe(false);
  });
  it("HOLDS: all week only when the run reaches the row's last day, else through the last sure day", () => {
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI])).toBe("Cowichan: high all week");
    expect(said([HI, HI, HI, HI, HI, null, null, null])).toBe("Cowichan: high until the end of Wed");
    expect(said([HI, HI])).toBe("Cowichan: high until the end of Sun");            // one sure day
    expect(said([HI, HI, HI, HI, HI, HI, HI, null])).toBe("Cowichan: high until the end of Fri");
  });
  it("the reading stops at the first day that is not sure (no 'all week' across a pale hole)", () => {
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 0.2, 0.2, 0.2, 1, 1] })).toBe("Cowichan: high until the end of Mon, forecast unsure");
    expect(said([HI, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 1, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: high until the end of Tue, forecast unsure");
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
  it("BOUND: a sure run that ends before the last day closes the sentence with 'through'", () => {
    expect(said([NO, HI, HI, HI, HI, HI, HI, HI], { cover: [1, 1, 1, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high from Sun until the end of Tue, forecast unsure");
    expect(said([NO, NO, HI, LO, LO, LO, LO, LO], { cover: [1, 1, 0.2, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high on Mon, forecast unsure");
    expect(said([NO, HI, VH, VH, VH, NO, NO, NO], { cover: [1, 1, 1, 1, 0.2, 0.2, 0.2] })).toBe("Cowichan: normal now, high on Sun, very high from Mon until the end of Wed, forecast unsure");
  });
  it("a change on the run's only day reads 'on', not 'from … through' the same day", () => {
    expect(said([HI, NO, NO], { cover: [1, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2] })).toBe("Cowichan: high now, normal on Sun, forecast unsure");
  });
  it("UP_AND_DOWN names both ends of the range, so no extreme hides", () => {
    expect(said([NO, LO, NO, VH, VH, NO, NO, NO])).toBe("Cowichan: normal now, then goes up and down between low and very high");
    expect(said([NO, HI, NO, VL, VL, NO, NO, NO])).toBe("Cowichan: normal now, then goes up and down between very low and high");
    expect(said([NO, LO, NO, VH, VH, NO, NO, NO], { cover: [1, 1, 1, 1, 1, 0.2, 0.2] }))
      .toBe("Cowichan: normal now, then goes up and down between low and very high until the end of Thu, forecast unsure");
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
  it("Temp: the current steps only, no group sentence", () => {
    expect(temperatureFootVM()).toEqual({
      title: "Water temperature now", note: "No forecast for temperature",
      key: [
            { band: "t1", label: "under 5 °C" }, { band: "t2", label: "5–10 °C" }, { band: "t3", label: "10–15 °C" },
            { band: "t4", label: "15–18 °C" }, { band: "t5", label: "18–20 °C" }, { band: "t6", label: "20 °C and over" }],
    });
  });
});

describe("(T2103) a forecast the app is not sure of", () => {
  const f = (area: number, readings: (number | null)[], doubts?: boolean[]): ForecastGauge => ({ ...g(area, readings), ...(doubts ? { doubts } : {}) });
  const doubt = (...gs: ForecastGauge[]) => forecastGroup(gs, 1)[1]!.doubt;
  it("half of the day's vote from marked gauges, or a word that stands on them; Now never", () => {
    expect(doubt(f(100, [NO, NO], [false, true]), f(100, [NO, NO]))).toBe(true);
    expect(doubt(f(99, [NO, NO], [false, true]), f(101, [NO, NO]))).toBeUndefined();
    expect(doubt(f(40, [NO, VL], [false, true]), f(60, [NO, 0.3]))).toBe(true);   // low with it, normal without it
    expect(doubt(f(100, [NO, NO], [false, true]))).toBe(true);
    expect(forecastGroup([f(100, [NO, NO], [true, false])], 1).map((d) => d.doubt)).toEqual([undefined, undefined]);
  });
  it("its days are pale and the sentence names none of them", () => {
    const week = days([NO, LO, LO, LO, LO, LO, null, null]).map((d) => (d.day > 0 && d.percentile !== null ? { ...d, doubt: true as const } : d));
    const row = forecastRowVM("Chilliwack River", week, 0, "discharge", TODAY);
    expect(row.sentence).toBe("Chilliwack River: normal now, forecast unsure");
    expect(row.tiles.map((t) => t.state)).toEqual(["now", ...Array(5).fill("unsure"), "missing", "missing"]);
    expect(row.paleKey).toBe("Pale days mean the forecast is unsure");
  });
});

describe("(T2103) a pale day is never hidden by the sentence", () => {
  it("a forecast flood after sure days, after a silent Now, and after a small creek's Now", () => {
    expect(said([NO, NO, NO, VH, VH], { cover: [1, 1, 0.2, 0.2] })).toBe("Cowichan: normal until the end of Mon, forecast unsure");
    expect(said([NO, HI, HI, VH, VH], { cover: [1, 1, 0.2, 0.2] })).toBe("Cowichan: normal now, high from Sun until the end of Mon, forecast unsure");
    expect(said([null, VH, VH], { cover: 0.2 })).toBe("Cowichan: forecast unsure");
    expect(said([VL, VH, VH], { cover: 0.2, now: 0.01 })).toBe("Cowichan: forecast unsure");
    expect(said([NO, NO, null, VH], { cover: [1, 1, 0.2] })).toBe("Cowichan: normal until the end of Sun, forecast unsure");
  });
  it("no pale day: nothing is added", () => {
    expect(said([NO, NO, NO])).toBe("Cowichan: normal until the end of Mon");
    expect(said([null, null], { unweighed: [1] })).toBe("Cowichan: no reading now");
  });
});

describe("(T2103) under Change", () => {
  const change = (ratio: number | null, o: { unsure?: boolean; ends?: string } = {}) =>
    forecastRowVM("Harrison River", days([NO, HI]), "change", "discharge", TODAY,
                  { percentile: ratio === null ? null : codedChange(ratio), unsure: o.unsure ?? false, ends: o.ends ?? null });
  it("is one sentence in the page's own headlines, with no day", () => {
    expect([4, 1.5, 1, 0.7, 0.3, null].map((r) => change(r).sentence)).toEqual([
      "Harrison River: a big rise expected", "Harrison River, expected change: rising", "Harrison River: little change expected",
      "Harrison River, expected change: falling", "Harrison River: a big fall expected", "Harrison River: no forecast"]);
    expect(change(1.5, { unsure: true }).sentence).toBe("Harrison River, expected change: rising, forecast unsure");
    expect([change(1).tiles, change(1).moves, change(1).paleKey, change(1).change!.on]).toEqual([[], false, null, true]);
  });
  it("a headline that names no time says that it is to come", () => {
    expect(change(1.5).sentence).toBe("Harrison River, expected change: rising");
  });
  it("speaks of ten days only where a forecast reaches them", () => {
    expect(change(1, { ends: "2026-12-08" }).changeNote).toBe("In the next 10 days. To see each day, tap Flow.");
    expect(change(1, { ends: "2026-12-03" }).changeNote).toBe("To see each day, tap Flow.");
  });
  it("no feed says so, and Level answers as Now", () => {
    expect(forecastRowVM("Harrison River", null, "change", "discharge", TODAY).sentence).toBe("Could not load the river readings");
    expect(forecastRowVM("Harrison River", days([NO, HI]), "change", "level", TODAY).changeNote).toBeUndefined();
  });
});
