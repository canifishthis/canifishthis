import { describe, expect, it, vi } from "vitest";
vi.mock("react-native", () => ({ NativeModules: {}, NativeEventEmitter: class {} }));
import { CORRIDOR_STYLE, corridorPacksOver, packListed, packStatus } from "./corridorPacks";

const shape = [[[[-123, 49], [-122.9, 49], [-122.9, 49.1], [-123, 49]]]] as const;

function fake(clear: () => Promise<unknown> = async () => 152_000_000) {
  const calls: unknown[][] = [];
  const listeners = new Map<string, (e: { payload?: Record<string, unknown> }) => void>();
  const mod = {
    createPack: vi.fn(async (o: unknown) => { calls.push(["create", o]); }),
    getPacks: vi.fn(async () => [{ metadata: JSON.stringify({ name: "c1", corridor: { v: 1 } }), state: "complete",
                                   percentage: 100, completedResourceSize: 5_000_000, requiredResourceCount: 90,
                                   completedResourceCount: 90 }]),
    pausePackDownload: vi.fn(async () => {}),
    resumePackDownload: vi.fn(async () => {}),
    deletePack: vi.fn(async () => { throw new Error("no such region"); }),
    clearAmbientCache: vi.fn(clear) as unknown as () => Promise<number>,
  };
  const events = { addListener: (n: string, f: (e: { payload?: Record<string, unknown> }) => void) => {
    listeners.set(n, f); return { remove: () => listeners.delete(n) }; } };
  return { calls, mod, listeners, packs: corridorPacksOver(mod, events, { Progress: "P", Error: "E" }) };
}

describe("(T1411 PR 2) a corridor kept by the Maps SDK", () => {
  it("hands the TileStore the outline, not a box, with the record in its metadata", async () => {
    const f = fake();
    await f.packs.create("c1", shape, { minZoom: 11, maxZoom: 14 }, { v: 1, item: "i" });
    const o = f.calls[0]![1] as Record<string, string>;
    expect([o.name, o.styleURL, o.minZoom, o.maxZoom, JSON.parse(o.bounds!), JSON.parse(o.metadata!)]).toEqual([
      "c1", CORRIDOR_STYLE, 11, 14,
      { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: shape } }] },
      { name: "c1", corridor: { v: 1, item: "i" } }]);
  });

  it("lists every region with its record; a failed call is refused by name", async () => {
    const f = fake();
    expect(await f.packs.list()).toEqual([{ id: "c1", done: true, bytes: 5_000_000, progress: 1, required: 90, completed: 90,
                                            record: { v: 1 } }]);
    await expect(f.packs.remove("c1")).rejects.toThrow("corridor pack c1: removing failed: no such region");
  });

  it("reads the module's events; a status with no name is refused", () => {
    const f = fake();
    const got: unknown[] = [];
    const off = f.packs.watch({ progress: (s) => got.push(s), error: (id, m) => got.push([id, m]) });
    f.listeners.get("P")!({ payload: { name: "c1", state: "active", percentage: 45.6, completedResourceSize: 10,
                                       requiredResourceCount: 100, completedResourceCount: 45 } });
    f.listeners.get("E")!({ payload: { name: "c1", message: "Canceled" } });
    expect(got).toEqual([{ id: "c1", done: false, bytes: 10, progress: 0.456, required: 100, completed: 45 }, ["c1", "Canceled"]]);
    off();
    expect(f.listeners.size).toBe(0);
    expect(() => packStatus({ state: "active" })).toThrow("corridor pack: a status with no name");
    expect(() => packListed({ metadata: "{}" })).toThrow("corridor pack: a listed region with no name in its metadata");
  });

  it("(T1581) frees the pictures no region holds through the module's clearAmbientCache: the bytes freed", async () => {
    const f = fake();
    expect(await f.packs.free()).toBe(152_000_000);
    expect(f.mod.clearAmbientCache).toHaveBeenCalledTimes(1);
  });

  it("(T1581, W46) a free that fails, or answers no byte count, rejects by name", async () => {
    await expect(fake(async () => { throw new Error("DatabaseError: locked"); }).packs.free())
      .rejects.toThrow("corridor pack *: freeing removed pictures failed: DatabaseError: locked");
    await expect(fake(async () => null).packs.free())
      .rejects.toThrow("corridor pack *: freeing removed pictures answered null, not a byte count");
    // a build without the patch has no such method: named too, never a silent nothing
    const f = fake();
    (f.mod as { clearAmbientCache?: unknown }).clearAmbientCache = undefined;
    await expect(f.packs.free()).rejects.toThrow(/^corridor pack \*: freeing removed pictures failed: /);
  });
});
