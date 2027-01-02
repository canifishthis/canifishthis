import { describe, expect, it } from "vitest";
import { nearbyWaters, NEARBY, NEARBY_WORDS, regionNumbers, regionPath, REGIONS_PATH } from "./nearbyWaters";

const hit = (item: string, name: string, km: number, mag = 100, whole = item) =>
  ({ item, name, kind: "stream", km, whole, part: 0, signals: { mag, areaHa: null, pieces: 1, towns: 0, gauged: false, stocked: false, listed: false } });

describe("(T1152) the waters near a water, at the foot of its Rules page", () => {
  it("names four, the biggest and nearest first", () => {
    const got = nearbyWaters({ name: "Own Creek", whole: "o" }, [hit("a", "A Creek", 20), hit("b", "B Creek", 1), hit("c", "C River", 9, 90_000), hit("d", "D Creek", 3), hit("e", "E Creek", 24)]);
    expect(got.map((x) => x.item)).toEqual(["b", "c", "d", "a"]);
    expect(NEARBY).toEqual({ count: 4, km: 25 });
  });
  it("never two of one name, its own name, its own lake, or two parts of one lake", () => {
    const got = nearbyWaters({ name: "Mill Creek", whole: "lake" }, [hit("a", "Mill Creek", 1), hit("b", "Lake, east", 1, 100, "lake"), hit("c", "Fox Creek", 2), hit("d", "Fox Creek", 3),
      hit("e", "Big Lake, north", 4, 100, "big"), hit("f", "Big Lake, south", 5, 100, "big"), hit("g", "", 1)]);
    expect(got.map((x) => x.item)).toEqual(["c", "e"]);
  });
  it("a region's page: both halves of Region 7 are one", () => {
    expect(regionNumbers(["7b", "5", "7a"])).toEqual([5, 7]);
    expect(() => regionNumbers(["9"])).toThrow("no region page");
    expect([regionPath(7), REGIONS_PATH]).toEqual(["/region/7", "/regions"]);
  });
  it("the words", () => {
    expect([NEARBY_WORDS.title, NEARBY_WORDS.region(2), NEARBY_WORDS.regions]).toEqual(["Nearby waters", "All of Region 2", "Waters by region"]);
  });
});
