// @vitest-environment jsdom
/** (T1680) a source or a tile that did not come is asked for again: on a growing wait, and when the connection is back. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AGAIN_MS } from "../water-read";
import { QUIET_MS, followFailures } from "./again";

const T1 = { z: 9, x: 81, y: 175 }, T2 = { z: 9, x: 82, y: 175 };
let now = 0;
const map = (tiles?: string[]) => {
  const src = { url: "pmtiles://https://t.example/atlas.pmtiles", tiles, setUrl: vi.fn() };
  return { src, m: { getSource: vi.fn(() => src), refreshTiles: vi.fn() } };
};
beforeEach(() => { vi.useFakeTimers(); now = 0; });
afterEach(() => { vi.useRealTimers(); });

describe("a map that lost a request", () => {
  it("asks for its source's description again, so the water comes without a reload", () => {
    const { src, m } = map();
    const f = followFailures(m as never, () => now);
    f.failed("atlas");
    expect(src.setUrl).not.toHaveBeenCalled();
    vi.advanceTimersByTime(AGAIN_MS[0]);
    expect(src.setUrl.mock.calls).toEqual([["pmtiles://https://t.example/atlas.pmtiles"]]);
    expect(m.refreshTiles).not.toHaveBeenCalled();
    f.stop();
  });

  it("asks for the tiles that failed, each once, and for no other", () => {
    const { m } = map(["x"]);
    const f = followFailures(m as never, () => now);
    f.failed("atlas", T1); f.failed("atlas", T2); f.failed("atlas", T1);
    vi.advanceTimersByTime(AGAIN_MS[0]);
    expect(m.refreshTiles.mock.calls).toEqual([["atlas", [T1, T2]]]);
    f.stop();
  });

  it("waits longer each time and then stops, until the connection comes back", () => {
    const { m } = map(["x"]);
    const f = followFailures(m as never, () => now);
    for (const w of AGAIN_MS) { f.failed("atlas", T1); vi.advanceTimersByTime(w - 1); const n = m.refreshTiles.mock.calls.length; vi.advanceTimersByTime(1); expect(m.refreshTiles.mock.calls.length).toBe(n + 1); }
    f.failed("atlas", T1);
    vi.advanceTimersByTime(3_600_000);
    expect(m.refreshTiles).toHaveBeenCalledTimes(AGAIN_MS.length);
    window.dispatchEvent(new Event("online"));
    expect(m.refreshTiles).toHaveBeenCalledTimes(AGAIN_MS.length + 1);
    f.stop();
  });

  it("starts the waits over after a quiet time", () => {
    const { m } = map(["x"]);
    const f = followFailures(m as never, () => now);
    for (const w of AGAIN_MS) { f.failed("atlas", T1); vi.advanceTimersByTime(w); }
    now = QUIET_MS + 1;
    f.failed("atlas", T2);
    vi.advanceTimersByTime(AGAIN_MS[0]);
    expect(m.refreshTiles).toHaveBeenLastCalledWith("atlas", [T2]);
    f.stop();
  });

  it("does nothing once the map is gone", () => {
    const { m } = map(["x"]);
    const f = followFailures(m as never, () => now);
    f.failed("atlas", T1);
    f.stop();
    vi.advanceTimersByTime(3_600_000);
    window.dispatchEvent(new Event("online"));
    expect(m.refreshTiles).not.toHaveBeenCalled();
  });
});
