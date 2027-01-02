/** (T2198) The signs of a big change as rivers, the card's line in whole sentences, and a temperature's label. */
import { describe, expect, it } from "vitest";
import { bigChangeLine, changeAhead, changesAfter, CONDITIONS_MAP_WORDS, onePerRiver, riverOfGauge, signOrder, temperatureLabel, type GaugeAhead, type RiverChange } from "./conditionsMap";

let n = 0;
const at = (river: string, day: number, over: Partial<RiverChange> = {}): RiverChange => ({ station: `S${++n}`, river, day, dir: "up", percentile: 0.95, lat: 49, lon: -121, ...over });
const DAYS = ["Now", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], name = (d: number) => DAYS[d]!;
const line = (...c: RiverChange[]) => bigChangeLine(c, name);

it("the river's name from a gauge's", () => {
  expect(["Chilliwack River at Vedder Crossing", "Coquihalla River below Needle Creek", "Similkameen River near Princeton", "Ryder Creek", "Lillooet River", "Chilko Lake outlet near Redstone"].map(riverOfGauge))
    .toEqual(["Chilliwack", "Coquihalla", "Similkameen", "Ryder", "Lillooet", "Chilko Lake"]);
});

describe("what a gauge's arrow tells", () => {
  const FLAT = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], gauge = (o: Partial<GaugeAhead>): GaugeAhead => ({ now: 0.5, ahead: FLAT, moves: FLAT.map(() => 1), change: null, warnedBy: null, ...o });
  const rise = [0.5, 0.6, 0.97, 0.9, 0.8, 0.7, 0.6];
  it("ranked days: the day of the highest", () => {
    expect(changeAhead(gauge({ ahead: rise, change: { ratio: 3, day: 3, percentile: 0.97 } }))).toEqual({ dir: "up", day: 3, percentile: 0.97 });
    expect(changeAhead(gauge({}))).toBeNull();
  });
  it("no reading to trust: the forecast's own rise or fall stands, its height known or not", () => {
    expect(changeAhead(gauge({ now: null, ahead: FLAT.map(() => null), change: { ratio: 4, day: 2, percentile: null } }))).toEqual({ dir: "up", day: 2, percentile: null });
    expect(changeAhead(gauge({ now: null, ahead: rise, change: { ratio: 0.4, day: 3, percentile: null } }))).toEqual({ dir: "down", day: 3, percentile: 0.97 });
    expect(changeAhead(gauge({ now: null, change: { ratio: 1.4, day: 2, percentile: null } }))).toBeNull();
    expect(changeAhead(gauge({ now: null, change: { ratio: 4, day: 8, percentile: 0.97 } }))).toBeNull();
    expect(changeAhead(gauge({ now: null, ahead: FLAT.map(() => null), moves: [1, 1.5, 2, 1, 1, 1, 1], change: { ratio: 4, day: 8, percentile: 0.97 } }))).toEqual({ dir: "up", day: 3, percentile: null });
  });
  it("the largest move after the last day shown: only what the water does by then counts", () => {
    const late = { ratio: 3, day: 8, percentile: 0.97 }, ahead = [0.5, 0.5, 0.5, 0.5, 0.6, 0.7, 0.8];
    expect(changeAhead(gauge({ ahead, moves: [1, 1, 1, 1, 1.1, 1.1, 1.1], change: late }))).toBeNull();
    expect(changeAhead(gauge({ ahead, moves: [1, 1, 1, 1, 1.3, 1.3, 1.3], change: late }))).toMatchObject({ dir: "up", day: 7 });
    expect(changeAhead(gauge({ ahead, moves: ahead.map(() => null), change: late }))).toMatchObject({ dir: "up", day: 7 });
  });
  it("a change whose day has come is none ahead", () => {
    expect(changeAhead(gauge({ now: 0.6, ahead: [0.85, 0.7, 0.6, 0.6, 0.6, 0.6, 0.6], change: { ratio: 3, day: 0, percentile: 0.9 } }))).toBeNull();
  });
  it("a warning below a dam is a rise, by its day, over a fall too, with no height the forecast does not rise to", () => {
    expect([changeAhead(gauge({ warnedBy: 4 })), changeAhead(gauge({ warnedBy: 4, ahead: FLAT.map(() => 0.08) }))]).toEqual([{ dir: "up", day: 4, percentile: null, dam: true }, { dir: "up", day: 4, percentile: null, dam: true }]);
    expect(changeAhead(gauge({ warnedBy: 4, ahead: rise }))).toEqual({ dir: "up", day: 4, percentile: 0.97, dam: true });
    expect(changeAhead(gauge({ now: null, ahead: FLAT.map(() => null), change: { ratio: 0.3, day: 2, percentile: 0.1 }, warnedBy: 3 }))).toEqual({ dir: "up", day: 3, percentile: null, dam: true });
  });
  it("a forecast's rise and a dam's warning: the sooner one, and the warning on the same day", () => {
    const g = (warnedBy: number) => changeAhead(gauge({ ahead: rise, change: { ratio: 3, day: 3, percentile: 0.97 }, warnedBy }));
    expect([g(2), g(3), g(4)]).toEqual([{ dir: "up", day: 2, percentile: 0.97, dam: true }, { dir: "up", day: 3, percentile: 0.97, dam: true }, { dir: "up", day: 3, percentile: 0.97 }]);
  });
});

describe("the arrows' order", () => {
  it("rises first, then the largest; one whose height is not known after those that are", () => {
    const small = at("Elk", 2, { percentile: 0.8 }), big = at("Bull", 2, { percentile: 0.99 }), fall = at("Nass", 2, { dir: "down", percentile: 0.01 }), ice = at("Iskut", 2, { percentile: null });
    expect(signOrder([fall, ice, small, big], []).all).toEqual([big, small, ice, fall]);
  });
  it("a river's far arrow is its largest in view, else its largest", () => {
    const big = at("Fraser", 2, { percentile: 0.99 }), seen = at("Fraser", 3, { percentile: 0.8 }), other = at("Elk", 1);
    expect([[...signOrder([big, seen, other], [seen]).first], [...signOrder([big, seen, other], []).first]]).toEqual([[seen, other], [big, other]]);
  });
});

describe("one sign a river", () => {
  it("the largest of a river's gauges speaks, and a rise and a fall are two", () => {
    const big = at("Fraser", 2, { percentile: 0.99 }), small = at("Fraser", 3, { percentile: 0.8 }), down = at("Fraser", 1, { dir: "down", percentile: 0.1 });
    expect(onePerRiver([small, down, big])).toEqual([big, down]);
  });
  it("two rivers of one name, far apart, stay two", () => {
    const a = at("Salmon", 2), b = at("Salmon", 2, { lat: 54 });
    expect(onePerRiver([a, b])).toEqual([a, b]);
  });
  it("a change keeps its arrow on its own day, and is no news after it", () => {
    const a = at("Elk", 2), b = at("Bull", 4);
    expect([changesAfter([a, b], 0), changesAfter([a, b], 2), changesAfter([a, b], 3), changesAfter([a, b], 4), changesAfter([a, b], 5)]).toEqual([[a, b], [a, b], [b], [b], []]);
  });
});

describe("the card's line", () => {
  it("one river, every river on one day, and most on one", () => {
    expect(line(at("Elk", 2))).toMatchObject({ dir: "up", text: "1 river rises a lot on Sun", short: "1 river rises a lot on Sun" });
    expect(line(at("Elk", 2), at("Bull", 2))!.text).toBe("2 rivers rise a lot on Sun");
    expect(line(at("Elk", 2), at("Bull", 2), at("Coldwater", 5))).toMatchObject({ text: "3 rivers rise a lot, most Sun", short: "3 rivers rise a lot" });
  });
  // MUTATION PIN (T2211): "2 rivers rise a lot, most Sun" with one of them on Sunday
  it("(T2211) a day that no more than half of them share is not named", () => {
    expect(line(at("Elk", 5), at("Bull", 2))).toMatchObject({ text: "2 rivers rise a lot", short: "2 rivers rise a lot" });
    expect(line(at("Elk", 2), at("Bull", 2), at("Coldwater", 5), at("Tulameen", 6))!.text).toBe("4 rivers rise a lot");
  });
  it("drops are said where nothing rises, and only marked where something does", () => {
    const drop = at("Bull", 4, { dir: "down", percentile: 0.05 });
    expect(line(drop)).toMatchObject({ dir: "down", text: "1 river drops a lot on Tue" });
    expect(line(drop, { ...drop, station: "x", river: "Elk" })!.text).toBe("2 rivers drop a lot on Tue");
    const both = line(at("Elk", 1), drop)!;
    expect([both.text, [...both.up], [...both.down]]).toEqual(["1 river rises a lot on Sat", [1], [4]]);
  });
  it("a day with few of the rivers wears no arrow", () => {
    const all = [...Array.from({ length: 9 }, (_, i) => at(`R${i}`, 3)), at("Late", 6)];
    expect([...line(...all)!.up]).toEqual([3]);
  });
  it("nothing known is nothing said", () => { expect(line()).toBeNull(); });
});

it("a temperature: whole degrees, warm by the tenth the gauge's page shows", () => {
  expect([4.1, 17.94, 17.96, 19.9, 20, 23.6].map((c) => temperatureLabel(c, "metric")))
    .toEqual([["4°", 0], ["18°", 0], ["18°", 1], ["20°", 1], ["20°", 2], ["24°", 2]].map(([text, warm]) => ({ text, warm })));
  expect(temperatureLabel(4.1, "imperial")).toEqual({ text: "39°", warm: 0 });
});

it("the words, whole", () => {
  const W = CONDITIONS_MAP_WORDS;
  expect(Object.values(W).flatMap((w): unknown[] => (typeof w === "object" ? Object.values(w) : [w])).map((w) => (typeof w === "function" ? (w as (x: never) => string)("Mon" as never) : w))).toEqual([
    "Day", "Low", "Normal", "High", "Clear", "Stained", "Dirty", "Not known", "No forecast", "?", "Forecast unsure", "Forecast", "Clarity forecast ends Mon", "Key", "Map key",
    "Flow, compared with past years on this date", "A big change is coming. The colour is the flow it will reach.",
    "Gauge on this river", "No gauge, estimated from other rivers", "No estimate", "Gauge", "Other rivers", "How clear the water is: not known",
    "many rivers rise a lot", "many rivers drop a lot", "Mon rivers rise a lot", "Mon rivers drop a lot", " on Mon", ", most Mon"]);
});
