/** (T2192) The signs of a big change as rivers, the card's line in whole sentences, and a temperature's label. */
import { describe, expect, it } from "vitest";
import { bigChangeLine, changesAfter, CONDITIONS_MAP_WORDS, onePerRiver, riverOfGauge, temperatureLabel, type RiverChange } from "./conditionsMap";

let n = 0;
const at = (river: string, day: number, over: Partial<RiverChange> = {}): RiverChange => ({ station: `S${++n}`, river, day, dir: "up", percentile: 0.95, lat: 49, lon: -121, ...over });
const DAYS = ["Now", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], name = (d: number) => DAYS[d]!;
const line = (...c: RiverChange[]) => bigChangeLine(c, name);

it("the river's name from a gauge's", () => {
  expect(["Chilliwack River at Vedder Crossing", "Coquihalla River below Needle Creek", "Similkameen River near Princeton", "Ryder Creek", "Lillooet River", "Chilko Lake outlet near Redstone"].map(riverOfGauge))
    .toEqual(["Chilliwack", "Coquihalla", "Similkameen", "Ryder", "Lillooet", "Chilko Lake"]);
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
  it("a change that has come by the day shown is no news", () => {
    const a = at("Elk", 2), b = at("Bull", 4);
    expect([changesAfter([a, b], 0), changesAfter([a, b], 2), changesAfter([a, b], 4)]).toEqual([[a, b], [b], []]);
  });
});

describe("the card's line", () => {
  it("one river, every river on one day, and most on one", () => {
    expect(line(at("Elk", 2))).toMatchObject({ dir: "up", text: "1 river rises a lot on Sun", short: "1 river rises a lot on Sun" });
    expect(line(at("Elk", 2), at("Bull", 2))!.text).toBe("2 rivers rise a lot on Sun");
    expect(line(at("Elk", 2), at("Bull", 2), at("Coldwater", 5))).toMatchObject({ text: "3 rivers rise a lot, most Sun", short: "3 rivers rise a lot" });
  });
  it("as many on two days: the sooner is named", () => {
    expect(line(at("Elk", 5), at("Bull", 2))!.text).toBe("2 rivers rise a lot, most Sun");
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
  expect(Object.values(W).map((w) => (typeof w === "function" ? (w as (x: never) => string)("Mon" as never) : w))).toEqual([
    "Day", "Low", "Normal", "High", "Clear", "Stained", "Dirty", "Not known", "No forecast", "Forecast", "Clarity forecast ends Mon", "Key", "Map key",
    "Flow, compared with past years on this date", "A big change is coming. The colour is the flow it will reach.",
    "Gauge on this river", "No gauge, estimated from other rivers", "No estimate", "How clear the water is: not known",
    "Mon rivers rise a lot", "Mon rivers drop a lot", " on Mon", ", most Mon"]);
});
