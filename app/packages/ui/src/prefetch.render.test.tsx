/**
 * (T186) THE WEB PREFETCH HOOK: nothing before the map's first region report (first paint); then the region's file at
 * once and core only when the browser says it is idle — never on Save-Data or a slow connection; a phone (null loader)
 * gets no callback at all, so its map is not asked.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import type { BackgroundPrefetch, PrefetchSnapshot, ReleaseLoader } from "@app/data/release";
import { BACKGROUND_DELAY_MS, batteryLow, connectionSignals, useBackgroundPrefetch, useReleasePrefetch, useWaterRegionsAhead,
         webNetSignals } from "./prefetch";

afterEach(cleanup);

type G = { requestIdleCallback?: unknown; cancelIdleCallback?: unknown; navigator?: unknown };
function withGlobals(idle: (() => void)[], connection: unknown, fn: () => void) {
  const g = globalThis as unknown as G;
  const had = { r: g.requestIdleCallback, c: g.cancelIdleCallback, n: Object.getOwnPropertyDescriptor(globalThis, "navigator") };
  g.requestIdleCallback = (cb: () => void) => idle.push(cb);
  g.cancelIdleCallback = () => {};
  Object.defineProperty(globalThis, "navigator", { value: { connection }, configurable: true });
  try { fn(); } finally {
    g.requestIdleCallback = had.r; g.cancelIdleCallback = had.c;
    if (had.n) Object.defineProperty(globalThis, "navigator", had.n); else delete g.navigator;
  }
}

function fakeLoader() {
  const asked: string[] = [];
  const loader = {
    prefetch: async (n: string) => { asked.push(`fetch ${n}`); },
    prefetched: (n: string) => asked.includes(`fetch ${n}`),
    db: async (n: string) => { asked.push(`open ${n}`); return {}; },
    opened: () => asked.filter((a) => a.startsWith("open ")).map((a) => a.slice(5)),
  } as unknown as ReleaseLoader;
  return { loader, asked };
}

function Probe({ loader, out, onIdle, settle }: { loader: ReleaseLoader | null; out: { cb?: ((r: unknown) => void) | undefined };
                onIdle?: () => void; settle?: (go: () => void) => () => void }) {
  out.cb = useReleasePrefetch(loader, onIdle, undefined, undefined, settle);
  return null;
}

describe("useReleasePrefetch", () => {
  it("(T1266) a tap before the first idle focuses the region and releases nothing: no idle tier, no colourings; the first idle report still does", () => {
    const idle: (() => void)[] = [];
    const focus: unknown[] = [];
    const { loader, asked } = fakeLoader();
    (loader as unknown as { focus: (r: unknown) => void }).focus = (r) => { focus.push(r); };
    withGlobals(idle, { effectiveType: "4g", saveData: false }, () => {
      const out: { cb?: (r: unknown, from?: "tap") => void } = {};
      const onIdle = vi.fn();
      function P() { out.cb = useReleasePrefetch(loader, onIdle) as never; return null; }
      render(<P />);
      out.cb!("2", "tap");
      expect([focus, asked, idle.length, onIdle.mock.calls.length]).toEqual([["2"], [], 0, 0]);
      out.cb!("2");                                           // the map's own first report: first paint, as before
      expect([asked, idle.length]).toEqual([["fetch regs-2"], 1]);
      idle[0]!();
      expect(onIdle).toHaveBeenCalledTimes(1);
    });
  });
  it("after first paint: the region's file now, core when idle; a new region's file as the view moves", async () => {
    const idle: (() => void)[] = [];
    const { loader, asked } = fakeLoader();
    withGlobals(idle, { effectiveType: "4g", saveData: false }, () => {
      const out: { cb?: (r: unknown) => void } = {};
      render(<Probe loader={loader} out={out} />);
      expect([asked, idle.length]).toEqual([[], 0]);         // nothing before the map's first report
      out.cb!("2");
      expect([asked, idle.length]).toEqual([["fetch regs-2"], 1]);
      idle[0]!();
      // (T737) core is fetched AHEAD first (a tap meanwhile reads its slice), opened once it is in
      expect(asked).toEqual(["fetch regs-2", "fetch core"]);
      out.cb!(null);                                          // over the sea: nothing new, nothing forgotten
      out.cb!("7A");
      out.cb!("2");
      expect(asked).toEqual(["fetch regs-2", "fetch core", "fetch regs-7a"]);
    });
    // (T737) and opened only once its fetch has settled
    await new Promise((r) => setTimeout(r, 0));
    expect(asked).toEqual(["fetch regs-2", "fetch core", "fetch regs-7a", "open core"]);
  });

  for (const [what, connection] of [["Save-Data", { saveData: true, effectiveType: "4g" }],
                                    ["a 3g connection", { effectiveType: "3g" }],
                                    ["a slow-2g connection", { effectiveType: "slow-2g" }]] as const)
    it(`${what}: the region's file only, idle or not`, () => {
      const idle: (() => void)[] = [];
      withGlobals(idle, connection, () => {
        const { loader, asked } = fakeLoader(), out: { cb?: (r: unknown) => void } = {};
        render(<Probe loader={loader} out={out} />);
        out.cb!("3");
        idle[0]!();
        expect(asked).toEqual(["fetch regs-3"]);
      });
    });

  it("T182: onIdle once, after the idle prefetch started (Save-Data too) — the colourings wait for it, not for paint", () => {
    for (const connection of [{ effectiveType: "4g" }, { saveData: true }]) {
      const idle: (() => void)[] = [];
      withGlobals(idle, connection, () => {
        const { loader, asked } = fakeLoader(), out: { cb?: (r: unknown) => void } = {};
        render(<Probe loader={loader} out={out} onIdle={() => asked.push("idle")} />);
        out.cb!("2");
        expect(asked).toEqual(["fetch regs-2"]);              // first paint: not yet
        idle[0]!();
        out.cb!("3");
        expect(asked.filter((a) => a === "idle")).toEqual(["idle"]);
        expect(asked.indexOf("idle")).toBeGreaterThan(asked.indexOf("fetch regs-2"));
        if (!("saveData" in connection)) expect(asked.indexOf("idle")).toBeGreaterThan(asked.indexOf("open core"));
      });
    }
  });

  it("(T910) with `settle` (the web: load + a quiet spell), core waits for it; the region's file and the colourings do not", () => {
    const idle: (() => void)[] = [], settled: (() => void)[] = [];
    let cancelled = 0;
    withGlobals(idle, { effectiveType: "4g" }, () => {
      const { loader, asked } = fakeLoader(), out: { cb?: (r: unknown) => void } = {};
      const { unmount } = render(<Probe loader={loader} out={out} onIdle={() => asked.push("idle")}
                                        settle={(go) => { settled.push(go); return () => { cancelled++; }; }} />);
      out.cb!("2");
      expect([asked, idle.length, settled.length]).toEqual([["fetch regs-2"], 1, 1]);   // the tap's region file at once
      idle[0]!();                                                                         // the first idle moment:
      expect(asked).toEqual(["fetch regs-2", "idle"]);                                    // the colourings, not core
      settled[0]!();                                                                      // loaded, then quiet
      expect([asked, idle.length]).toEqual([["fetch regs-2", "idle"], 2]);               // now an idle moment for core
      idle[1]!();
      expect(asked).toEqual(["fetch regs-2", "idle", "fetch core"]);
      unmount();
    });
    // a page left before it went quiet: the wait is cancelled
    withGlobals([], { effectiveType: "4g" }, () => {
      const { loader } = fakeLoader(), out: { cb?: (r: unknown) => void } = {};
      const { unmount } = render(<Probe loader={loader} out={out} settle={() => () => { cancelled++; }} />);
      out.cb!("2");
      unmount();
    });
    expect(cancelled).toBe(1);
  });

  it("a phone (no loader handed): no callback, so the map is never asked", () => {
    const out: { cb?: (r: unknown) => void } = {};
    render(<Probe loader={null} out={out} />);
    expect(out.cb).toBeUndefined();
  });

  it("connectionSignals: what the browser says, and nothing said is neither Save-Data nor slow", () => {
    expect([connectionSignals(undefined), connectionSignals({}), connectionSignals({ connection: { saveData: true, effectiveType: "2g" } })])
      .toEqual([{ saveData: false, effectiveType: null }, { saveData: false, effectiveType: null },
                { saveData: true, effectiveType: "2g" }]);
  });
});

describe("(T253) the background tier", () => {
  function fakeBg() {
    const calls: string[] = [];
    const bg = {
      start: () => calls.push("start"), view: (r: readonly string[]) => calls.push(`view ${r.join()}`),
      signals: () => {}, cancel: () => calls.push("cancel"), subscribe: () => () => {},
      snapshot: () => ({}) as PrefetchSnapshot,
    } as unknown as BackgroundPrefetch;
    return { bg, calls };
  }
  function BgProbe({ loader, bg, out }: { loader: ReleaseLoader; bg: BackgroundPrefetch; out: { cb?: (r: unknown) => void } }) {
    out.cb = useReleasePrefetch(loader, undefined, bg);
    return null;
  }

  it("told each region the map settles in; started BACKGROUND_DELAY_MS after the idle tier, never before", () => {
    vi.useFakeTimers();
    try {
      const idle: (() => void)[] = [];
      withGlobals(idle, { effectiveType: "4g" }, () => {
        const { loader } = fakeLoader(), { bg, calls } = fakeBg(), out: { cb?: (r: unknown) => void } = {};
        render(<BgProbe loader={loader} bg={bg} out={out} />);
        out.cb!("2");
        expect(calls).toEqual(["view 2"]);
        vi.advanceTimersByTime(BACKGROUND_DELAY_MS * 3);
        expect(calls).toEqual(["view 2"]);                     // not idle yet: not started
        idle[0]!();
        vi.advanceTimersByTime(BACKGROUND_DELAY_MS - 1);
        expect(calls).toEqual(["view 2"]);
        vi.advanceTimersByTime(1);
        out.cb!("7A");
        expect(calls).toEqual(["view 2", "start", "view 7a"]);
      });
    } finally { vi.useRealTimers(); }
  });

  function StatusProbe({ loader, out }: { loader: ReleaseLoader | null; out: { s?: ReturnType<typeof useBackgroundPrefetch> } }) {
    out.s = useBackgroundPrefetch(loader);
    return null;
  }

  it("useBackgroundPrefetch: a scheduler for a loader; none on a phone (no loader) or with the walk's switch off", () => {
    const { loader } = fakeLoader();
    (loader as unknown as { manifest: unknown }).manifest = { files: {} };
    const out: { s?: ReturnType<typeof useBackgroundPrefetch> } = {};
    const r = render(<StatusProbe loader={loader} out={out} />);
    expect(out.s!.scheduler).not.toBeNull();
    expect(out.s!.status.state).toBe("waiting");
    r.unmount();
    expect(out.s!.scheduler!.snapshot().state).toBe("cancelled");   // the screen went: cancelled
    render(<StatusProbe loader={null} out={out} />);
    expect(out.s!.scheduler).toBeNull();
    const g = globalThis as { __releasePrefetchBackground?: boolean };
    g.__releasePrefetchBackground = false;
    try {
      render(<StatusProbe loader={loader} out={out} />);
      expect(out.s!.scheduler).toBeNull();
    } finally { delete g.__releasePrefetchBackground; }
  });

  it("(T737) useBackgroundPrefetch yields to the reader: told on every activity change, stopped with the screen", () => {
    const { loader } = fakeLoader();
    (loader as unknown as { manifest: unknown }).manifest = { files: {} };
    let snap = { downloads: [] as { priority: number }[] };
    const subs = new Set<() => void>();
    const activity = { snapshot: () => snap as never, subscribe: (on: () => void) => { subs.add(on); return () => { subs.delete(on); }; } };
    function ActProbe({ out }: { out: { s?: ReturnType<typeof useBackgroundPrefetch> } }) {
      out.s = useBackgroundPrefetch(loader, { activity });
      return null;
    }
    const out: { s?: ReturnType<typeof useBackgroundPrefetch> } = {};
    const r = render(<ActProbe out={out} />);
    const told: boolean[] = [];
    const real = out.s!.scheduler!.reader.bind(out.s!.scheduler);
    out.s!.scheduler!.reader = (b: boolean) => { told.push(b); real(b); };
    const emit = (d: { priority: number }[]) => { snap = { downloads: d }; for (const f of [...subs]) f(); };
    emit([{ priority: 2 }]);
    emit([{ priority: 2 }, { priority: 0 }]);
    emit([]);
    expect(told).toEqual([false, true, false]);
    r.unmount();
    expect(subs.size).toBe(0);
  });

  it("(T737, 2026-11-15) and one file ahead at a time: another tier's file ahead on the network holds it (`others`)", () => {
    const { loader } = fakeLoader();
    (loader as unknown as { manifest: unknown }).manifest = { files: {} };
    let snap = { downloads: [] as { key: string; priority: number }[] };
    const subs = new Set<() => void>();
    const activity = { snapshot: () => snap as never, subscribe: (on: () => void) => { subs.add(on); return () => { subs.delete(on); }; } };
    function ActProbe({ out }: { out: { s?: ReturnType<typeof useBackgroundPrefetch> } }) {
      out.s = useBackgroundPrefetch(loader, { activity });
      return null;
    }
    const out: { s?: ReturnType<typeof useBackgroundPrefetch> } = {};
    render(<ActProbe out={out} />);
    const told: boolean[] = [];
    const real = out.s!.scheduler!.others.bind(out.s!.scheduler);
    out.s!.scheduler!.others = (b: boolean) => { told.push(b); real(b); };
    const emit = (d: { key: string; priority: number }[]) => { snap = { downloads: d }; for (const f of [...subs]) f(); };
    emit([{ key: "core", priority: 2 }]);              // the idle core
    emit([{ key: "water-2", priority: 0 }]);           // the reader's: `reader`, not `others`
    emit([]);
    expect(told).toEqual([true, false, false]);
  });

  it("webNetSignals: online, Save-Data, speed, cellular = metered (the web has no mobile-data setting), hidden", () => {
    expect(webNetSignals({} as never)).toEqual({ online: true, saveData: false, effectiveType: null, metered: false,
                                                  allowMetered: false, hidden: false });
    expect(webNetSignals({ navigator: { onLine: false, connection: { saveData: true, effectiveType: "3g", type: "cellular" } },
                           document: { visibilityState: "hidden" } } as never))
      .toEqual({ online: false, saveData: true, effectiveType: "3g", metered: true, allowMetered: false, hidden: true });
  });

  it("batteryLow: at or under 20 % and not charging", () => {
    expect([batteryLow({ charging: false, level: 0.2 }), batteryLow({ charging: true, level: 0.05 }),
            batteryLow({ charging: false, level: 0.5 })]).toEqual([true, false, false]);
  });
});

describe("(T737, 2026-11-15) the open water's other regions first", () => {
  it("a water open: its regions handed to the background tier; another water: its own; closed: none", async () => {
    const wanted: string[][] = [];
    const sch = { want: (r: readonly string[]) => wanted.push([...r]) } as unknown as Pick<BackgroundPrefetch, "want">;
    const loader = {} as never;
    const regionsOf = async (_l: unknown, item: string) => (item === "gnis:39325" ? ["2", "3", "5", "7a"] : ["2"]) as never;
    function W({ item }: { item: string | null }) { useWaterRegionsAhead(sch, loader, item as never, regionsOf as never); return null; }
    const r = render(<W item="gnis:39325" />);
    await new Promise((x) => setTimeout(x, 0));
    expect(wanted).toEqual([["2", "3", "5", "7a"]]);
    r.rerender(<W item="gnis:3062" />);
    await new Promise((x) => setTimeout(x, 0));
    r.rerender(<W item={null} />);
    expect(wanted).toEqual([["2", "3", "5", "7a"], ["2"], []]);
    render(<W item="gnis:1" />);     // no scheduler is a phone: nothing asked (below)
    function N() { useWaterRegionsAhead(null, loader, "gnis:1" as never, regionsOf as never); return null; }
    render(<N />);
    await new Promise((x) => setTimeout(x, 0));
    expect(wanted.length).toBe(4);
  });

  it("(T767) a failed read of the water's regions is reported, never dropped; nothing is wanted for it", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const wanted: string[][] = [];
      const sch = { want: (r: readonly string[]) => wanted.push([...r]) } as unknown as Pick<BackgroundPrefetch, "want">;
      const broken = new Error("regs-2 will not parse");
      const regionsOf = async () => { throw broken; };
      function W() { useWaterRegionsAhead(sch, {} as never, "gnis:39325" as never, regionsOf as never); return null; }
      render(<W />);
      await new Promise((x) => setTimeout(x, 0));
      expect([got, wanted]).toEqual([[broken], []]);
    } finally { undo(); }
  });
});
