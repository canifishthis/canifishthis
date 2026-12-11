/**
 * (T253) THE BACKGROUND PREFETCH: the order (view → neighbours → province; shared files with the first region), the
 * gate (offline, hidden, Save-Data, metered without the T231 setting, low battery, slow by the browser's word or by
 * measurement), pause / resume, cancellation, a failed file left for the tap, the events the Updates log reads, and
 * that a prefetched file is the cache the tap reads — the real web source, no second download.
 */
import { describe, expect, it, vi } from "vitest";
import type { UpdateEvent } from "@app/core";
import { sha256Hex } from "../sha256";
import { parseManifest, type Manifest } from "../manifest";
import { REGIONS, WEB_BUDGET } from "../pack.generated";
import type { Db } from "../sql/db";
import { releaseLoader, type DbName, type FileName, type ReleaseLoader } from "./loader";
import { backgroundOrder, createBackgroundPrefetch, FAST_BYTES_PER_S, NET_DEFAULT, othersAhead, prefetchHold, readerDownloading, REGION_NEAR, regionOrder,
         unnamedTapFiles, type NetSignals } from "./background";
import { releaseCache } from "./drivers/cache.web";
import { releaseSource } from "./drivers/source.web";
import { createAheadLane } from "./lane";

const enc = (s: string) => new TextEncoder().encode(s);
const H = "d768d6e135e62b99";
const SHARED = ["core", "water", "access", "regs-sid", "down", "lines", "salmon"];   // (T737) lines: never fetched ahead
const ALL = [...SHARED, ...REGIONS.flatMap((r) => [`regs-${r}`, `salmon-${r}`])];

function manifest(names: readonly string[] = ALL, gz = 1000): Manifest {
  return parseManifest({
    format: "app-manifest/2", data_release: "r-1",
    tiles: { compatible: [`${H}.*`], current: null, assets: null, mask: null }, basemap: null,
    files: Object.fromEntries(names.map((k) => [k, {
      url: `r-1/${k}-x.sqlite.gz`, bytes: enc(k).length, gz, sha256: sha256Hex(enc(k)),
      format: k.startsWith("regs-") ? "regs-region/1" : `${k}/1`, section_handles: H }])),
    regulations: { valid_until: null, versions: null },
  });
}

/** A loader whose prefetches resolve (or fail) only when the test says. */
function fakeLoader(m = manifest()) {
  const pending: { name: string; ok: () => void; no: (e: Error) => void }[] = [];
  const held = new Set<string>();
  const loader = {
    manifest: m,
    prefetch: (n: string) => new Promise<void>((ok, no) => {
      held.add(n);
      pending.push({ name: n, ok, no: (e) => { held.delete(n); no(e); } });
    }),
    prefetched: (n: string) => held.has(n),
  } as unknown as ReleaseLoader;
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** finish the oldest in-flight file */
  const finish = async (fail = false) => {
    const p = pending.shift()!;
    if (fail) p.no(new Error("HTTP 503")); else p.ok();
    await tick(); await tick();
    return p.name;
  };
  return { loader, pending, held, finish, tick };
}

describe("what and in which order", () => {
  it("an unnamed tap's files are the contract's list, per region, the manifest's only", () => {
    expect(WEB_BUDGET.first_tap_unnamed!.files).toEqual(
      ["core", "water-{region}", "water-shared", "access", "regs-{region}", "regs-sid", "down", "salmon", "salmon-{region}"]);
    // (T256) the answer slice is read as its WHOLE file: this walks the province; (T370) so is `water-shared`, once
    // (T737) in fetch order: a named tap's files, then the unnamed page's two whole files, the whole water last; never
    // `lines` (in the manifest here: the page does not wait for it)
    expect(unnamedTapFiles(manifest(), "7a")).toEqual(
      ["core", "access", "regs-7a", "salmon", "salmon-7a", "regs-sid", "down", "water"]);
    // a release cut without salmon: those are skipped, not asked for
    expect(unnamedTapFiles(manifest(ALL.filter((f) => !f.startsWith("salmon"))), "2")).toEqual(
      ["core", "access", "regs-2", "regs-sid", "down", "water"]);
  });

  it("the region in view, its neighbours, then every other region (T238, owner 2026-10-29: regs of ALL regions)", () => {
    expect(regionOrder(["2"])).toEqual(["2", "1", "3", "5", "8", "4", "6", "7a", "7b"]);
    expect(regionOrder(["7b"])).toEqual(["7b", "6", "7a", "1", "2", "3", "4", "5", "8"]);
    expect(regionOrder([])).toEqual([]);
  });

  it("the neighbours are symmetric and every region has some", () => {
    for (const r of REGIONS) {
      expect(REGION_NEAR[r].length).toBeGreaterThan(0);
      for (const n of REGION_NEAR[r]) expect(REGION_NEAR[n]).toContain(r);
    }
  });
});

describe("prefetchHold: the gate", () => {
  const go: NetSignals = { ...NET_DEFAULT, effectiveType: "4g" };
  const cases: [string, Partial<NetSignals>, string | null][] = [
    ["4g, visible, unmetered: go", {}, null],
    ["offline", { online: false }, "offline"],
    ["the tab hidden / the app in the background", { hidden: true }, "background"],
    ["Save-Data", { saveData: true }, "save-data"],
    ["3g", { effectiveType: "3g" }, "slow"],
    ["2g", { effectiveType: "2g" }, "slow"],
    ["metered (cellular), mobile data not allowed", { metered: true }, "metered"],
    ["metered, the reader allowed large downloads on mobile data (T231)", { metered: true, allowMetered: true }, null],
    ["low battery, not charging", { lowBattery: true }, "battery"],
    ["(T254) low-bandwidth mode: nothing ahead of need", { lowData: true }, "low-data"],
    ["(T254) low-bandwidth mode on a 4g browser word: still held", { lowData: true, effectiveType: "4g" }, "low-data"],
    ["the browser says nothing: go until measured", { effectiveType: null }, null],
    ["says nothing, measured fast", { effectiveType: null, measuredBps: FAST_BYTES_PER_S * 4 }, null],
    ["says nothing, measured slow", { effectiveType: null, measuredBps: FAST_BYTES_PER_S / 2 }, "slow"],
    ["the browser's word wins over a measurement", { effectiveType: "4g", measuredBps: 10 }, null],
  ];
  for (const [what, s, want] of cases) it(what, () => expect(prefetchHold({ ...go, ...s })).toBe(want));
});

describe("createBackgroundPrefetch: scheduling", () => {
  it("nothing before start; then one file at a time, the view's region first with the shared files", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["5"]);
    expect(f.pending.length).toBe(0);
    expect(bg.snapshot().state).toBe("waiting");
    bg.start();
    expect(f.pending.map((p) => p.name)).toEqual(["core"]);
    const got: string[] = [];
    for (let i = 0; i < 8; i++) got.push(await f.finish());
    expect(got).toEqual(unnamedTapFiles(f.loader.manifest, "5"));
    expect(bg.snapshot().ready).toEqual(["5"]);
    // the next region is a neighbour of 5, and only its own two files are left
    const next = [await f.finish(), await f.finish()];
    expect(next).toEqual(["regs-1", "salmon-1"]);
    expect(bg.snapshot().ready).toEqual(["5", "1"]);
  });

  it("files already held (the idle tier's core + regs) are skipped; a region ready at start is said at once", async () => {
    const f = fakeLoader();
    for (const n of unnamedTapFiles(f.loader.manifest, "2")) f.held.add(n);
    const events: UpdateEvent[] = [];
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" }, onEvent: (e) => events.push(e) });
    bg.view(["2"]);
    bg.start();
    expect(events.map((e) => [e.source, e.kind, e.note])).toEqual([["prefetch", "prefetched", "Region 2 ready"]]);
    expect(f.pending.map((p) => p.name)).toEqual(["regs-1"]);
  });

  it("the view moves: what is fetched next follows it", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    expect(await f.finish()).toBe("core");
    bg.view(["7b"]);                                // core done, access in flight: then 7b's own regs before 2's
    expect(await f.finish()).toBe("access");
    expect(f.pending.map((p) => p.name)).toEqual(["regs-7b"]);
    for (let i = 0; i < 2; i++) await f.finish();   // regs-7b, salmon
    expect(f.pending.map((p) => p.name)).toEqual(["salmon-7b"]);
    for (let i = 0; i < 4; i++) await f.finish();   // salmon-7b, regs-sid, down, water
    expect(bg.snapshot().ready).toEqual(["7b"]);
  });

  it("concurrency: at most N in flight", () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, concurrency: 2, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    expect(f.pending.length).toBe(2);
  });

  it("(T238) every region's regs over time: the view and its neighbours first, then the rest of the province", async () => {
    const f = fakeLoader(manifest(["core", "water", "access", "regs-sid", "down", ...REGIONS.map((r) => `regs-${r}`)]));
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["7b"]); bg.start();
    const order: string[] = [];
    while (f.pending.length) order.push(await f.finish());
    const s = bg.snapshot();
    expect([s.state, s.ready, s.total, s.files, s.bytes]).toEqual(
      ["done", ["7b", "6", "7a", "1", "2", "3", "4", "5", "8"], 9, 14, 14_000]);
    expect(order.filter((n) => n.startsWith("regs-") && n !== "regs-sid")).toEqual(["regs-7b", "regs-6", "regs-7a", "regs-1", "regs-2", "regs-3", "regs-4", "regs-5", "regs-8"]);
  });

  it("no region in view: nothing", () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.start();
    expect([f.pending.length, bg.snapshot().state]).toEqual([0, "done"]);
  });
});

describe("createBackgroundPrefetch: holds, cancellation, failures", () => {
  it("a hold pauses (the file in flight finishes, nothing new starts); its end resumes", async () => {
    const f = fakeLoader();
    const events: UpdateEvent[] = [];
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" }, onEvent: (e) => events.push(e) });
    bg.view(["2"]); bg.start();
    bg.signals({ hidden: true });
    expect(await f.finish()).toBe("core");          // in flight: lands in the cache
    expect(f.pending.length).toBe(0);
    expect([bg.snapshot().state, bg.snapshot().hold]).toEqual(["paused", "background"]);
    bg.signals({ hidden: false, effectiveType: "3g" });
    expect([f.pending.length, bg.snapshot().hold]).toEqual([0, "slow"]);
    bg.signals({ effectiveType: "4g" });
    expect(f.pending.map((p) => p.name)).toEqual(["access"]);
    expect(events.filter((e) => e.kind !== "prefetched").map((e) => [e.kind, e.note]))
      .toEqual([["paused", "background"], ["paused", "slow"], ["resumed", "after slow"]]);
  });

  it("not started while Save-Data / metered (no mobile-data setting) / offline", () => {
    for (const s of [{ saveData: true }, { metered: true }, { online: false }, { lowBattery: true }] as const) {
      const f = fakeLoader();
      const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g", ...s } });
      bg.view(["2"]); bg.start();
      expect([f.pending.length, bg.snapshot().state]).toEqual([0, "paused"]);
    }
  });

  it("metered with the T231 setting on: goes", () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g", metered: true, allowMetered: true } });
    bg.view(["2"]); bg.start();
    expect(f.pending.length).toBe(1);
  });

  it("cancel: nothing new after it, the file in flight still lands", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    bg.cancel();
    await f.finish();
    expect([f.pending.length, bg.snapshot().state]).toEqual([0, "cancelled"]);
    bg.start(); bg.signals({}); bg.view(["3"]);
    expect(f.pending.length).toBe(0);
  });

  it("a failed file is left for the tap; the next file goes on; a resume tries it again", async () => {
    const f = fakeLoader();
    const events: UpdateEvent[] = [];
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" }, onEvent: (e) => events.push(e) });
    bg.view(["2"]); bg.start();
    expect(await f.finish(true)).toBe("core");
    expect(f.pending.map((p) => p.name)).toEqual(["access"]);
    expect(events.find((e) => e.kind === "failed")).toMatchObject({ source: "prefetch", note: "core", error: "HTTP 503" });
    bg.signals({ online: false });
    await f.finish();                               // access lands
    bg.signals({ online: true });
    expect(f.pending.map((p) => p.name)).toEqual(["core"]);
  });

  it("a connection the browser says nothing of: measured on its own files, slow pauses it", async () => {
    let t = 0;
    const f = fakeLoader(manifest(ALL, 100_000));
    const bg = createBackgroundPrefetch({ loader: f.loader, now: () => t, signals: { effectiveType: null } });
    bg.view(["2"]); bg.start();
    t += 200;                                       // 100 kB in 200 ms = 500 kB/s: fast
    await f.finish();
    expect(f.pending.length).toBe(1);
    t += 2000;                                      // 100 kB in 2 s = 50 kB/s: slow
    await f.finish();
    expect([f.pending.length, bg.snapshot().hold]).toEqual([0, "slow"]);
  });
});

describe("the tap reads what the background fetched: the real web source and cache, one download per file", () => {
  it("prefetch every unnamed-tap file for region 2, then the tap's opens fetch nothing", async () => {
    const names = unnamedTapFiles(manifest(), "2");
    const m = manifest(names);
    const fetched: string[] = [];
    const name = (url: string) => url.replace(/^.*\/r-1\//, "").replace(/-x\.sqlite\.gz$/, "");
    const source = releaseSource(m, { base: "https://r2.test/release/", cache: await releaseCache(`t253-${Math.random()}`),
      held: null, fetch: (async (url: string) => { fetched.push(name(url)); return new Response(enc(name(url))); }) as typeof fetch });
    const L = releaseLoader(m, source, async (n: DbName, bytes) => {
      await bytes();
      return { all: async () => [{ k: "format", v: n.startsWith("regs-") ? "regs-region/1" : `${n}/1` },
                                 { k: "section_handles", v: H }], get: async () => undefined } as unknown as Db;
    });
    const bg = createBackgroundPrefetch({ loader: L, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    for (let i = 0; i < 40 && bg.snapshot().state !== "done"; i++) await new Promise((r) => setTimeout(r, 0));
    expect(bg.snapshot().ready).toEqual(["2"]);
    expect([...fetched].sort()).toEqual([...names].sort());
    // the tap: every SQLite file it opens, and the binary salmon files read as bytes — no request more
    for (const n of names) {
      if (n.startsWith("salmon") || n === "access") await source.bytes(n as FileName);
      else await L.db(n as DbName);
    }
    expect(fetched.length).toBe(names.length);
  });
});

describe("(T737, owner 2026-11-14) the unnamed tap's files early, behind the reader, joined by a tap", () => {
  it("the two whole files an unnamed page waits for come right after a named tap's, before the whole water", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    const got: string[] = [];
    while (got.length < 8) got.push(await f.finish());
    expect(got).toEqual(["core", "access", "regs-2", "salmon", "salmon-2", "regs-sid", "down", "water"]);
    await f.finish();                               // then the next region's own files: never lines
    expect(f.pending.map((p) => p.name)).not.toContain("lines");
  });

  it("(2026-11-15) the whole order: the open water's regions, the view with its slice + geo, neighbours, lines, the rest", () => {
    const m = manifest([...ALL, "geo", "water-2", "water-3"]);
    const o = backgroundOrder(m, ["2"], ["3", "5", "7a", "2"]);
    // a Fraser part in Region 2: the other parts' regions first (the page reads only its own part's)
    expect(o.slice(0, 4)).toEqual(["regs-3", "regs-5", "regs-7a", "regs-2"]);
    // the view's named tap reads its water slice and geo: first of the view's files, before the whole core
    expect(o.slice(4, 8)).toEqual(["water-2", "geo", "core", "access"]);
    expect(o.indexOf("water-3")).toBe(-1);                      // a neighbour's slice: never (its tap reads geo too)
    // lines: after the view and every neighbour (1, 3, 5, 8), before the far regions (4, 6, 7a, 7b)
    const at = o.indexOf("lines");
    expect(o.indexOf("salmon-8")).toBeLessThan(at);
    expect(o.indexOf("regs-4")).toBeGreaterThan(at);
    expect(o.indexOf("regs-sid")).toBeLessThan(o.indexOf("regs-1"));   // the unnamed files still before the neighbours
    expect(new Set(o).size).toBe(o.length);
    expect(backgroundOrder(m, [])).toEqual([]);                 // no view, no water: nothing
  });

  it("(2026-11-15) want: the open water's regions go next, behind the file in flight", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["2"]); bg.start();
    bg.want(["3", "5"]);
    expect(await f.finish()).toBe("core");                       // the one in flight lands
    expect(f.pending.map((p) => p.name)).toEqual(["regs-3"]);
    expect(await f.finish()).toBe("regs-3");
    expect(f.pending.map((p) => p.name)).toEqual(["regs-5"]);
    bg.want([]);                                                 // the water closed: the view's order again
    await f.finish();
    expect(f.pending.map((p) => p.name)).toEqual(["access"]);
  });

  it("while the reader downloads nothing new starts (the file in flight goes on); after it, the next one does", async () => {
    const f = fakeLoader();
    const events: UpdateEvent[] = [];
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" }, onEvent: (e) => events.push(e),
                                         readerGraceMs: 40 });
    bg.view(["2"]); bg.start();
    bg.reader(true);                                // a tap's download is under way
    expect(await f.finish()).toBe("core");          // the one in flight lands
    expect(f.pending.length).toBe(0);
    bg.view(["3"]);                                 // a new view starts nothing either
    expect(f.pending.length).toBe(0);
    // (2026-11-15) the line free for a moment between the tap's steps: nothing starts within the grace
    bg.reader(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(f.pending.length).toBe(0);
    bg.reader(true);                                // the page's next step: the grace starts again after it
    bg.reader(false);
    await new Promise((r) => setTimeout(r, 25));
    expect(f.pending.length).toBe(0);
    await new Promise((r) => setTimeout(r, 40));
    expect(f.pending.map((p) => p.name)).toEqual(["access"]);
    // a yield is not a hold: never said as paused
    expect(events.filter((e) => e.kind === "paused" || e.kind === "resumed")).toEqual([]);
  });

  it("readerDownloading: a tap's answer or a page's extra (raised or not), never a file only fetched ahead", () => {
    expect(readerDownloading({ downloads: [] })).toBe(false);
    expect(readerDownloading({ downloads: [{ priority: 2 }, { priority: 2 }] })).toBe(false);
    expect(readerDownloading({ downloads: [{ priority: 2 }, { priority: 0 }] })).toBe(true);
    expect(readerDownloading({ downloads: [{ priority: 1 }] })).toBe(true);
  });

  it("a tap while regs-sid comes ahead joins that download, and asks down and lines at once beside it (the web source)", async () => {
    const m = manifest(["core", "access", "regs-sid", "down", "lines", "regs-2"]);
    const asked: string[] = [];
    const held = new Map<string, () => void>();
    const name = (url: string) => url.replace(/^.*\/r-1\//, "").replace(/-x\.sqlite\.gz$/, "");
    const source = releaseSource(m, { base: "https://r2.test/release/", cache: await releaseCache(`t737-${Math.random()}`),
      held: null, fetch: ((url: string) => { const n = name(url); asked.push(n);
        return new Promise<Response>((ok) => held.set(n, () => ok(new Response(enc(n))))); }) as typeof fetch });
    const L = releaseLoader(m, source, async (n: DbName, bytes) => {
      await bytes();
      return { all: async () => [{ k: "format", v: n.startsWith("regs-") ? "regs-region/1" : `${n}/1` },
                                 { k: "section_handles", v: H }], get: async () => undefined } as unknown as Db;
    });
    // (2026-11-18, app CI on 77b044468) wait for each request to be ASKED, never a fixed number of ticks: under load the
    // cache lookup before a fetch takes more than one macrotask, and a one-tick wait read `asked` too early
    const asks = (n: string) => vi.waitFor(() => { if (!held.has(n)) throw new Error(`${n} not asked yet`); }, { timeout: 5_000, interval: 5 });
    for (const n of ["core", "access", "regs-2"]) { void L.prefetch(n as FileName); await asks(n); held.get(n)!(); }
    void L.prefetch("regs-sid"); await asks("regs-sid");       // the background's file in flight
    expect(asked).toEqual(["core", "access", "regs-2", "regs-sid"]);
    // the tap: its three opens together, as the unnamed page asks them
    const tap = Promise.all((["regs-sid", "down", "lines"] as const).map((n) => L.db(n)));
    await asks("down"); await asks("lines");
    expect(asked).toEqual(["core", "access", "regs-2", "regs-sid", "down", "lines"]);   // joined: no second regs-sid
    for (const n of ["regs-sid", "down", "lines"]) held.get(n)!();
    await tap;
    expect(asked.filter((n) => n === "regs-sid").length).toBe(1);
  });
});

describe("(T737, 2026-11-15) a reader's request never waits for a file fetched ahead (the web source's lane)", () => {
  /** The real web source + loader over a fetch the test answers; each request's url, priority and abort are logged. */
  async function rig(names: readonly string[]) {
    const m = manifest(names);
    const log: string[] = [];
    const open = new Map<string, () => void>();
    const name = (url: string) => url.replace(/^.*\/r-1\//, "").replace(/-x\.sqlite\.gz$/, "");
    const source = releaseSource(m, { base: "https://r2.test/release/", cache: await releaseCache(`lane-${Math.random()}`),
      held: null, lane: createAheadLane({ joinMs: 5, graceMs: 20 }),
      fetch: ((url: string, init?: RequestInit) => { const n = name(url); log.push(`${n}:${init?.priority}`);
        return new Promise<Response>((ok, no) => {
          init?.signal?.addEventListener("abort", () => { log.push(`${n}✗`); const e = new Error("aborted"); e.name = "AbortError"; no(e); });
          open.set(n, () => ok(new Response(enc(n))));
        }); }) as typeof fetch });
    const L = releaseLoader(m, source, async (n: DbName, bytes) => {
      await bytes();
      return { all: async () => [{ k: "format", v: n.startsWith("regs-") ? "regs-region/1" : `${n}/1` },
                                 { k: "section_handles", v: H }], get: async () => undefined } as unknown as Db;
    });
    const tick = () => new Promise((r) => setTimeout(r, 0));
    const finish = async (n: string) => { open.get(n)!(); open.delete(n); await tick(); await tick(); };
    // (2026-11-18) WAIT FOR THE REQUEST, NOT FOR A TICK: under a loaded machine (the release preflight) one or two
    // timer ticks were not always enough for a request to go out, and by the time it did the lane's 5 ms join had
    // passed and the yielded file's abort was already in the log. Wait until the entry is there, then check the order.
    const seen = (entry: string) => vi.waitFor(() => { if (!log.includes(entry)) throw new Error(`${entry} not in ${log.join(",")}`); },
      { timeout: 5_000, interval: 1 });
    return { L, log, open, tick, finish, seen };
  }

  it("a tap during a background download: its own request goes out at once (high), the background's is aborted and comes again after", async () => {
    const r = await rig(["core", "regs-sid", "down", "water-2", "geo"]);
    // (T1493 B2) the prefetch's own promise, awaited at the end: a flag set in its `.then` was read one await too early
    // under load (a before_pr gate, 2026-12-10: "expected false to be true" on the line below)
    const bg = r.L.prefetch("regs-sid");
    await r.seen("regs-sid:low");
    expect(r.log).toEqual(["regs-sid:low"]);                       // the background's file, low priority
    const tap = Promise.all([r.L.db("water-2"), r.L.db("geo")]);   // a named tap: neither is regs-sid
    await r.seen("water-2:high"); await r.seen("geo:high");
    // the first three in this order; regs-sid's abort may already follow them (the join is 5 ms), checked just below
    expect(r.log.slice(0, 3)).toEqual(["regs-sid:low", "water-2:high", "geo:high"]);   // at once, not behind it
    await r.seen("regs-sid✗");                          // and the line is theirs: regs-sid stopped
    await r.finish("water-2"); await r.finish("geo");
    await tap;
    expect(r.log.filter((x) => x.startsWith("regs-sid:")).length).toBe(1);   // nothing new within the grace
    await new Promise((ok) => setTimeout(ok, 30));
    expect(r.log.filter((x) => x.startsWith("regs-sid:"))).toEqual(["regs-sid:low", "regs-sid:low"]);   // again, after
    await r.finish("regs-sid");
    await expect(bg).resolves.toBeUndefined();                     // the prefetch never failed: no file lost for the tap
  });

  it("at most one file ahead on the network, whoever asked (idle tier, background tier, address bar)", async () => {
    const r = await rig(["core", "regs-2", "lines", "regs-sid"]);
    for (const n of ["regs-2", "core", "lines", "regs-sid"] as const) void r.L.prefetch(n);
    await r.seen("regs-2:low");
    expect(r.log).toEqual(["regs-2:low"]);
    await r.finish("regs-2"); await r.seen("core:low");
    expect(r.log).toEqual(["regs-2:low", "core:low"]);
    await r.finish("core"); await r.seen("lines:low");
    await r.finish("lines"); await r.seen("regs-sid:low");
    expect(r.log).toEqual(["regs-2:low", "core:low", "lines:low", "regs-sid:low"]);
  });

  it("a file still waiting in the lane that the tap needs goes out at once, as the tap's", async () => {
    const r = await rig(["core", "regs-sid", "down"]);
    void r.L.prefetch("core"); void r.L.prefetch("regs-sid");
    await r.seen("core:low");
    expect(r.log).toEqual(["core:low"]);
    const tap = r.L.db("regs-sid");                                // the unnamed tap needs regs-sid, waiting behind core
    await r.seen("regs-sid:high");
    // core yields to the tap and may already be aborted ("core✗", after the 5 ms join): only the first two are pinned
    expect(r.log.slice(0, 2)).toEqual(["core:low", "regs-sid:high"]);
    await r.finish("regs-sid");
    await tap;
    expect(r.log.filter((x) => x.startsWith("regs-sid")).length).toBe(1);   // one download, the tap's
  });
});

describe("(T737, 2026-11-15) the background tier: one file ahead at a time, and a yield is not a slow line", () => {
  it("another tier's file ahead on the network: nothing new starts until it is in (no grace)", async () => {
    const f = fakeLoader();
    const bg = createBackgroundPrefetch({ loader: f.loader, signals: { effectiveType: "4g" } });
    bg.view(["2"]);
    bg.others(true);                                   // the idle core, the address bar's lines
    bg.start();
    expect(f.pending.length).toBe(0);
    bg.others(false);
    expect(f.pending.map((p) => p.name)).toEqual(["core"]);
  });

  it("othersAhead: a started download ahead that is not the background's own", () => {
    expect(othersAhead({ downloads: [] }, [])).toBe(false);
    expect(othersAhead({ downloads: [{ key: "core", priority: 2 }] }, ["core"])).toBe(false);
    expect(othersAhead({ downloads: [{ key: "lines", priority: 2 }] }, ["core"])).toBe(true);
    expect(othersAhead({ downloads: [{ key: "lines", priority: 2, waiting: true }] }, [])).toBe(false);
    expect(othersAhead({ downloads: [{ key: "water-2", priority: 0 }] }, [])).toBe(false);   // the reader's: `reader`
  });

  it("a file the reader made wait is not measured: a parked download never reads as a slow connection", async () => {
    let t = 0;
    const f = fakeLoader(manifest(ALL, 100_000));
    const bg = createBackgroundPrefetch({ loader: f.loader, now: () => t, signals: { effectiveType: null }, readerGraceMs: 0 });
    bg.view(["2"]); bg.start();
    bg.reader(true);                                   // a tap: the web source parked this file for it
    t += 5000;                                         // 100 kB in 5 s would be 20 kB/s: "slow"
    bg.reader(false);
    await f.finish();
    expect([f.pending.length, bg.snapshot().hold]).toEqual([1, null]);
  });
});

describe("(T129 walk) a read every water file holds whole, before any region is open", () => {
  it("reads `water-shared`, never the whole water", async () => {
    const m = manifest(["core", "water", "water-shared", "water-2"]);
    const fetched: string[] = [];
    const name = (url: string) => url.replace(/^.*\/r-1\//, "").replace(/-x\.sqlite\.gz$/, "");
    const source = releaseSource(m, { base: "https://r2.test/release/", cache: await releaseCache(`meta-${Math.random()}`),
      held: null, fetch: (async (url: string) => { fetched.push(name(url)); return new Response(enc(name(url))); }) as typeof fetch });
    const L = releaseLoader(m, source, async (n: DbName, bytes) => {
      await bytes();
      return { all: async () => [{ k: "format", v: `${n}/1` }, { k: "section_handles", v: H }],
               get: async () => undefined } as unknown as Db;
    });
    await L.routed!("water").all("SELECT k, v FROM meta");
    expect(fetched).toEqual(["water-shared"]);
  });
});
