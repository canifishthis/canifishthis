/**
 * (T1742) FOLLOWING THE OPEN WATER'S READ: a slow line, no signal and a water closed meanwhile, over an archive held in memory.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeTile } from "./mvt.fixture";
import { project, type ArchiveSource } from "./trace-geometry";
import { AGAIN_MS, followWater } from "./water-read";

const [LON, LAT] = project(12, 660, 1404, 1, [0.5, 0.5]);
const BOX = [LON - 0.01, LAT - 0.005, LON + 0.01, LAT + 0.005] as const;
const TILE = encodeTile({ stream: [{ id: 501, type: 2, parts: [[[100, 100], [900, 900]]] }] });
let line: "good" | "none" | "held" = "good";
let release: () => void = () => {};
let archives = 0;
const open = (): ArchiveSource => ({
  maxZoom: async () => {
    if (line === "none") throw new TypeError("Failed to fetch");
    if (line === "held") await new Promise<void>((r) => { release = r; });
    return 12;
  },
  tile: async (z, x, y) => (z === 12 && x === 660 && y === 1404 ? TILE : null),
});
/** each test its own archive path: what one read is kept for the next (`atlasTrace`) */
const follow = (id = 501) => {
  const got: number[][] = [], faults: string[] = [], none: true[] = [];
  const f = followWater({ atlas: `file:///d/water-read-${++archives}.pmtiles`, ids: [id], box: BOX, open,
                          got: (p) => got.push(p.map((x) => x.id)), none: () => none.push(true), report: (e) => faults.push(String(e)) });
  return { ...f, got, faults, none };
};
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => { vi.useFakeTimers(); line = "good"; });
afterEach(() => { vi.useRealTimers(); });

describe("followWater", () => {
  it("hands the water over once and asks no more", async () => {
    const w = follow();
    await wait(200_000);
    expect(w.got).toEqual([[501]]);
    w.retry();
    await wait(200_000);
    expect({ got: w.got, faults: w.faults }).toEqual({ got: [[501]], faults: [] });
  });

  it("no signal: each failure is reported, it asks again on the growing wait, and gives the water once the line is back", async () => {
    line = "none";
    const w = follow();
    await wait(0);
    await wait(AGAIN_MS[0]);
    expect({ got: w.got, faults: w.faults }).toEqual({ got: [], faults: ["TypeError: Failed to fetch", "TypeError: Failed to fetch"] });
    line = "good";
    await wait(AGAIN_MS[1]);
    expect(w.got).toEqual([[501]]);
  });

  it("the connection back asks at once, also after the last wait", async () => {
    line = "none";
    const w = follow();
    await wait(200_000);
    expect(w.faults.length).toBe(1 + AGAIN_MS.length);
    line = "good";
    w.retry();
    await wait(0);
    expect(w.got).toEqual([[501]]);
  });

  it("no tile holds the water: said once, and not asked again", async () => {
    const w = follow(777);
    await wait(200_000);
    expect({ got: w.got, none: w.none, faults: w.faults }).toEqual({ got: [], none: [true], faults: [] });
  });

  it("a slow answer for a water closed meanwhile is dropped", async () => {
    line = "held";
    const w = follow();
    await wait(5000);
    w.stop();
    release();
    await wait(200_000);
    expect({ got: w.got, faults: w.faults }).toEqual({ got: [], faults: [] });
  });
});
