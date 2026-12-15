/**
 * (T1578) THE SEARCH INDEX AND THE SHARED-NAME LINES IN SLICES: on a phone the first card of a session built both in one piece
 * and held the JS thread 1 to 4.6 s (the card's name line asks for them). As steps (`sliced.ts`) they give the same answer and
 * offer the thread back every few thousand rows.
 */
import { describe, expect, it } from "vitest";
import { sameNameOfIndex, sameNameOfIndexSteps } from "./place/compose";
import { buildSearchIndex, queryIndex, searchIndexSteps, type IndexWater, type SearchIndexData } from "./searchIndex";
import { runNow, runSliced, YIELD_EVERY, type Steps } from "./sliced";

const N = 3 * YIELD_EVERY + 17;
const water = (i: number): IndexWater => ({
  item: `w${i}`, name: i % 7 === 0 ? "Twin Lake" : `Creek ${i}`, kind: i % 2 ? "stream" : "lake", size: i, areaHa: null, pieces: 1,
  regions: [String(1 + (i % 8))], mus: [], near: null, nameSource: null,
});
const data: SearchIndexData<IndexWater, { place: string; name: string; kind: string; lat: number; lon: number; pop: number | null }> = {
  waters: Array.from({ length: N }, (_, i) => water(i)),
  aliases: [{ item: "w3", alias: "Three Creek", source: null }],
  places: [{ place: "p1", name: "Hope", kind: "town", lat: 49.38, lon: -121.44, pop: 6000 }],
  cuts: [],
};
const points = new Map(data.waters.map((w, i) => [w.item, [-121 - i / 1e4, 49 + i / 1e4] as const]));
const yields = <T>(g: Steps<T>): number => { let n = 0; for (;;) { const r = g.next(); if (r.done) return n; n++; } };

describe("(T1578) the search index in slices", () => {
  it("is the one-piece index: the same answers to the same questions", async () => {
    const one = buildSearchIndex(data), sliced = await runSliced(searchIndexSteps(data), 0, async () => {});
    expect(sliced.entries).toBe(one.entries);
    for (const q of ["twin", "creek 1234", "three", "hope"]) expect(queryIndex(sliced, q, 10, 6)).toEqual(queryIndex(one, q, 10, 6));
  });
  it("gives the thread back every few thousand rows", () => {
    expect(yields(searchIndexSteps(data))).toBeGreaterThanOrEqual(3);
  });
});

describe("(T1578) the shared-name lines in slices", () => {
  it("are the one-piece lines", async () => {
    const ix = buildSearchIndex(data);
    const one = sameNameOfIndex(ix.waters, points, ix.places);
    const sliced = await runSliced(sameNameOfIndexSteps(ix.waters, points, ix.places), 0, async () => {});
    expect(one.size).toBeGreaterThan(0);
    expect([...sliced]).toEqual([...one]);
    expect(runNow(sameNameOfIndexSteps(ix.waters, points, ix.places))).toEqual(one);
  });
  it("give the thread back every few thousand waters", () => {
    const ix = buildSearchIndex(data);
    expect(yields(sameNameOfIndexSteps(ix.waters, points, ix.places))).toBeGreaterThanOrEqual(3);
  });
});
