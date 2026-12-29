/** (T2120) The map's last place, kept on the device: read back as it was, one write a rest, a damaged file said and never a camera. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { createLastPlace, LAST_PLACE_REST_MS } from "./lastPlace";
import { appBecameActive, appBecameInactive } from "./today";

const store = (v: string | null = null) => { const s = { v, writes: 0, read: () => s.v, write: (t: string) => { s.v = t; s.writes++; } }; return s; };
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("(T2120) where the map was left", () => {
  it("nothing kept: none; a run of pans is one write, of the last place, read back at the next start", () => {
    const s = store(), p = createLastPlace(s);
    expect(p.read()).toBeNull();
    p.keep({ lat: 49.5, lon: -121, zoom: 9 });
    vi.advanceTimersByTime(LAST_PLACE_REST_MS - 1);
    p.keep({ lat: 50.1113, lon: -120.7862, zoom: 11.25 });
    vi.advanceTimersByTime(LAST_PLACE_REST_MS);
    expect([s.writes, s.v, createLastPlace(s).read()])
      .toEqual([1, "?lat=50.1113&lon=-120.7862&z=11.25", { lat: 50.1113, lon: -120.7862, zoom: 11.25 }]);
  });

  it("the app left inside that second: written at once, and once", () => {
    const s = store(), p = createLastPlace(s);
    p.keep({ lat: 50.1113, lon: -120.7862, zoom: 11.25 });
    appBecameInactive();
    expect([s.writes, s.v]).toEqual([1, "?lat=50.1113&lon=-120.7862&z=11.25"]);
    vi.advanceTimersByTime(LAST_PLACE_REST_MS);
    appBecameActive(); appBecameInactive(); appBecameActive();
    expect(s.writes).toBe(1);
  });

  it.each(["?lat=50", "?lat=500&lon=-120&z=9", "?lat=NaN&lon=-120&z=9"])("a damaged file (%s) opens as a first start, and is reported", (v) => {
    const said: string[] = [];
    const off = setFailureSink((e) => { said.push(String(e)); });
    try { expect([createLastPlace(store(v)).read(), said.length]).toEqual([null, 1]); } finally { off(); }
  });
});
