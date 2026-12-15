/**
 * (T1584) Mapbox's map cache is cleared once, at the first launch of a build that has this: a failed clear or mark is
 * logged and reported, and the next launch tries again.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@rnmapbox/maps", () => ({ clearData: async () => {} }));
import { clearMapCacheOnce, MAP_CACHE_CLEARED } from "./mapCache";

const store = (init: string | null = null) => {
  let v = init;
  let fails = false;
  return { read: () => v, write: (t: string) => { if (fails) throw new Error("disk full"); v = t; },
           failWrites: () => { fails = true; }, get value() { return v; } };
};

describe("clearMapCacheOnce (T1584)", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("clears at the first launch, marks it, and never again", async () => {
    const mark = store(), clear = vi.fn(async () => {}), failed = vi.fn();
    expect(await clearMapCacheOnce(mark, failed, clear)).toBe(false);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(mark.value).toBe(MAP_CACHE_CLEARED);
    expect(await clearMapCacheOnce(mark, failed, clear)).toBe(false);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(failed).not.toHaveBeenCalled();
  });

  it("a failed clear is logged and reported, nothing marked: the next launch tries again", async () => {
    const mark = store(), failed = vi.fn();
    expect(await clearMapCacheOnce(mark, failed, async () => { throw new Error("db locked"); })).toBe(true);
    expect(String(failed.mock.calls[0]![0])).toMatch(/clearing it failed.*db locked/);
    expect(console.warn).toHaveBeenCalled();
    expect(mark.value).toBeNull();
    const clear = vi.fn(async () => {});
    await clearMapCacheOnce(mark, failed, clear);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(mark.value).toBe(MAP_CACHE_CLEARED);
  });

  it("a mark it cannot write is reported (cleared again next launch)", async () => {
    const mark = store(), failed = vi.fn(), clear = vi.fn(async () => {});
    mark.failWrites();
    expect(await clearMapCacheOnce(mark, failed, clear)).toBe(true);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(String(failed.mock.calls[0]![0])).toMatch(/mark could not be written.*disk full/);
  });

  it("another clear's mark (an older cause) clears again", async () => {
    const mark = store("T0000"), clear = vi.fn(async () => {});
    await clearMapCacheOnce(mark, vi.fn(), clear);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(mark.value).toBe(MAP_CACHE_CLEARED);
  });
});
