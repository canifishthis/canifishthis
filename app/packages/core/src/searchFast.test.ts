/**
 * Search's short cuts give the long way's answer: a plain name's key, the letters a word lacks (which spares it the edit
 * distance), and the nearest towns kept as they pass instead of all of them sorted. Each long way is written out here.
 */
import { describe, expect, it } from "vitest";
import { boundedEdits, buildSearchIndex, editsAllowed, queryIndex, tellApart, type IndexWater } from "./searchIndex";
import { nameKey, searchKey } from "./searchKey";
import { metresApart } from "./trace";

/** a fixed run of numbers under `n` */
const dice = (seed: number) => (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };

describe("a name's key", () => {
  it("is the folded one for plain names and for every other", () => {
    const folded = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
    for (const s of ["Elk River", "10 Mile Lake", "a", "", " Elk", "Elk  River", "Elk River ", "Barrière Lake", "Children's Pond", "St. Mary", "Tl’ell River", "Elk\tRiver"]) {
      expect(searchKey(s)).toBe(folded(s));
      expect([nameKey(s), nameKey(s)]).toEqual([folded(s), folded(s)]);
    }
  });
});

describe("a close spelling", () => {
  // MUTATION: `lacks` counts one letter too few -> a word two edits away is lost
  it("finds every word the edit distance alone would, and no other", () => {
    const r = dice(11), word = () => Array.from({ length: 4 + r(6) }, () => "abcde15-"[r(7)]).join("");
    const names = [...new Set(Array.from({ length: 400 }, word))];
    const ix = buildSearchIndex({ aliases: [], places: [], waters: names.map((name): IndexWater =>
      ({ item: name, name, kind: "stream", size: 1, areaHa: null, pieces: 1, regions: [], mus: [], near: null })) });
    let slips = 0;
    for (let i = 0; i < 300; i++) {
      const q = word(), k = editsAllowed(q.length);
      const near = names.filter((w) => w.includes(q) || boundedEdits(q, w, k) <= k || (w.length > q.length && boundedEdits(q, w.slice(0, q.length), k) <= k));
      const typed = names.filter((w) => w.includes(q)).length;
      if (typed >= 8) continue;   // close spellings are not looked for
      const got = queryIndex(ix, q, Infinity).waters.map((w) => w.item);
      expect(new Set(got), q).toEqual(new Set(q.length >= 5 ? [...near, ...names.filter((w) => w[0] === q[0] && w.startsWith(q))] : near));
      slips += near.length - typed;
    }
    expect(slips).toBeGreaterThan(300);
  });
});

describe("telling places apart", () => {
  // MUTATION: `>= worst` for a town as far as the last one kept, or the latitude bound twice as strict -> another town is named
  it("names the same nearest towns as sorting them all, ties by their order", () => {
    const r = dice(5), at = () => ({ lat: 49 + r(40) / 10, lon: -125 + r(60) / 10 });
    const towns = Array.from({ length: 150 }, (_, i) => ({ name: `Town ${i}`, kind: "town", ...at() }));
    for (let i = 0; i < 200; i++) {
      const p = at();
      const first = towns.map((t) => ({ t, d: metresApart(p, t) })).sort((a, b) => a.d - b.d)[0]!;
      expect(tellApart([p], towns, "x")[0]).toMatch(new RegExp(` of ${first.t.name}$`));
    }
    // four alike points run through every reading of the first town and on to the fourth's
    const p = at(), four = towns.map((t) => ({ t, d: metresApart(p, t) })).sort((a, b) => a.d - b.d).slice(0, 4);
    expect(tellApart([p, p], towns, "x")[0]).toMatch(new RegExp(` of ${four[3]!.t.name}$`));
  });
});
