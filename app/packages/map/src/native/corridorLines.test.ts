/**
 * (T1411 review) A CORRIDOR'S LINES ARE READ AT THE ATLAS ARCHIVE'S DEEPEST ZOOM, its own header's max_zoom (a z14 read
 * found nothing on a phone): the first read only finds where the river runs (a long river's box fits the budget at a low
 * zoom, whose lines are smoothed); the corridor is built from the top tiles along it. (T1438 review) The top zoom is the
 * archive's, not a constant: a z12-top archive (T1438) is read at z12, a z13-top one (before it) at z13. The archive is
 * written by `mvt.fixture.ts`.
 */
import { describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import { encodeTile, type FixtureFeature } from "../mvt.fixture";
import { newTraceCache, project, type ArchiveSource } from "../trace-geometry";
import { corridorLinesFrom, tilesAlong } from "./corridorLines";

const ID = 311274;
const line = (pts: [number, number][]): FixtureFeature => ({ id: ID, type: 2, parts: [pts] });
function archive(tiles: Record<string, FixtureFeature[]>, top = 12) {
  const calls: string[] = [];
  const src: ArchiveSource = {
    tile: async (z, x, y) => {
      const k = `${z}/${x}/${y}`;
      calls.push(k);
      return z <= top && tiles[k] ? encodeTile({ stream: tiles[k]! }, 4096) : null;
    },
    maxZoom: async () => top,
  };
  return { src, calls };
}

describe("(T1411 review) a corridor's lines", () => {
  // the river straight across z11 tile 330/702 (smoothed); at z12 the same river bends south inside tile 660/1404
  const [w, n] = project(12, 660, 1404, 1, [0, 0]), [e, s] = project(12, 660, 1404, 1, [1, 1]);
  const box: [number, number, number, number] = [w, s, e, n];
  const coarse = { "11/330/702": [line([[0, 1500], [4096, 1500]])] };
  const bend = { "12/660/1404": [line([[0, 1890], [2048, 3900], [4096, 1890]])] };

  it("are the z12 tiles' own (the atlas's top zoom), read along the first read's line", async () => {
    const { src, calls } = archive({ ...coarse, ...bend });
    const got = await corridorLinesFrom(src, newTraceCache(), [ID], box);
    const lats = got.flat().map((p) => p[1]);
    const [, deepest] = project(12, 660, 1404, 1, [0.5, 3900 / 4096]);
    expect([calls.includes("12/660/1404"), calls.filter((c) => c.startsWith("12/")).length > 4,
            calls.some((c) => c.startsWith("13/") || c.startsWith("14/")), Math.min(...lats).toFixed(4)])
      .toEqual([true, true, false, deepest.toFixed(4)]);
  });

  it("(T1438 review) a z13-top archive (before T1438) is read at its z13, where its smallest features are", async () => {
    // the same river: z12 smoothed straight, z13 bending south inside tile 1320/2808
    const z12 = { "12/660/1404": [line([[0, 1500], [4096, 1500]])] };
    const z13 = { "13/1320/2808": [line([[0, 1890], [2048, 3900], [4096, 1890]])] };
    const { src, calls } = archive({ ...coarse, ...z12, ...z13 }, 13);
    const got = await corridorLinesFrom(src, newTraceCache(), [ID], box);
    const [, deepest] = project(13, 1320, 2808, 1, [0.5, 3900 / 4096]);
    expect([calls.includes("13/1320/2808"), calls.some((c) => c.startsWith("14/")),
            Math.min(...got.flat().map((p) => p[1])).toFixed(4)]).toEqual([true, false, deepest.toFixed(4)]);
  });

  it("a section the z12 tiles do not give is refused by name, never the smoothed line", async () => {
    // a box four z11 tiles across, so the first read (at most 16 tiles) is made at z11 and finds the smoothed line there
    const [w2, n2] = project(9, 82, 175, 1, [0, 0]), [e2, s2] = project(9, 82, 175, 1, [1, 1]);
    const { src } = archive(coarse);
    await expect(corridorLinesFrom(src, newTraceCache(), [ID], [w2, s2, e2, n2])).rejects.toThrow(/were not in the z12 tiles along them/);
  });

  // (T1958, isbug-r72-saved-1) the river at every zoom from z9; its side channel in the z12 tiles alone, as the archive holds small ones
  const SIDE = ID + 1, GONE = ID + 2;
  const [w9, n9] = project(9, 82, 175, 1, [0, 0]), [e9, s9] = project(9, 82, 175, 1, [1, 1]);
  const wide: [number, number, number, number] = [w9, s9, e9, n9];
  const side: FixtureFeature = { id: SIDE, type: 2, parts: [[[100, 2000], [900, 2300]]] };
  const channel = { ...coarse, "12/660/1404": [...bend["12/660/1404"], side] };
  const [, sideLat] = project(12, 660, 1404, 1, [900 / 4096, 2300 / 4096]);

  it("a side channel that only the deepest tiles hold is read along the river, not refused after the first look", async () => {
    const { src } = archive(channel);
    const got = await corridorLinesFrom(src, newTraceCache(), [ID, SIDE], wide);
    expect([got.length, got.some((l) => l.some((p) => p[1].toFixed(4) === sideLat.toFixed(4)))]).toEqual([2, true]);
  });

  it("a side channel that leaves the river's tiles is read to its end, never saved cut short", async () => {
    // from the river down through the tiles 1404 to 1407, each piece running past its tile's edge as the archive cuts them
    const piece = (from: number, to: number): FixtureFeature => ({ id: SIDE, type: 2, parts: [[[600, from], [600, to]]] });
    const far = { ...channel, "12/660/1404": [...bend["12/660/1404"], piece(2000, 4160)], "12/660/1405": [piece(-64, 4160)], "12/660/1406": [piece(-64, 4160)],
                  "12/660/1407": [piece(-64, 3000)] };
    const [, end] = project(12, 660, 1407, 1, [600 / 4096, 3000 / 4096]);
    const got = await corridorLinesFrom(archive(far).src, newTraceCache(), [ID, SIDE], wide);
    expect(Math.min(...got.flat().map((p) => p[1])).toFixed(4)).toBe(end.toFixed(4));
  });

  it("a section that no tile of the whole box holds is not on the map: the rest is saved, and the section is reported by name", async () => {
    const reported: string[] = [], undo = setFailureSink((e) => { reported.push((e as Error).message); });
    try {
      const got = await corridorLinesFrom(archive(channel).src, newTraceCache(), [ID, SIDE, GONE], wide);
      expect([got.length, reported]).toEqual([2, [`corridor: section ${GONE} is not in the atlas; the other 2 are saved`]]);
    } finally { undo(); }
  });

  it("a tile that did not come is no proof of that: refused, never saved short", async () => {
    const undo = setFailureSink(() => {});
    try {
      const { src } = archive(channel);
      const cut: ArchiveSource = { ...src, tile: (z, x, y) => (z === 12 && x === 656 ? Promise.reject(new TypeError("Load failed")) : src.tile(z, x, y)) };
      await expect(corridorLinesFrom(cut, newTraceCache(), [ID, GONE], wide)).rejects.toThrow(/^corridor: 1 of 2 sections were not in the \d+ z12 tiles of the box$/);
    } finally { undo(); }
  });

  it("the tiles along a line: every tile within the pad, none far off", () => {
    const [lon, lat] = project(14, 2641, 5617, 1, [0.5, 0.5]);
    const got = tilesAlong([[[lon, lat], [lon + 0.05, lat]]], 14, 100).map((t) => t.join("/"));
    expect([got.includes("14/2641/5617"), got.includes("14/2643/5617"), got.some((t) => t.endsWith("/5620"))]).toEqual([true, true, false]);
  });
});
