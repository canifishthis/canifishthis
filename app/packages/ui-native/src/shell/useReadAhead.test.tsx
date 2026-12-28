/** (T1795) What is fetched ahead, by the real hook: what each start waits for, and what frees the map's heavier files. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ low: false, quiet: true, idle: false, idleAsked: [] as boolean[], quietMs: 0, parts: 0, signals: [] as unknown[],
  release: [] as unknown[], background: [] as unknown[], opts: null as { onEvent?: (e: unknown) => void; activity: unknown } | null,
  regions: [] as unknown[], onIdle: null as null | (() => void), lowNow: null as null | (() => boolean), settle: null as unknown }));
const SCHEDULER = { signals: (s: unknown) => { h.signals.push(s); } }, ACTIVITY = { snapshot: () => null };
const REGION = () => {};
vi.mock("@app/ui", async (o) => ({ ...(await o<object>()),
  useNet: () => ({ net: { activity: ACTIVITY }, mode: { low: h.low, offline: false } }),
  useNetQuiet: (ms: number) => { h.quietMs = ms; return h.quiet; },
  useIdleOnce: (on: boolean) => { h.idleAsked.push(on); return on && h.idle; },
  useBackgroundPrefetch: (l: unknown, opts: typeof h.opts) => { h.background.push(l); h.opts = opts; return { scheduler: l ? SCHEDULER : null }; },
  useReleasePrefetch: (l: unknown, onIdle: () => void, _bg: unknown, low: () => boolean, settle: unknown) => {
    h.release.push([l, _bg]); h.onIdle = onIdle; h.lowNow = low; h.settle = settle; return l ? REGION : undefined; },
  useWaterRegionsAhead: (...a: unknown[]) => { h.regions.push(a); } }));
vi.mock("../part", () => ({ preloadParts: async () => { h.parts += 1; } }));
const { useReadAhead } = await import("./useReadAhead");
const { afterLoadQuiet } = await import("./settle");

const LOADER = { release: "r" } as never;
type Args = Parameters<typeof useReadAhead>[0];
const setup = (o: Partial<Args> = {}) => {
  const args: Args = { loader: LOADER, prefetch: true, log: null, web: true, openItem: null, ...o };
  return renderHook((a: Partial<Args>) => useReadAhead({ ...args, ...a }), { initialProps: {} });
};
const frees = (r: { current: ReturnType<typeof useReadAhead> }) => [r.current.mapSettled, r.current.gearSettled];
afterEach(() => { cleanup(); Object.assign(h, { low: false, quiet: true, idle: false, idleAsked: [], parts: 0, signals: [], release: [], background: [], regions: [] }); });

describe("(T182, T1746) when the map may ask for its heavier files", () => {
  it("on the web: after the idle start, all of them", () => {
    const { result } = setup();
    expect(frees(result)).toEqual([false, false]);
    act(() => h.onIdle!());
    expect([...frees(result), result.current.onOwnMapDrawn]).toEqual([true, true, undefined]);
  });
  it("a water's own map drawn frees the closures alone; a tap before it is painted does not count", () => {
    const { result } = setup();
    act(() => result.current.onOwnMapDrawn!("tap"));
    expect(frees(result)).toEqual([false, false]);
    act(() => result.current.onOwnMapDrawn!());
    expect(frees(result)).toEqual([true, false]);
  });
  it("a phone, or no release: at once; (T254) the bait & fly marks still wait for a quiet line of 15 seconds", () => {
    expect(frees(setup({ prefetch: false }).result)).toEqual([true, true]);
    h.quiet = false;
    expect([...frees(setup({ loader: null }).result), h.quietMs]).toEqual([true, false, 15_000]);
  });
});

describe("what is fetched", () => {
  it("the release's files on the web, after the page's load and a quiet spell; nothing on a phone, whose map is not asked for its region", () => {
    expect(setup().result.current.onRegion).toBe(REGION);
    expect([h.release[0], h.background[0], h.opts!.activity, h.settle]).toEqual([[LOADER, SCHEDULER], LOADER, ACTIVITY, afterLoadQuiet]);
    h.release = []; h.background = [];
    expect(setup({ prefetch: false }).result.current.onRegion).toBeUndefined();
    expect([h.release[0], h.background[0]]).toEqual([[null, null], null]);
  });
  it("each step goes to the Updates log when there is one", () => {
    const log = vi.fn();
    setup({ log });
    h.opts!.onEvent!("e");
    expect(log.mock.calls).toEqual([["e"]]);
    setup();
    expect(h.opts!.onEvent).toBeUndefined();
  });
  it("(T254) low-bandwidth mode is told on every change, and read at the moment it is asked", () => {
    const { rerender } = setup();
    h.low = true; rerender({});
    rerender({});
    expect([h.signals, h.lowNow!()]).toEqual([[{ lowData: false }, { lowData: true }], true]);
  });
  it("(T737) the open water's other regions, as it changes; on a phone with no scheduler", () => {
    const { rerender } = setup();
    rerender({ openItem: "gnis:1" as never });
    expect([h.regions[0], h.regions.at(-1)]).toEqual([[SCHEDULER, LOADER, null], [SCHEDULER, LOADER, "gnis:1"]]);
    setup({ prefetch: false });
    expect(h.regions.at(-1)).toEqual([null, LOADER, null]);
  });
  it("(T282) the later parts' code once, on the web, when the line is quiet and the browser idle", () => {
    h.quiet = false;
    const { rerender } = setup();
    h.idle = true; rerender({});
    expect([h.parts, h.idleAsked]).toEqual([0, [false, false]]);
    h.quiet = true; rerender({}); rerender({});
    expect(h.parts).toBe(1);
    setup({ web: false });
    expect(h.parts).toBe(1);
  });
});
