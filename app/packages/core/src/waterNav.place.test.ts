/**
 * (T1191) The water map's names are the one place composer's where the release ships the place facts (`display.areas`
 * and every part's `part_place`), through a live salmon join exactly as through a shipped part; a release without them
 * names parts as before. MUTATION: return null from `placeName` -> the first test reads "Mouth → Skeena River Ecological
 * Reserve boundary" / the raw joined span instead of the composer's words.
 */
import { describe, expect, it } from "vitest";
import { mergeNav, partName, waterGroup, type ItemNavRows } from "./waterNav";
import type { AreasTable, PlaceFact } from "./place";

const AREAS: AreasTable = { "er:skeena": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" } };
const ENDS = { mouth: ["Mouth"], source: ["Source"], er: ["Skeena River Ecological Reserve boundary"], ex: ["Exchamsiks River confluence"] };
const f = (x: Partial<PlaceFact> = {}): PlaceFact => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...x });
const IN = f({ areas: [{ a: "er:skeena", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:skeena" }] });
const part = (partIx: number, lo: string | null, hi: string | null, place: PlaceFact, grp = 0) =>
  ({ partIx, label: "", lo, hi, grp, run: 0, place });
const river = (places: boolean): ItemNavRows => {
  const parts = [part(0, "mouth", "er", f()), part(1, "er", "ex", IN, 1), part(2, "ex", "source", f({ rb: { lo: "6", hi: null } }), 2),
                 part(3, null, null, f({ shape: "side", ch: 2 }), 2)]
    .map((p) => (places ? p : { ...p, place: undefined }));
  return { ord: 1, item: "gnis:9", name: "Skeena River", kind: "stream", tidal: [], parts,
    geo: parts.map((p) => ({ partIx: p.partIx, box: [p.partIx, 0, p.partIx + 1, 1] as const, mid: [p.partIx + 0.5, 0.5] as const })),
    marks: [{ lon: 1, lat: 0.5, token: "er", down: 0, up: [1] }, { lon: 2, lat: 0.5, token: "ex", down: 1, up: [2] },
            { lon: 3, lat: 0.5, token: null, down: 2, up: [3] }],
    sections: parts.map((p) => ({ sid: p.partIx + 1, partIx: p.partIx })), exit: null };
};

describe("the water map names parts by the place composer where the release ships the facts (T1191)", () => {
  it("each entry by its scope: ends, the area that closes it, a region line, side channels", () => {
    const g = waterGroup([river(true)], ENDS, AREAS);
    expect(g.parts.map((_, i) => partName(g, i))).toEqual([
      "Mouth → Skeena River Ecological Reserve boundary", "Inside Skeena River Eco Reserve",
      "Exchamsiks River confluence (Region 6 boundary) → Source", "2 side channels"]);
  });
  it("a live join names the joined span by the same composer (side channels fold into the main line)", () => {
    const g = mergeNav(waterGroup([river(true)], ENDS, AREAS), () => "closed");
    expect(g.parts.map((p) => p.pieces)).toEqual([[0], [1], [2, 3]]);
    expect(g.parts.map((_, i) => partName(g, i))).toEqual([
      "Mouth → Skeena River Ecological Reserve boundary", "Inside Skeena River Eco Reserve",
      "Exchamsiks River confluence (Region 6 boundary) → Source"]);
  });
  it("a release without the facts names parts as before; one with a part missing its facts throws", () => {
    const g = waterGroup([river(false)], ENDS);
    expect(partName(g, 1)).toBe("Skeena River Ecological Reserve boundary → Exchamsiks River confluence");
    const broken = waterGroup([{ ...river(true), parts: river(true).parts.map((p, i) => (i === 2 ? { ...p, place: undefined } : p)) }], ENDS, AREAS);
    expect(() => partName(broken, 0)).toThrow("has a part with no place facts");
  });
});
