/**
 * (T1411 review) A CORRIDOR'S LINES ARE READ AT THE ATLAS'S DEEPEST ZOOM: the first read only finds where the river runs
 * (a long river's box fits the budget at a low zoom, whose lines are smoothed); the corridor is built from the z14 tiles
 * along it. The archive is written by `mvt.fixture.ts`.
 */
import { describe, expect, it } from "vitest";
import { encodeTile, type FixtureFeature } from "../mvt.fixture";
import { newTraceCache, project, type TileSource } from "../trace-geometry";
import { CORRIDOR_READ_Z, corridorLinesFrom, tilesAlong } from "./corridorLines";

const ID = 311274;
const line = (pts: [number, number][]): FixtureFeature => ({ id: ID, type: 2, parts: [pts] });
function archive(tiles: Record<string, FixtureFeature[]>) {
  const calls: string[] = [];
  const src: TileSource = { tile: async (z, x, y) => {
    const k = `${z}/${x}/${y}`;
    calls.push(k);
    return tiles[k] ? encodeTile({ stream: tiles[k]! }, 4096) : null;
  } };
  return { src, calls };
}

describe("(T1411 review) a corridor's lines", () => {
  // the river straight across z12 tile 660/1404 (smoothed); at z14 the same river bends south inside tile 2641/5617
  const [w, n] = project(12, 660, 1404, 1, [0, 0]), [e, s] = project(12, 660, 1404, 1, [1, 1]);
  const box: [number, number, number, number] = [w, s, e, n];
  const coarse = { "12/660/1404": [line([[0, 1500], [4096, 1500]])] };
  const bend = { "14/2641/5617": [line([[0, 1890], [2048, 3900], [4096, 1890]])] };

  it("are the z14 tiles' own, read along the first read's line", async () => {
    const { src, calls } = archive({ ...coarse, ...bend });
    const got = await corridorLinesFrom(src, newTraceCache(), [ID], box);
    const lats = got.flat().map((p) => p[1]);
    const [, deepest] = project(14, 2641, 5617, 1, [0.5, 3900 / 4096]);
    expect([CORRIDOR_READ_Z, calls.includes("14/2641/5617"), calls.filter((c) => c.startsWith("14/")).length > 4,
            Math.min(...lats).toFixed(4)]).toEqual([14, true, true, deepest.toFixed(4)]);
  });

  it("a section the z14 tiles do not give is refused by name, never the smoothed line", async () => {
    const { src } = archive(coarse);
    await expect(corridorLinesFrom(src, newTraceCache(), [ID], box)).rejects.toThrow(/were not in the z14 tiles along them/);
  });

  it("the tiles along a line: every tile within the pad, none far off", () => {
    const [lon, lat] = project(14, 2641, 5617, 1, [0.5, 0.5]);
    const got = tilesAlong([[[lon, lat], [lon + 0.05, lat]]], 14, 100).map((t) => t.join("/"));
    expect([got.includes("14/2641/5617"), got.includes("14/2643/5617"), got.some((t) => t.endsWith("/5620"))]).toEqual([true, true, false]);
  });
});
