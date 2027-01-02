/** (T2151) Which gauge's temperature a river wears: its own water's, the nearest one in size that has a reading; never a much smaller or larger stream's. */
import { describe, expect, it } from "vitest";
import { buildTemperatureClasses, temperatureOf } from "./temperature";
import type { StationId } from "./types";

const g = (station: string, areaKm2: number) => ({ station: station as StationId, areaKm2 });
const feed = (t: Record<string, number | null>) =>
  ({ stations: Object.fromEntries(Object.entries(t).map(([k, temperatureC]) => [k, { temperatureC }])) });

/** All in one place but SHELLEY and RED: 49.0 to 51.0 is 222 km. */
const AT = new Map(["FAR", "NEAR", "BIG", "SMALL", "AT", "A", "B"].map((s) => [s as StationId, { lat: 49, lon: -121 }]));
AT.set("RED" as StationId, { lat: 51, lon: -121 }).set("SHELLEY" as StationId, { lat: 49, lon: -121 }).set("CLOSE" as StationId, { lat: 50.6, lon: -121 });

describe("a river's own water temperature", () => {
  it("nearest in catchment first, up or down the river; a silent gauge hands on to the next", () => {
    const c = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 100, own: [g("FAR", 400), g("NEAR", 80)] }], AT);
    expect(c.classes).toEqual([["NEAR", "FAR"]]);
    expect([feed({ NEAR: 4, FAR: 9 }), feed({ NEAR: null, FAR: 9 }), feed({ FAR: 0 }), feed({ OTHER: 9 }), null].map((f) => temperatureOf(c, 0, f)))
      .toEqual([4, 9, 0, null, null]);
  });

  it("a section whose own list lacks the gauge beside it still wears that one's: the Fraser at Agassiz, between Hunter Creek's and Hope's", () => {
    const HOPE = g("A", 80), HUNTER = g("NEAR", 98), LAIDLAW = g("B", 99);
    const sections = [{ sid: 1, areaKm2: 100, own: [HOPE, LAIDLAW] }, { sid: 2, areaKm2: 97, own: [HUNTER, LAIDLAW] }, { sid: 3, areaKm2: 81, own: [HOPE] }];
    for (const order of [sections, [...sections].reverse()]) {
      const c = buildTemperatureClasses("r", order, AT), now = feed({ A: 5.2, NEAR: 4 });
      expect([1, 2, 3].map((s) => temperatureOf(c, c.classOf(s)!, now))).toEqual([4, 4, 5.2]);
    }
  });

  it("two lists that share no gauge are one river once a third holds one of each; a river nothing links to stays apart", () => {
    const c = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 100, own: [g("A", 100)] }, { sid: 2, areaKm2: 100, own: [g("B", 200)] },
      { sid: 3, areaKm2: 100, own: [g("B", 200), g("A", 100)] }, { sid: 4, areaKm2: 100, own: [g("CLOSE", 100)] }], AT);
    expect([1, 2, 3, 4].map((s) => c.classes[c.classOf(s)!])).toEqual([["A", "B"], ["A", "B"], ["A", "B"], ["CLOSE"]]);
  });

  it("no gauge on its water, or only one on ten times more or less of it: no class, so grey", () => {
    const c = buildTemperatureClasses("r", [
      { sid: 1, areaKm2: 100, own: [] }, { sid: 2, areaKm2: 100, own: [g("BIG", 1001)] }, { sid: 3, areaKm2: 100, own: [g("SMALL", 9.9)] },
      { sid: 4, areaKm2: 100, own: [g("AT", 1000)] }], AT);
    expect([1, 2, 3, 4, 5].map((s) => c.classOf(s))).toEqual([null, null, null, 0, null]);
    expect(c.classes).toEqual([["AT"]]);
  });

  it("a silent gauge's water is never given a reading from a gauge over 50 km from it, nor from one with no known place", () => {
    const own = [g("RED", 100), g("CLOSE", 150), g("SHELLEY", 300), g("NOWHERE", 200)];
    const c = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 100, own }], AT);
    expect(c.classes).toEqual([["RED", "CLOSE"]]);
    expect(temperatureOf(c, 0, feed({ RED: null, SHELLEY: 2 }))).toBeNull();
  });

  it("sections with the same gauges in the same order share a class; the other order is another", () => {
    const own = [g("A", 100), g("B", 300)];
    const c = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 90, own }, { sid: 2, areaKm2: 110, own }, { sid: 3, areaKm2: 290, own }], AT);
    expect([c.classOf(1), c.classOf(2), c.classOf(3), c.classes]).toEqual([0, 0, 1, [["A", "B"], ["B", "A"]]]);
  });

  it("(T2198) a gauge's river is every section whose class holds it", () => {
    const own = [g("A", 100), g("B", 300)];
    const c = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 90, own }, { sid: 3, areaKm2: 290, own }, { sid: 4, areaKm2: 100, own: [g("CLOSE", 100)] }], AT);
    expect(["A", "CLOSE", "FAR"].map((s) => c.sectionsOf(s as StationId))).toEqual([[1, 3], [4], []]);
  });
});
