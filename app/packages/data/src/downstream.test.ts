/**
 * (T53) `downstreamWater`: the named water an unnamed reach flows into, down its flow pointers — the Regulations header's
 * "Tributary of …" line. Over a hand-built chain of pointers; the live release's three ticket examples are
 * app/conformance/src/regs/unnamed.release.test.ts.
 */
import { describe, expect, it } from "vitest";
import type { ItemId, SectionId } from "./index";
import { DOWNSTREAM_WALK, downstreamWater, downstreamWaters } from "./downstream";

describe("(T53) downstreamWater: the named water an unnamed reach flows into", () => {
  // flow pointers: 1 → 2 → 3 (unnamed) → 4 → 5 (Eve River); 9 → nothing; 20 → 21 → … → 100 (all unnamed, past the bound)
  const down: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5 };
  for (let s = 20; s < 100; s++) down[s] = s + 1;
  const asked: number[] = [];
  const source = {
    traceToGauge: async (from: SectionId) => {
      const path = [from];
      for (let at = down[from]; at !== undefined; at = down[at]) path.push(at as SectionId);
      return path;
    },
    waterFor: async (s: SectionId) => {
      asked.push(s);
      return s === 4 || s === 5 ? { item: "gnis:31112" as ItemId, name: "Eve River", kind: "stream" } : null;
    },
  };

  it("walks down past unnamed sections to the first named one; none when the pointers end or the walk is bounded", async () => {
    const rows = [await downstreamWater(source, 1 as SectionId), await downstreamWater(source, 3 as SectionId),
                  await downstreamWater(source, 9 as SectionId)];
    expect(rows).toEqual([{ item: "gnis:31112", name: "Eve River", kind: "stream", section: 4 },
                          { item: "gnis:31112", name: "Eve River", kind: "stream", section: 4 }, null]);
    // never the tapped section itself, and it stops at the first named one (5 is never asked)
    expect(asked).toEqual([2, 3, 4, 4]);
    asked.length = 0;
    expect(await downstreamWater(source, 20 as SectionId)).toBeNull();
    expect([asked.length, asked[0], asked.at(-1)]).toEqual([DOWNSTREAM_WALK, 21, 20 + DOWNSTREAM_WALK]);
  });
});

describe("(T1782) downstreamWaters: past a named lake to its river", () => {
  const named: Record<number, [string, string]> = { 3: ["Pond", "lake"], 4: ["Pond", "lake"], 6: ["Big River", "stream"], 7: ["Sea Arm", "lake"] };
  const source = { traceToGauge: async (from: SectionId) => Array.from({ length: 200 - from }, (_, i) => (from + i) as SectionId),
                   waterFor: async (s: SectionId) => (named[s] ? { item: named[s]![0] as ItemId, name: named[s]![0], kind: named[s]![1] } : null) };
  it("each named water once, where it is met, ending at the first stream; the tapped section is not one", async () => {
    const at = async (s: number) => (await downstreamWaters(source, s as SectionId)).map((w) => [w.name, w.section]);
    expect([await at(1), await at(4), await at(5), await at(8)]).toEqual([
      [["Pond", 3], ["Big River", 6]], [["Big River", 6]], [["Big River", 6]], []]);
  });
  it("the bound counts unnamed sections", async () => {
    expect((await downstreamWaters(source, 1 as SectionId, 2)).map((w) => w.name)).toEqual(["Pond"]);
  });
});
