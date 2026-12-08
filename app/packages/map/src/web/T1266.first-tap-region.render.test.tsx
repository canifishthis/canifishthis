/**
 * (T1266) A TAP BEFORE THE MAP'S FIRST `idle` NAMES THE REGION. `idle` came ~13 s in on slow 4G; a tap before it opened its
 * water with no region known, so the loader read the whole 1.5 MB `core` (11 s) instead of the region's slice (4.6 s).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useRegion } from "./useVisible";
import type { WebMapRefs } from "./refs";

function fakeMap(regionAt: (x: number, y: number) => string | null) {
  const on = new Map<string, Set<(e: unknown) => void>>();
  return {
    on: (n: string, f: (e: unknown) => void) => { (on.get(n) ?? on.set(n, new Set()).get(n)!).add(f); },
    off: (n: string, f: (e: unknown) => void) => { on.get(n)?.delete(f); },
    emit: (n: string, e?: unknown) => { for (const f of [...(on.get(n) ?? [])]) f(e); },
    getLayer: () => ({}),
    queryRenderedFeatures: (pt: unknown) => {
      const p = pt as number[] | { x: number; y: number };
      const [x, y] = Array.isArray(p) ? p : [p.x, p.y];
      const id = regionAt(x!, y!);
      return id === null ? [] : [{ properties: { region_id: id } }];
    },
    project: () => ({ x: 0, y: 0 }), getCenter: () => ({}),
    isStyleLoaded: () => false, loaded: () => false,
  };
}
afterEach(cleanup);

describe("T1266 useRegion", () => {
  it("a click before the first idle reports the tapped point's region, once; idle reports the centre's", () => {
    const m = fakeMap((x) => (x > 100 ? "2" : "3"));
    const told: unknown[] = [];
    renderHook(() => useRegion({ map: { current: m } } as unknown as WebMapRefs, (id) => { told.push(id); }));
    m.emit("click", { point: { x: 200, y: 5 } });
    m.emit("click", { point: { x: 5, y: 5 } });      // a second tap: the region stands
    expect(told).toEqual(["2"]);
    m.emit("idle");                                   // the centre (0, 0) is region 3: the map's own report goes on as before
    m.emit("click", { point: { x: 200, y: 5 } });
    expect(told).toEqual(["2", "3"]);
  });
});
