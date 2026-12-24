/**
 * (T1191, T1425, T1199 pick D) The one place composer: one test per grammar rule, on the design's real waters (night notes
 * `naming-model-design`, round 2-3), each pinning the finished words (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { closingAreas, closureLine, composeNames, joinFacts, PlaceError, placeChips, kmSpans, sameNameLines, sameNameOfIndex, waterRegionWords, type PlacePiece } from "./compose";
import type { AreasTable, PlaceFact } from "./types";

const AREAS: AreasTable = {
  "er:skeena": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" },
  "er:baynes": { kind: "eco_reserve", long: "Baynes Island Ecological Reserve", short: "Baynes Island Eco Reserve" },
  "wma:creston": { kind: "wma", long: "Creston Valley Wildlife Management Area", short: "Creston Valley WMA" },
  "np:yoho": { kind: "national_park", long: "Yoho National Park of Canada", short: "Yoho National Park" },
  "np:pacific_rim": { kind: "national_park", long: "Pacific Rim National Park Reserve of Canada", short: "Pacific Rim National Park Reserve" },
  "pp:strathcona": { kind: "provincial_park", long: "Strathcona Park", short: "Strathcona Park" },
  "na:slesse": { kind: "no_access", long: "Slesse RTA", short: "Slesse RTA" },
};
const ENDS = { mouth: ["Mouth"], source: ["Source", "to:the source"], exch: ["Exchamsiks River confluence"],
               euch: ["Euchiniko River confluence"], bridge: ["Canyon Bridge"], r5: ["Region 5 boundary"],
               r3a: ["Region 3 boundary (km 14.7)"], r3b: ["Region 3 boundary (km 19.2)"] };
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

  it("rule 2, stem: an end whose words already name the region line says it once (names review 2026-12-09)", () => {
    expect(names("Willow River", [stem("mouth", "r5", { rb: { lo: null, hi: "5" } }), stem("r5", "source")]).names)
      .toEqual(["Mouth → Region 5 boundary", "Region 5 boundary → Source"]);
    expect(names("Shrimpton Creek", [stem("r3a", "r3b", { rb: { lo: "3", hi: "3" } }), stem("mouth", "r3a")]).names[0])
      .toBe("Region 3 boundary (km 14.7) → Region 3 boundary (km 19.2)");
  });

  it("rule 2, side: plain 'Side channel' / 'N side channels' (Q9); 'Main channel' for mouth → source beside them (Q10)", () => {
    expect(names("Klinaklini River", [stem("mouth", "source"), side(1)]).names).toEqual(["Main channel", "Side channel"]);
    expect(names("Snehumption Creek", [stem("mouth", "bridge"), side(2)]).names).toEqual(["Mouth → Canyon Bridge", "2 side channels"]);
  });

  it("rule 2, stem: a stretch names the closed area that lies in its middle (T1759, the Nimpkish River)", () => {
    const reserve = { areas: [{ a: "er:skeena", in: "whole" as const, binds: "closes" as const }], why: [{ kind: "area" as const, a: "er:skeena" }] };
    expect(names("Nimpkish River", [stem("mouth", "bridge"), stem("bridge", "source", { around: ["er:skeena"] }), stem("exch", "exch", reserve)]).names)
      .toEqual(["Mouth → Canyon Bridge", "Canyon Bridge → Source, except Skeena River Eco Reserve", "Inside Skeena River Eco Reserve"]);
    expect(joinFacts([stem("mouth", "exch", { around: ["er:skeena"] }), stem("exch", "source")]).fact.around).toEqual(["er:skeena"]);
    expect(joinFacts([stem("mouth", "exch"), stem("exch", "source")]).fact).not.toHaveProperty("around");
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

  it("(T1473) a part wholly inside no-access land says 'Inside <area>' only when it is its water's one part inside it", () => {
    // owner 2026-12-16: "say inside if it is onyl one on that stream inside it if multiple parts are then use current name"
    const [c1, c2] = ["area:CC@km42.5", "area:CC@km43"];
    const [s1, s2, s3, s4] = ["area:S@km1.2", "area:S@km2.4", "area:S@km3.1", "area:S@km4"];
    const ends = { ...ENDS, [c1]: ["Camp Chilcoten boundary (km 42.5)"], [c2]: ["Camp Chilcoten boundary (km 43)"],
                   [s1]: ["Slesse RTA boundary (km 1.2)"], [s2]: ["Slesse RTA boundary (km 2.4)"],
                   [s3]: ["Slesse RTA boundary (km 3.1)"], [s4]: ["Slesse RTA boundary (km 4)"] };
    const areas: AreasTable = { ...AREAS, "na:cc": { kind: "no_access", long: "Camp Chilcoten", short: "Camp Chilcoten" } };
    const inLand = (a: string) => ({ areas: [{ a, in: "whole" as const, binds: null }], why: [{ kind: "area" as const, a }] });
    const say = (water: string, e: PlacePiece[]) => composeNames(water, e, ends, areas).names;
    // Mackin Creek: its one part inside Camp Chilcoten
    expect(say("Mackin Creek", [stem("mouth", c1), stem(c1, c2, inLand("na:cc")), stem(c2, "source")]))
      .toEqual(["Mouth → Camp Chilcoten boundary (km 42.5)", "Inside Camp Chilcoten", "Camp Chilcoten boundary (km 43) → Source"]);
    // two parts inside one area: each keeps today's name
    expect(say("X Creek", [stem("mouth", s1), stem(s1, s2, inLand("na:slesse")), stem(s2, s3), stem(s3, s4, inLand("na:slesse")),
                           stem(s4, "source")]))
      .toEqual(["Mouth → Slesse RTA boundary (km 1.2)", "Slesse RTA boundary (km 1.2) → Slesse RTA boundary (km 2.4)",
                "Slesse RTA boundary (km 2.4) → Slesse RTA boundary (km 3.1)",
                "Slesse RTA boundary (km 3.1) → Slesse RTA boundary (km 4)", "Slesse RTA boundary (km 4) → Source"]);
    // outside the area between two of its boundaries (no area fact): unchanged
    expect(say("X Creek", [stem("mouth", s1), stem(s1, s2), stem(s2, "source")])[1])
      .toBe("Slesse RTA boundary (km 1.2) → Slesse RTA boundary (km 2.4)");
    // inside it, but only one end on its boundary (the source lies inside): not what the owner was asked, unchanged
    expect(say("X Creek", [stem("mouth", s1), stem(s1, "source", inLand("na:slesse"))])[1]).toBe("Slesse RTA boundary (km 1.2) → Source");
    // (review of #1021) ends on Slesse RTA's boundary, the part wholly in Camp Chilcoten: today's name
    expect(say("X Creek", [stem("mouth", s1), stem(s1, s2, inLand("na:cc")), stem(s2, "source")])[1])
      .toBe("Slesse RTA boundary (km 1.2) → Slesse RTA boundary (km 2.4)");
    // (review of #1021) one part wholly in Slesse RTA, another partly in it: today's name for both
    const partly = { areas: [{ a: "na:slesse", in: "part" as const, binds: null }], why: [] };
    expect(say("X Creek", [stem("mouth", s1, partly), stem(s1, s2, inLand("na:slesse")), stem(s2, "source")]))
      .toEqual(["Mouth → Slesse RTA boundary (km 1.2)", "Slesse RTA boundary (km 1.2) → Slesse RTA boundary (km 2.4)",
                "Slesse RTA boundary (km 2.4) → Source"]);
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
  it("(T1554) a park's chip says it is land the map draws in a colour of its own; a WMA's does not", () => {
    const nmm = (i: string) => i;
    const park = placeChips(fact({ areas: [{ a: "pp:strathcona", in: "whole", binds: null }, { a: "np:yoho", in: "part", binds: "rules" }, { a: "wma:creston", in: "whole", binds: "rules" }] }), AREAS, false, nmm);
    expect(park.map((c) => [c.text, c.land ?? null])).toEqual([["Creston Valley WMA rules", null], ["In Strathcona Park", "park"], ["Partly in Yoho National Park", "park"]]);
  });
  it("(T1722, owner 2026-12-22) a National Wildlife Area's chip says so too: the map draws it with the parks", () => {
    const key = "area:wildlife_areas_open:widgeon_valley_national_wildlife_area", name = "Widgeon Valley National Wildlife Area";
    const got = (within: "whole" | "part") => placeChips(fact({ areas: [{ a: key, in: within, binds: "rules" }] }), { [key]: { kind: "other", long: name, short: name } }, false, (i) => i);
    expect([...got("whole"), ...got("part")].map((c) => [c.text, c.land ?? null]))
      .toEqual([["Widgeon Valley National Wildlife Area rules", "park"], ["Partly in Widgeon Valley National Wildlife Area", "park"]]);
  });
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

// MUTATION: drop the kind check (`.filter((w) => w.kind === kind)`) -> the reserve closure line names Yoho; give the
// reserve the "after" form -> "No fishing. (Skeena River Eco Reserve)".
describe("closureLine: the closure names its area (T1199 pick D)", () => {
  const yoho = fact({ areas: [{ a: "np:yoho", in: "whole", binds: "closes" }] });
  const PC = "Closed unless opened by Parks Canada — a national park fishing permit is required.";
  it("a national park closure names the park that closes this part", () => {
    expect(closureLine(PC, "in national parks", yoho, AREAS)).toBe(`${PC} (Yoho National Park)`);
  });
  it("a reserve closure reads 'No fishing in <reserve>.' (owner 2026-12-08)", () => {
    const skeena = fact({ areas: [{ a: "er:skeena", in: "whole", binds: "closes" }] });
    expect(closureLine("No fishing for any game fish.", "in ecological reserves", skeena, AREAS)).toBe("No fishing in Skeena River Eco Reserve.");
    expect(closureLine("Closed unless opened.", "in ecological reserves", skeena, AREAS, true))
      .toBe("Closed unless opened. (Skeena River Eco Reserve)");
  });
  it("a closure of another kind, another rule, or no fact: the line as it is", () => {
    expect(closureLine("No fishing.", "in ecological reserves", yoho, AREAS)).toBe("No fishing.");
    expect(closureLine("No fishing.", null, yoho, AREAS)).toBe("No fishing.");
    expect(closureLine(PC, "in national parks", null, AREAS)).toBe(PC);
  });
});

// MUTATION: drop the park reserves row from CLOSURE_KINDS -> Cheewhat's closure names nothing; give it the "after" form ->
// "No fishing. (Pacific Rim National Park Reserve)"; answer from every closing area, whatever its kind -> the reserve row
// names Baynes Island.
describe("(T1611) closingAreas: which park or reserve a closure closes this part by", () => {
  const ROW = "Pacific Rim, Gwaii Haanas and Gulf Islands National Park Reserves";   // the row's place words (p.9)
  const cheewhat = fact({ areas: [{ a: "np:pacific_rim", in: "whole", binds: "closes" }, { a: "er:baynes", in: "whole", binds: "closes" }] });
  it("the park reserves row names the one reserve of its three that closes this part, as a reserve closure reads", () => {
    expect(closingAreas(ROW, cheewhat, AREAS)).toEqual({ names: ["Pacific Rim National Park Reserve"], form: "in" });
    expect(closureLine("No fishing for any game fish.", ROW, cheewhat, AREAS)).toBe("No fishing in Pacific Rim National Park Reserve.");
    expect(closingAreas("in ecological reserves", cheewhat, AREAS)).toEqual({ names: ["Baynes Island Eco Reserve"], form: "in" });
  });
  it("an area the part's facts do not name is never named: a whole water inside a park whose facts list none", () => {
    expect(closingAreas(ROW, fact({ areas: [] }), AREAS)).toBeNull();
    expect(closingAreas(ROW, fact({ areas: [{ a: "np:pacific_rim", in: "part", binds: "rules" }] }), AREAS)).toBeNull();
    expect(closingAreas("in national parks", null, AREAS)).toBeNull();
    expect(closingAreas("in Region 6", cheewhat, AREAS)).toBeNull();
  });
});

// MUTATION: drop the Haida Gwaii branch of waterRegionWords -> Sandy Creek near Lockeport reads "Vancouver Island" again.
describe("sameNameLines: Haida Gwaii waters say Haida Gwaii, not Region 1's Vancouver Island (T1636)", () => {
  const towns = [{ name: "Lockeport", kind: "village", lat: 53.2, lon: -132.0 }, { name: "Duncan", kind: "city", lat: 48.78, lon: -123.7 }];
  const sandy = (item: string, mus: string[], town: string, lat: number, lon: number) =>
    ({ item, name: "Sandy Creek", regions: ["1"], mus, town, pt: { lat, lon } });
  it("units all in 6-12 / 6-13 read Haida Gwaii; a Vancouver Island namesake keeps its region; the two still differ", () => {
    const got = sameNameLines([sandy("hg", ["6-12"], "Lockeport", 53.2, -132.0), sandy("vi", ["1-6"], "Duncan", 48.8, -123.7)], towns);
    expect(got.get("hg")).toBe("Haida Gwaii · near Lockeport");
    expect(got.get("vi")).toBe("Vancouver Island · near Duncan");
  });
  it("sameNameOfIndex hands the index's units on", () => {
    const wt = (item: string, mus: string[], near: string, pt: [number, number]) => [{ item, name: "Sandy Creek", regions: ["1"], mus, near: { name: near } }, [item, pt] as const] as const;
    const a = wt("hg", ["6-12"], "Lockeport", [-132.0, 53.2]), b = wt("vi", ["1-6"], "Duncan", [-123.7, 48.8]);
    expect(sameNameOfIndex([a[0], b[0]], new Map([a[1], b[1]]), towns).get("hg")).toBe("Haida Gwaii · near Lockeport");
  });
  it("6-13 too; units half in Haida Gwaii keep the region's name; no units known: the region's name", () => {
    expect(sameNameLines([sandy("a", ["6-13"], "Lockeport", 53.2, -132.0), sandy("b", ["6-12", "6-13"], "Lockeport", 53.3, -132.1)], towns).get("a"))
      .toMatch(/^Haida Gwaii · /);
    expect(waterRegionWords(["1"], ["1-6", "6-12"])).toBe("Vancouver Island");
    expect(waterRegionWords(["1"])).toBe("Vancouver Island");
  });
});

// MUTATION: run tellApart on every member (not only those whose B words are alike) -> the Kamloops Moose Lake loses
// "near Kamloops"; drop the town (region alone) -> "Cariboo · near Williams Lake" fails.
describe("sameNameLines: waters that share a name say where they are (T1425 pick B)", () => {
  const towns = [{ name: "Williams Lake", kind: "city", lat: 52.13, lon: -122.14 },
                 { name: "Kamloops", kind: "city", lat: 50.67, lon: -120.33 },
                 { name: "Moose Lake", kind: "village", lat: 52.2, lon: -122.0 }];
  const w = (item: string, regions: string[], town: string | null, lat: number, lon: number) =>
    ({ item, name: "Moose Lake", regions, town, pt: { lat, lon } });
  it("every one says its region and the town it is near; the region alone where no town is near; no count", () => {
    const got = sameNameLines([w("a", ["5"], "Williams Lake", 52.2, -121.98), w("b", ["3"], "Kamloops", 50.8, -120.3),
                               w("c", ["7B"], null, 58.8, -122.7), { item: "d", name: "Elk River", regions: ["4"], town: "Fernie", pt: null }], towns);
    expect(Object.fromEntries(got)).toEqual({ a: "Cariboo · near Williams Lake", b: "Thompson-Nicola · near Kamloops", c: "Peace" });
  });
  it("where region and town still read alike, the km line from the nearest town tells them apart", () => {
    const got = sameNameLines([w("a", ["5"], "Williams Lake", 52.2, -121.98), w("b", ["5"], "Williams Lake", 51.9, -122.4),
                               w("c", ["3"], "Kamloops", 50.8, -120.3)], towns);
    expect(got.get("c")).toBe("Thompson-Nicola · near Kamloops");
    expect(got.get("a")).toMatch(/^Cariboo · \d+ km (N|NE|E) of Williams Lake$/);
    expect(got.get("b")).toMatch(/^Cariboo · \d+ km \w+ of Williams Lake$/);
    expect(got.get("a")).not.toBe(got.get("b"));
  });
  // MUTATION: one tellApart run per alike set again -> both "Thompson-Nicola · 38.2 km W of 70 Mile House"
  it("(0.12.0 site build) two alike sets of one region are told apart together: the Wild Goose Lakes, no line twice", () => {
    const mile = [{ name: "70 Mile House", kind: "village", lat: 51.313496, lon: -121.3936 }];
    const g = (item: string, town: string | null, lon: number, lat: number) =>
      ({ item, name: "Wild Goose Lakes", regions: ["3"], town, pt: { lat, lon } });
    const got = sameNameLines([g("near1", "Spilmouse 4", -121.911945, 51.427598), g("near2", "Spilmouse 4", -121.909702, 51.427101),
                               g("none1", null, -121.912301, 51.426511), g("none2", null, -121.90702, 51.427209)], mile);
    const lines = [...got.values()];
    expect(lines).toHaveLength(4);
    expect(new Set(lines).size).toBe(4);
    for (const l of lines) expect(l).toMatch(/^Thompson-Nicola · [\d.]+ (km|m) W of 70 Mile House$/);
  });
  // MUTATION: the next towns out read in whole km only -> both "37 km NE of Beta"
  it("(0.12.0 site build) alike to the metre from the nearest town: the next town out reads finer too (the Jennings Lakes)", () => {
    const two = [{ name: "Alpha", kind: "village", lat: 50, lon: -120 }, { name: "Beta", kind: "village", lat: 50.3, lon: -119.5 }];
    const j = (item: string, lon: number) => ({ item, name: "Jennings Lakes", regions: ["6"], town: null, pt: { lat: 50.2, lon } });
    const got = sameNameLines([j("west", -120.002), j("east", -119.998)], two);
    expect(got.get("west")).not.toBe(got.get("east"));
    expect(got.get("west")).toMatch(/^Skeena · [\d.]+ km \w+ of Beta$/);
  });
  it("never placed from a town of its own name; alike waters with no point throw", () => {
    expect(sameNameLines([w("a", ["5"], null, 52.2, -121.98), w("b", ["5"], null, 51.9, -122.4)], towns).get("a")).not.toContain("of Moose Lake");
    expect(() => sameNameLines([w("a", ["5"], null, 1, 1), { item: "b", name: "Moose Lake", regions: ["5"], town: null, pt: null }], towns))
      .toThrow(PlaceError);
  });
});

// MUTATION: read the point as [lat, lon] -> the two Cariboo waters fall back to the wrong side of Williams Lake; drop the
// empty-points guard -> the old release throws (its alike waters have no point).
describe("sameNameOfIndex: the release's lines from the search index (T1425 pick B)", () => {
  const places = [{ name: "Williams Lake", kind: "city", lat: 52.13, lon: -122.14 }];
  const ix = [{ item: "a", name: "Moose Lake", regions: ["5"], near: { name: "Williams Lake" } },
              { item: "b", name: "Moose Lake", regions: ["5"], near: { name: "Williams Lake" } },
              { item: "c", name: "Elk River", regions: ["4"], near: null }];
  it("the near town from the index; the km line from item_place's [lon, lat] where they read alike", () => {
    const got = sameNameOfIndex(ix, new Map([["a", [-122.14, 52.4] as const], ["b", [-122.14, 51.9] as const]]), places);
    expect(Object.fromEntries(got)).toEqual({ a: "Cariboo · 30 km N of Williams Lake", b: "Cariboo · 26 km S of Williams Lake" });
  });
  it("a release cut before item_place says nothing", () => {
    expect(sameNameOfIndex(ix, new Map(), places).size).toBe(0);
  });
});

// MUTATION: take the lowest other km (not the next lower) -> the third part spans from 12, not 30.
// MUTATION: count every part's km, not only a stem part's -> the side channel's km 20 cuts the stem part's span to 20–30.
describe("kmSpans: each part's km from the mouth (T1191 rule 3)", () => {
  const stem = (km: number | null) => ({ km, shape: "stem" as const });
  it("from the next lower part's top to its own; 0 for the lowest; none for a part with no km", () => {
    expect(kmSpans([stem(12), stem(null), stem(30), stem(41.5)])).toEqual([[0, 12], null, [12, 30], [30, 41.5]]);
  });
  it("a side channel's km (where it meets the stem) is no stem point: no span of its own, none cut short", () => {
    expect(kmSpans([stem(12), { km: 20, shape: "side" }, stem(30), { km: 25, shape: "piece" }, { km: 5, shape: null }]))
      .toEqual([[0, 12], null, [12, 30], null, null]);
  });
});
