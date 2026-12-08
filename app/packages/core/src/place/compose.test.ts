/**
 * (T1191, T1425, T1199 pick D) The one place composer: one test per grammar rule, on the design's real waters (night notes
 * `naming-model-design`, round 2-3), each pinning the finished words (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { closureLine, composeNames, joinFacts, PlaceError, placeChips, sameNameLines, type PlacePiece } from "./compose";
import type { AreasTable, PlaceFact } from "./types";

const AREAS: AreasTable = {
  "er:skeena": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" },
  "er:baynes": { kind: "eco_reserve", long: "Baynes Island Ecological Reserve", short: "Baynes Island Eco Reserve" },
  "wma:creston": { kind: "wma", long: "Creston Valley Wildlife Management Area", short: "Creston Valley WMA" },
  "np:yoho": { kind: "national_park", long: "Yoho National Park of Canada", short: "Yoho National Park" },
  "pp:strathcona": { kind: "provincial_park", long: "Strathcona Park", short: "Strathcona Park" },
  "na:slesse": { kind: "no_access", long: "Slesse RTA", short: "Slesse RTA" },
};
const ENDS = { mouth: ["Mouth"], source: ["Source", "to:the source"], exch: ["Exchamsiks River confluence"],
               euch: ["Euchiniko River confluence"], bridge: ["Canyon Bridge"] };
const fact = (f: Partial<PlaceFact> = {}): PlaceFact =>
  ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...f });
const stem = (lo: string | null, hi: string | null, f: Partial<PlaceFact> = {}, km?: [number, number]): PlacePiece =>
  ({ fact: fact(f), lo, hi, km: km ?? null });
const side = (ch: number, f: Partial<PlaceFact> = {}): PlacePiece => ({ fact: fact({ shape: "side", ch, ...f }), lo: null, hi: null });
const names = (water: string, e: PlacePiece[]) => composeNames(water, e, ENDS, AREAS);

describe("composeNames: the grammar (T1191)", () => {
  it("rule 1: a water with one entry is its own name, with no locator line (owner Q7/Q10)", () => {
    expect(names("Elk River", [stem("mouth", "source")])).toEqual({ names: ["Elk River"], locator: false });
  });

  it("rule 2, stem: the end words; an end on a region line says so (owner 2026-12-04, T1414)", () => {
    expect(names("West Road River", [stem("mouth", "euch", { rb: { lo: null, hi: "7A" } }), stem("euch", "source")]).names)
      .toEqual(["Mouth → Euchiniko River confluence (Region 7A boundary)", "Euchiniko River confluence → Source"]);
    expect(names("Fraser River", [stem("mouth", "bridge", { rb: { lo: null, hi: "3|5" } }), stem("bridge", "source")]).names[0])
      .toBe("Mouth → Canyon Bridge (Regions 3 and 5 boundary)");
  });

  it("rule 2, side: plain 'Side channel' / 'N side channels' (Q9); 'Main channel' for mouth → source beside them (Q10)", () => {
    expect(names("Klinaklini River", [stem("mouth", "source"), side(1)]).names).toEqual(["Main channel", "Side channel"]);
    expect(names("Snehumption Creek", [stem("mouth", "bridge"), side(2)]).names).toEqual(["Mouth → Canyon Bridge", "2 side channels"]);
  });

  it("rule 2, area as name: a binding area that is why the entry exists names it; a plain area does not", () => {
    const inside = { areas: [{ a: "er:baynes", in: "whole" as const, binds: "closes" as const }], why: [{ kind: "area" as const, a: "er:baynes" }] };
    expect(names("Squamish River", [stem("mouth", "source"), side(2, inside)]).names)
      .toEqual(["Main channel", "Side channels inside Baynes Island Eco Reserve"]);
    const skeena = { areas: [{ a: "er:skeena", in: "whole" as const, binds: "closes" as const }], why: [{ kind: "area" as const, a: "er:skeena" }] };
    expect(names("Skeena River", [stem("mouth", "exch"), stem("exch", "source", skeena)]).names[1]).toBe("Inside Skeena River Eco Reserve");
    // Thelwood (design Q8): wholly in Strathcona Park but no park rule binds it: no area name
    const park = { areas: [{ a: "pp:strathcona", in: "whole" as const, binds: null }], why: [{ kind: "area" as const, a: "pp:strathcona" }] };
    expect(names("Thelwood Creek", [stem("mouth", "source"), side(2, park)]).names[1]).toBe("2 side channels");
  });

  it("rule 2, outside: '<water> outside B.C.'", () => {
    expect(names("Similkameen River", [stem("mouth", "bridge"), { fact: fact({ shape: "outside" }), lo: null, hi: null }]).names[1])
      .toBe("Similkameen River outside B.C.");
  });

  it("rule 3: alike entries are told apart by km, never numbered; unlike ones get no km", () => {
    const ins = (km: [number, number]) => stem("exch", "exch", { areas: [{ a: "er:skeena", in: "whole", binds: "closes" }],
                                                                why: [{ kind: "area", a: "er:skeena" }] }, km);
    expect(names("Skeena River", [stem("mouth", "exch", {}, [0, 63.5]), ins([63.5, 66.6]), ins([70, 72.25])]).names)
      .toEqual(["Mouth → Exchamsiks River confluence", "Inside Skeena River Eco Reserve (km 63.5–66.6)",
                "Inside Skeena River Eco Reserve (km 70–72.3)"]);
  });

  it("a missing fact throws, naming it (never a guess)", () => {
    expect(() => names("X Creek", [stem("mouth", "source"), side(0)])).toThrow(PlaceError);
    expect(() => names("X Creek", [stem("mouth", "source"), stem("a", "b", { areas: [{ a: "nope", in: "whole", binds: "closes" }],
                                                                            why: [{ kind: "area", a: "nope" }] })]))
      .toThrow("area nope is not in this release's display.areas");
  });
});

// MUTATION: take `lo` from the first piece alone (not the first that has one) -> the side-first join has no lower end;
// keep "part" areas that do not bind -> the third expectation gains Strathcona.
describe("joinFacts: the pieces mergeNav joins, as one (T1191, T1196)", () => {
  it("ends from the pieces that have them; a side channel joined to the main line folds into it", () => {
    const j = joinFacts([side(1), stem("mouth", "exch", { rb: { lo: null, hi: "7A" } }, [0, 10])]);
    expect([j.lo, j.hi, j.fact.shape, j.fact.rb.hi, j.km]).toEqual(["mouth", "exch", "stem", "7A", [0, 10]]);
  });
  it("side channels joined sum their channels", () => {
    expect(joinFacts([side(1), side(2)]).fact).toMatchObject({ shape: "side", ch: 3 });
  });
  it("an area stays whole only where every piece is wholly in it; a partial one stays only where it binds", () => {
    const a = stem("mouth", "exch", { areas: [{ a: "er:skeena", in: "whole", binds: "closes" }, { a: "pp:strathcona", in: "whole", binds: null }] });
    const b = stem("exch", "source", { areas: [{ a: "er:skeena", in: "whole", binds: "closes" }] });
    expect(joinFacts([a, b]).fact.areas).toEqual([{ a: "er:skeena", in: "whole", binds: "closes" }]);
  });
  it("pieces of a lake and a stream cannot join", () => {
    expect(() => joinFacts([stem("mouth", "exch"), { fact: fact({ shape: "piece" }), lo: null, hi: null }])).toThrow(PlaceError);
  });
});

describe("placeChips: ranked, the state first in the words (T1191 P3)", () => {
  const nm = (i: string) => ({ "gnis:1": "Powell Lake" }[i] ?? i);
  it("closed by an area names it; a lake partly in a cut area says partly; rules, in and partly in follow", () => {
    expect(placeChips(fact({ areas: [{ a: "pp:strathcona", in: "whole", binds: null }, { a: "er:skeena", in: "whole", binds: "closes" }] }),
                      AREAS, true, nm).map((c) => c.text))
      .toEqual(["Closed: Skeena River Eco Reserve", "In Strathcona Park"]);
    expect(placeChips(fact({ shape: "piece", areas: [{ a: "np:yoho", in: "part", binds: "closes" }] }), AREAS, true, nm).map((c) => c.text))
      .toEqual(["Closed all year · partly in Yoho National Park"]);
    expect(placeChips(fact({ areas: [{ a: "wma:creston", in: "part", binds: "rules" }, { a: "pp:strathcona", in: "part", binds: null }] }),
                      AREAS, false, nm).map((c) => c.text)).toEqual(["Partly in Creston Valley WMA"]);
    expect(placeChips(fact({ areas: [{ a: "wma:creston", in: "whole", binds: "rules" }] }), AREAS, false, nm).map((c) => c.text))
      .toEqual(["Creston Valley WMA rules"]);
  });
  it("closed all year with no area; why a side part is apart; no-access land is the access tags' chip", () => {
    expect(placeChips(fact({ shape: "side", ch: 1, why: [{ kind: "drains", w: "gnis:1" }],
                             areas: [{ a: "na:slesse", in: "whole", binds: "closes" }] }), AREAS, true, nm).map((c) => c.text))
      .toEqual(["Closed all year", "Drains to Powell Lake"]);
  });
});

// MUTATION: drop the kind check (`.filter((w) => w.kind === kind)`) -> the reserve closure line names Yoho.
describe("closureLine: the closure names its area (T1199 pick D)", () => {
  const yoho = fact({ areas: [{ a: "np:yoho", in: "whole", binds: "closes" }] });
  const PC = "Closed unless opened by Parks Canada — a national park fishing permit is required.";
  it("a national park closure names the park that closes this part", () => {
    expect(closureLine(PC, "in national parks", yoho, AREAS)).toBe(`${PC} (Yoho National Park)`);
  });
  it("a closure of another kind, another rule, or no fact: the line as it is", () => {
    expect(closureLine("No fishing.", "in ecological reserves", yoho, AREAS)).toBe("No fishing.");
    expect(closureLine("No fishing.", null, yoho, AREAS)).toBe("No fishing.");
    expect(closureLine(PC, "in national parks", null, AREAS)).toBe(PC);
  });
});

// MUTATION: give every member the town line (not only those sharing a region) -> Moose Lake in Region 3 gains one.
describe("sameNameLines: waters that share a name say where they are (T1425, proposal A)", () => {
  const towns = [{ name: "Williams Lake", kind: "city", lat: 52.13, lon: -122.14 },
                 { name: "Kamloops", kind: "city", lat: 50.67, lon: -120.33 },
                 { name: "Moose Lake", kind: "village", lat: 52.2, lon: -122.0 }];
  const w = (item: string, regions: string[], lat: number, lon: number) => ({ item, name: "Moose Lake", regions, pt: { lat, lon } });
  it("the region where it alone is there; the region and the nearest town's line where two share it", () => {
    const got = sameNameLines([w("a", ["5"], 52.2, -121.98), w("b", ["5"], 51.9, -122.4), w("c", ["3"], 50.8, -120.3),
                               { item: "d", name: "Elk River", regions: ["4"], pt: null }], towns);
    expect(got.get("c")).toEqual({ count: 3, line: "Region 3 Thompson-Nicola" });
    expect(got.get("a")!.line).toMatch(/^Region 5 Cariboo · \d+ km (N|NE|E) of Williams Lake$/);
    expect(got.get("b")!.line).toMatch(/^Region 5 Cariboo · \d+ km \w+ of Williams Lake$/);
    expect(got.get("a")!.line).not.toBe(got.get("b")!.line);
    expect(got.has("d")).toBe(false);
  });
  it("never placed from a town of its own name; a water to tell apart with no point throws", () => {
    expect(sameNameLines([w("a", ["5"], 52.2, -121.98), w("b", ["5"], 51.9, -122.4)], towns).get("a")!.line).not.toContain("of Moose Lake");
    expect(() => sameNameLines([w("a", ["5"], 1, 1), { item: "b", name: "Moose Lake", regions: ["5"], pt: null }], towns)).toThrow(PlaceError);
  });
});
