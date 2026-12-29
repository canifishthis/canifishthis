/** (T1984) The three nearest named waters, from the sections the add page's map has drawn. */
import { describe, expect, it } from "vitest";
import type { WaterSource } from "@app/data";
import { nearWaters } from "./nearWaters";

const NAMES: Record<number, [string, string | null]> = {
  1: ["a", "Vedder River"], 2: ["a", "Vedder River"], 3: ["b", null], 4: ["c", "Cultus Lake"], 5: ["d", "Sweltzer River"], 6: ["e", "Liumchen Creek"],
};
const source = { waterFor: async (s: number) => (NAMES[s] ? { item: NAMES[s]![0], name: NAMES[s]![1] } : null) } as unknown as Pick<WaterSource, "waterFor">;
const hits = (...h: [number, number][]) => h.map(([section, km]) => ({ section, km }));

describe("nearWaters", () => {
  it("three, each water once, one with no name left out, its distance and spoken label whole", async () => {
    const rows = await nearWaters(source, hits([1, 0.04], [2, 0.1], [3, 0.2], [9, 0.3], [4, 1.2], [5, 2], [6, 3]));
    expect(rows.map((r) => [r.section, r.name, r.distance, r.label])).toEqual([
      [1, "Vedder River", "40 m", "Vedder River · 40 m away"], [4, "Cultus Lake", "1.2 km", "Cultus Lake · 1.2 km away"],
      [5, "Sweltzer River", "2 km", "Sweltzer River · 2 km away"]]);
  });
  it("keeps a nearer water found before, when the map now draws fewer", async () => {
    const first = await nearWaters(source, hits([6, 0.1], [4, 1.2]));
    expect((await nearWaters(source, hits([4, 1.2], [5, 2], [1, 4]), first)).map((r) => r.name))
      .toEqual(["Liumchen Creek", "Cultus Lake", "Sweltzer River"]);
  });
});
