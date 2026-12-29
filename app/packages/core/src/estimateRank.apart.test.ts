/** (T2144, ui-water-19) The estimate and a gauge under it say different words: one line says why; a gauge on this river is never "nearby". */
import { expect, it } from "vitest";
import { estimateRank, gaugeApart } from "./estimateRank";
import type { Estimate } from "./trust";

const HOPE = "08MF005", COUNTED = [HOPE, "a", "b", "c", "d"];
const apart = (over: Partial<Parameters<typeof gaugeApart>[0]> = {}) =>
  gaugeApart({ estimate: 0.4, gauge: 0.2, name: "Fraser River at Hope", counted: COUNTED, station: HOPE, ...over });

// MUTATION: the bands compared -> the percentiles; the gauge itself counted among the others; a gauge that is not counted explained too
it("says which gauge reads what and how many others count, only where the two words differ", () => {
  expect(apart()).toBe("The gauge at Hope reads lower than normal. The app also counts 4 other gauges.");
  expect(apart({ counted: [HOPE, "a"] })).toBe("The gauge at Hope reads lower than normal. The app also counts 1 other gauge.");
  expect(apart({ name: "Chilliwack River above Slesse Creek", gauge: 0.95 })).toBe("This gauge reads far higher than normal. The app also counts 4 other gauges.");
  // the same word; the only gauge; a gauge the estimate does not count
  expect([apart({ gauge: 0.6 }), apart({ counted: [HOPE] }), apart({ counted: ["a", "b"] })]).toEqual([null, null, null]);
});

it("the From row says \"on this river\" where every gauge counted stands on it", () => {
  const from = (donors: number, own: string | null) => estimateRank({ percentile: 0.4, plusMinus: 0.1, donors } as Estimate, false, own)[2]!.value;
  expect([from(1, "river"), from(3, "lake"), from(1, null), from(5, null)]).toEqual(["1 gauge on this river", "3 gauges on this lake", "1 gauge nearby", "5 gauges nearby"]);
});
