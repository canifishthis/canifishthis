import { describe, expect, it } from "vitest";
import { foldLakes, LAKE_GROUP_WORDS, lakeGroupWords, lakeOfGroupWords, lakeRulesKey, nearLakesSteps } from "./lakeGroups";
import { runNow } from "./sliced";
import type { SalmonFacts } from "./salmon";
import type { StatusIndex } from "./statusIndex";

const KM = 1 / 111.195;
const at = (km: number): [number, number] => [-130, 59 + km * KM];
const near = (rows: [item: string, name: string, kind: string, km: number][]) =>
  runNow(nearLakesSteps(rows.map(([item, name, kind]) => ({ item, name, kind })), new Map(rows.map(([i, , , km]) => [i, at(km)]))));

describe("(T2200) which lakes lie together", () => {
  it("a chain of lakes of one name, each within 2 km of the next; never another name, a stream, or one farther off", () => {
    const got = near([["a", "Jennings Lakes", "lake", 0], ["b", "Jennings Lakes", "lake", 1.9], ["c", "JENNINGS LAKES", "lake", 3.8],
                      ["d", "Jennings Lakes", "lake", 5.9], ["e", "Other Lake", "lake", 0.1], ["f", "Jennings Lakes", "stream", 0.1]]);
    expect([...got.keys()].sort()).toEqual(["a", "b", "c"]);
    expect([...got.get("b")!].sort()).toEqual(["a", "b", "c"]);
  });
  it("a lake with no point is in no group", () => {
    expect(runNow(nearLakesSteps([{ item: "a", name: "X", kind: "lake" }, { item: "b", name: "X", kind: "lake" }], new Map([["a", at(0)]]))).size).toBe(0);
  });
});

describe("(T2200) a lake's answers as one key", () => {
  const index = (profile: Record<number, number>, shut: number[] = [], share = 1, name = "Range") => ({ profileOf: (s: number) => profile[s] ?? null,
    access: { of: (s: number) => (shut.includes(s) ? [{ area: { tier: "no_access", name }, share }] : []) } }) as unknown as StatusIndex;
  const salmon = (chain: Record<number, number>) => ({ chainOf: (s: number) => chain[s] ?? 0, payload: {} }) as unknown as SalmonFacts;
  const lake = (section: number, rules = "r") => ({ sections: [section], rules });
  const same = (a: Parameters<typeof lakeRulesKey>, b: Parameters<typeof lakeRulesKey>) => lakeRulesKey(...a) === lakeRulesKey(...b);
  it("the same rules, year, access and salmon: one key", () => {
    expect(same([lake(1), index({}), salmon({})], [lake(2), index({}), salmon({})])).toBe(true);
  });
  it("each of them alone keeps two lakes apart", () => {
    expect(same([lake(1, "a"), index({}), null], [lake(2, "b"), index({}), null])).toBe(false);
    expect(same([lake(1), index({ 1: 4 }), null], [lake(2), index({ 1: 4 }), null])).toBe(false);
    expect(same([lake(1), index({}, [1]), null], [lake(2), index({}, [1]), null])).toBe(false);
    const inside = (share: number, name: string) => [lake(1), index({}, [1], share, name), null] as const;
    expect(same([...inside(1, "Range")], [...inside(0.2, "Range")])).toBe(false);              // mostly inside, or its edge
    expect(same([...inside(1, "Range")], [...inside(1, "Watershed")])).toBe(false);
    expect(same([lake(1), index({}), salmon({ 1: 3 })], [lake(2), index({}), salmon({ 1: 3 })])).toBe(false);
  });
  it("a salmon place of one bank beside one lake alone keeps them apart", () => {
    const bank = { chainOf: () => 0, payload: { p: { b: { bk: { 1: 1 } } }, unmapped: [{ chain: 0 }], chains: [{ l: ["b"] }] } } as unknown as SalmonFacts;
    expect(same([lake(1), index({}), bank], [lake(2), index({}), bank])).toBe(false);
  });
  it("not known is null: no rules read, no stretches, no status index", () => {
    expect([lakeRulesKey(undefined, index({}), null), lakeRulesKey({ sections: [], rules: "r" }, index({}), null), lakeRulesKey(lake(1), null, null)]).toEqual([null, null, null]);
  });
});

describe("(T2200) the list with its groups", () => {
  const w = (item: string, areaHa: number | null, matchedAs: string | null = null) => ({ item, areaHa, matchedAs });
  it("one result where the group's first lake stood, its biggest lake first; no lake is lost", () => {
    const list = [w("x", 5), w("a", 1), w("y", 2), w("b", 9), w("c", null)];
    const got = foldLakes(list, (i) => (["a", "b", "c"].includes(i) ? "g" : null));
    expect(got.map((g) => [g.hit.item, g.lakes?.map((l) => l.item)])).toEqual([["x", undefined], ["b", ["b", "a", "c"]], ["y", undefined]]);
  });
  it("one found lake of a group, and one found by another name of its own, keep their rows", () => {
    expect(foldLakes([w("a", 1)], () => "g")).toEqual([{ hit: w("a", 1) }]);
    expect(foldLakes([w("a", 1), w("b", 2, "No. 5"), w("c", 3)], () => "g").map((g) => g.lakes?.length ?? 1)).toEqual([2, 1]);
  });
});

describe("(T2200) the words", () => {
  const lake = (areaHa: number | null, near: { name: string; km: number } | null = null) => ({ name: "Jennings Lakes", areaHa, regions: ["6"], mus: ["6-25"], near });
  it("the group's line: how many, where, its units; the decimals go unless another result would read alike", () => {
    const two = [lake(897), lake(36)];
    expect(lakeGroupWords(two, "Skeena · 126.27 km W of Lower Post", [])).toEqual({
      sub: "2 lakes · Skeena · 126 km W of Lower Post · MU 6-25", spoken: "Jennings Lakes, 2 lakes, Skeena, 126 km W of Lower Post, MU 6-25" });
    expect(lakeGroupWords(two, "Skeena · 126.27 km W of Lower Post", ["Skeena · 126.4 km W of Lower Post"]).sub)
      .toBe("2 lakes · Skeena · 126.27 km W of Lower Post · MU 6-25");
    expect(lakeGroupWords([lake(5, { name: "Atlin", km: 7.9 }), lake(1)], null, []).sub).toBe("2 lakes · Region 6 · near Atlin · 8 km away · MU 6-25");
  });
  it("one lake of it: its size and where", () => {
    expect(lakeOfGroupWords(lake(897), "Skeena · 126.27 km W of Lower Post")).toEqual({
      name: "897 ha", sub: "126.27 km W of Lower Post", spoken: "Jennings Lakes, 897 ha, 126.27 km W of Lower Post" });
    expect(lakeOfGroupWords(lake(0.05), "Skeena").name).toBe("under 0.1 ha");
    expect(lakeOfGroupWords(lake(null, { name: "Atlin", km: 7.9 }), null)).toEqual({ name: "Jennings Lakes", sub: "near Atlin · 8 km away", spoken: "Jennings Lakes, near Atlin, 8 km away" });
  });
  it("the lines that list them", () => {
    expect([LAKE_GROUP_WORDS.all(72), LAKE_GROUP_WORDS.allOf("Jennings Lakes", 72)]).toEqual(["Show all 72 lakes", "Show all 72 lakes, Jennings Lakes"]);
  });
});
