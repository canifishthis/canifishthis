/** (T1928) GL's lost worker file is asked for again, and the page's maps are made anew once it comes. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("maplibre-gl", () => ({ getVersion: () => "6.19.0" }));
import { askWhole, DOWN_MS, REMAKES, workerAgain, type Remake } from "./workerAgain";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const page = (comes: () => boolean) => {
  const seen: Remake[] = [], ask = vi.fn(async (_url: string) => comes());
  const w = workerAgain({ url: () => "/w.mjs", ask, waits: [1000, 3000] });
  w.subscribe(() => { seen.push(w.get()); });
  return { w, ask, seen };
};
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("GL's lost worker file", () => {
  it("is asked for after a wait that grows, never faster than the last; once it comes every map is down for a moment, then made anew", async () => {
    let there = false;
    const { w, ask, seen } = page(() => there);
    w.lost(); w.lost(); w.lost();                       // a pool of three workers, and every map of the page
    await pass(999);
    expect(ask).toHaveBeenCalledTimes(0);
    await pass(1); await pass(3000); await pass(3000);
    expect([ask.mock.calls.map((c) => c[0]), seen]).toEqual([["/w.mjs", "/w.mjs", "/w.mjs"], []]);
    there = true;
    await pass(3000);
    expect(seen).toEqual([{ round: 0, down: true }]);
    await pass(DOWN_MS);
    expect(seen).toEqual([{ round: 0, down: true }, { round: 1, down: false }]);
    await pass(60_000);
    expect(ask).toHaveBeenCalledTimes(4);
  });
  it("back online it is asked for at once; with nothing lost, online asks for nothing", async () => {
    const { w, ask } = page(() => true);
    w.online(); await pass(0);
    expect(ask).toHaveBeenCalledTimes(0);
    w.lost(); w.online(); await pass(DOWN_MS);
    expect([ask.mock.calls.length, w.get()]).toEqual([1, { round: 1, down: false }]);
  });
  it("has come only when all of it has: a file cut off, refused or never answered is asked for again", async () => {
    const cut = { ok: true, arrayBuffer: () => Promise.reject(new TypeError("network error")) }, whole = async () => new ArrayBuffer(8);
    const answer = vi.fn().mockResolvedValueOnce(cut).mockResolvedValueOnce({ ok: false, arrayBuffer: whole }).mockRejectedValueOnce(new DOMException("", "TimeoutError"))
      .mockResolvedValueOnce({ ok: true, arrayBuffer: whole });
    vi.stubGlobal("fetch", answer);
    expect([await askWhole("/w"), await askWhole("/w"), await askWhole("/w"), await askWhole("/w")]).toEqual([false, false, false, true]);
    vi.unstubAllGlobals();
  });
  it("a worker that fails with its file there is not made for ever", async () => {
    const { w, ask } = page(() => true);
    for (let i = 0; i < 10; i++) { w.lost(); await pass(10_000); }
    expect([ask.mock.calls.length, w.get()]).toEqual([REMAKES, { round: REMAKES, down: false }]);
  });
});
