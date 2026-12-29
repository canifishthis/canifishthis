/**
 * (T231) THE UPDATE SERVICE over a mocked origin: unchanged (304, and a 200 of the same bytes), changed (handed whole to
 * its loader), failed (HTTP), offline (no request when the device says so; a thrown fetch), partial (one feed fails, the
 * rest land), a refused feed (the loader keeps what it had — the atomic swap — and the next check looks again), a sha
 * mismatch in a release download (nothing staged, retried), metered (a big release waits for Wi-Fi), apply, the
 * schedule (interval, backoff, foreground, back online) and what is kept across launches.
 */
import { describe, expect, it } from "vitest";
import { resolveAppVersion, setFailureSink, type UpdateEvent } from "@app/core";
import { createUpdateLog, versionedFetch } from "./log";
import { sha256Hex } from "../sha256";
import { VerifyError } from "../fetchVerified";
import type { Held, Manifest } from "../manifest";
import { MANIFEST_FORMAT } from "../pack.generated";
import { checkObject } from "./check";
import type { StageOutcome } from "../manifest";
import { createUpdateService, phoneNetwork, releaseMoved, UPDATE_POLICY, type FeedSpec, type UpdateStore } from "./service";
import { installBytes } from "../release/install";
import { createNet, shareFetch, timedFetch } from "../net";

const enc = (s: string) => new TextEncoder().encode(s);

/** An origin: path → body; ETag = sha12 of the body; 304 on a matching If-None-Match. Logs every request. */
function origin(init: Record<string, string>) {
  const files = new Map(Object.entries(init));
  const log: { url: string; inm: string | null; status: number }[] = [];
  let down: "offline" | number | null = null;
  const fetchImpl = (async (u: RequestInfo | URL, i?: RequestInit) => {
    const url = String(u);
    const inm = new Headers(i?.headers).get("If-None-Match");
    if (down === "offline") { log.push({ url, inm, status: 0 }); throw new TypeError("Network request failed"); }
    if (typeof down === "number") { log.push({ url, inm, status: down }); return new Response("no", { status: down }); }
    const body = files.get(url);
    if (body === undefined) { log.push({ url, inm, status: 404 }); return new Response("", { status: 404 }); }
    const etag = `"${sha256Hex(enc(body)).slice(0, 12)}"`;
    if (inm === etag) { log.push({ url, inm, status: 304 }); return new Response(null, { status: 304, headers: { ETag: etag } }); }
    log.push({ url, inm, status: 200 });
    return new Response(body, { status: 200, headers: { ETag: etag } });
  }) as typeof fetch;
  return { files, log, fetch: fetchImpl, set: (d: typeof down) => { down = d; } };
}

function memStore(): UpdateStore & { text: string | null } {
  const s = { text: null as string | null, read: () => s.text, write: (t: string) => { s.text = t; } };
  return s;
}

/** Manual timers: `run()` fires what is due at the clock's time. */
function clock(start = 1_000_000) {
  let t = start;
  const due: { at: number; fn: () => void; id: number }[] = [];
  let id = 0;
  return {
    now: () => t,
    timers: { set: (fn: () => void, ms: number) => { due.push({ at: t + ms, fn, id: ++id }); return id; },
              clear: (h: unknown) => { const i = due.findIndex((d) => d.id === h); if (i >= 0) due.splice(i, 1); } },
    next: () => (due.length ? Math.min(...due.map((d) => d.at)) - t : null),
    advance(ms: number) {
      t += ms;
      for (const d of due.filter((x) => x.at <= t)) { due.splice(due.indexOf(d), 1); d.fn(); }
    },
  };
}

const G = "https://o.test/feeds/live/index.json", D = "https://o.test/feeds/dfo/index.json",
      I = "https://o.test/feeds/inseason/index.json", M = "https://o.test/release/manifest.json";
const flush = () => new Promise((r) => setTimeout(r, 0));

function feedsWith(applied: Record<string, string[]>, refuse?: (id: string, text: string) => boolean): FeedSpec[] {
  return (["gauges", "dfo", "inseason"] as const).map((id) => ({
    id, url: { gauges: G, dfo: D, inseason: I }[id],
    apply: (text: string) => {
      if (refuse?.(id, text)) throw new Error("not a feed");
      (applied[id] ??= []).push(text);
    },
  }));
}

describe("checkObject: the cheap look", () => {
  it("304 on a matching ETag; a 200 of the same bytes is unchanged too; new bytes are changed", async () => {
    const o = origin({ [G]: "a" });
    const first = await checkObject(G, null, o.fetch);
    expect(first.kind).toBe("changed");
    const seen = first.kind === "changed" ? { etag: first.etag, sha256: first.sha256 } : null;
    expect((await checkObject(G, seen, o.fetch)).kind).toBe("unchanged");
    expect(o.log.at(-1)!.status).toBe(304);
    // the origin rewrote the same bytes without a validator match (T225's 24 h rewrite): the sha says unchanged
    expect((await checkObject(G, { etag: '"other"', sha256: seen!.sha256 }, o.fetch)).kind).toBe("unchanged");
    o.files.set(G, "b");
    expect((await checkObject(G, seen, o.fetch)).kind).toBe("changed");
  });

  it("a weak ETag (the edge's gzip) is sent strong, so the worker's strong compare answers 304", async () => {
    const o = origin({ [G]: "a" });
    const etag = `"${sha256Hex(enc("a")).slice(0, 12)}"`;
    expect((await checkObject(G, { etag: `W/${etag}`, sha256: null }, o.fetch)).kind).toBe("unchanged");
    expect(o.log.at(-1)).toMatchObject({ inm: etag, status: 304 });
  });

  it("HTTP failures and a thrown fetch are answers, told apart", async () => {
    const o = origin({});
    expect(await checkObject(G, null, o.fetch)).toMatchObject({ kind: "failed", offline: false });
    o.set("offline");
    expect(await checkObject(G, null, o.fetch)).toMatchObject({ kind: "failed", offline: true });
  });

  it("(T1692) a body that stops half way is cut and its connection let go, through the app's own fetch", async () => {
    let cancelled = 0;
    const stalls = (async () => new Response(new ReadableStream<Uint8Array>({
      start(c) { c.enqueue(enc("half")); }, pull: () => new Promise<void>(() => {}), cancel() { cancelled++; } }))) as typeof fetch;
    const got = await checkObject(G, null, timedFetch(shareFetch(stalls), 5), undefined, 20);   // MUTATION PIN: never answers
    expect([got, cancelled]).toEqual([{ kind: "failed", error: `${G}: timed out after 0 s`, offline: true, status: 200 }, 1]);
  });
});

describe("feeds", () => {
  it("unchanged costs a 304; changed is handed whole to its loader; updatedAt moves only then", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), c = clock(), applied: Record<string, string[]> = {};
    const s = createUpdateService({ feeds: feedsWith(applied), fetch: o.fetch, now: c.now, timers: c.timers });
    await s.check();
    expect(applied).toEqual({ gauges: ["g1"], dfo: ["d1"], inseason: ["i1"] });
    const t1 = s.snapshot().feeds.map((f) => f.updatedAt);
    c.advance(1000);
    await s.check();
    expect(o.log.slice(-3).map((l) => l.status)).toEqual([304, 304, 304]);
    expect(s.snapshot().feeds.map((f) => f.updatedAt)).toEqual(t1);
    expect(s.snapshot().feeds.every((f) => f.checkedAt === c.now())).toBe(true);
    o.files.set(D, "d2");
    await s.check();
    expect(applied.dfo).toEqual(["d1", "d2"]);
    expect(s.snapshot().feeds.find((f) => f.id === "dfo")!.updatedAt).toBe(c.now());
  });

  it("(T1950) tells a feed what a check with nothing new was: answered, or a dead line; an HTTP error is neither", async () => {
    const o = origin({ [G]: "g1" }), said: boolean[] = [];
    const s = createUpdateService({ feeds: [{ ...feedsWith({})[0]!, asked: (answered) => { said.push(answered); } }], fetch: o.fetch });
    await s.check();                       // a new index: its loader is handed it instead
    await s.check();
    o.set("offline"); await s.check();
    o.set(500); await s.check();
    expect(said).toEqual([true, false]);
  });

  it("PARTIAL: one feed fails, the others land; the manual check says not ok and names the failure", async () => {
    const o = origin({ [G]: "g1", [I]: "i1" }), applied: Record<string, string[]> = {};
    const s = createUpdateService({ feeds: feedsWith(applied), fetch: o.fetch });
    await s.check({ manual: true });
    expect(applied).toEqual({ gauges: ["g1"], inseason: ["i1"] });
    const dfo = s.snapshot().feeds.find((f) => f.id === "dfo")!;
    expect(dfo.error).toContain("HTTP 404");
    expect(dfo.offline).toBe(false);
    expect(s.snapshot().manual).toMatchObject({ ok: false });
  });

  it("ATOMIC: a body its loader refuses is not kept, not 'seen', and is looked at again", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), applied: Record<string, string[]> = {};
    const s = createUpdateService({ feeds: feedsWith(applied, (id, t) => id === "gauges" && t === "broken"),
                                    fetch: o.fetch });
    await s.check();
    o.files.set(G, "broken");
    await s.check();
    expect(applied.gauges).toEqual(["g1"]);                       // the loader still holds g1
    expect(s.snapshot().feeds[0]!.error).toContain("not a feed");
    o.files.set(G, "g2");
    await s.check();
    expect(applied.gauges).toEqual(["g1", "g2"]);
    expect(s.snapshot().feeds[0]!.error).toBeNull();
  });

  it("OFFLINE by the device's word: no request; the last good data stays; back online checks at once", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), applied: Record<string, string[]> = {};
    let online = true;
    const subs: ((on: boolean) => void)[] = [];
    const c = clock();
    const s = createUpdateService({ feeds: feedsWith(applied), fetch: o.fetch, now: c.now, timers: c.timers,
                                    network: { online: () => online, subscribe: (on) => { subs.push(on); return () => {}; } } });
    s.start();
    await flush();
    expect(applied.gauges).toEqual(["g1"]);
    online = false;
    const n = o.log.length;
    o.files.set(G, "g2");
    await s.check({ manual: true });
    expect(o.log.length).toBe(n);                                 // nothing asked of the network
    expect(s.snapshot().feeds[0]).toMatchObject({ offline: true, error: "offline" });
    expect(s.snapshot().manual).toMatchObject({ ok: false });
    expect(applied.gauges).toEqual(["g1"]);
    online = true;
    subs.forEach((on) => on(true));
    await s.check();                                              // joins the check the event started
    expect(applied.gauges).toEqual(["g1", "g2"]);
    expect(s.snapshot().feeds[0]!.error).toBeNull();
    s.stop();
  });

  it("a thrown fetch is offline, retried with backoff; the interval otherwise", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), c = clock();
    const s = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch, now: c.now, timers: c.timers,
                                    policy: { feedEveryMs: 900_000, retryMs: 30_000, maxRetryMs: 120_000 } });
    s.start();
    await flush();
    expect(c.next()).toBe(900_000);
    o.set("offline");
    c.advance(900_000);
    await flush();
    expect(s.snapshot().feeds[0]!.offline).toBe(true);
    expect(c.next()).toBe(30_000);
    c.advance(30_000); await flush();
    expect(c.next()).toBe(60_000);
    c.advance(60_000); await flush();
    expect(c.next()).toBe(120_000);
    c.advance(120_000); await flush();
    expect(c.next()).toBe(120_000);                               // capped
    o.set(null);
    c.advance(120_000); await flush();
    expect(s.snapshot().feeds[0]!.error).toBeNull();
    expect(c.next()).toBe(900_000);
    s.stop();
  });

  it("a foreground return checks what is due, and only that", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), c = clock();
    const fg: (() => void)[] = [];
    const s = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch, now: c.now, timers: c.timers,
                                    lifecycle: { subscribe: (on) => { fg.push(on); return () => {}; } } });
    s.start();
    await flush();
    const n = o.log.length;
    c.advance(10_000);
    fg.forEach((on) => on());
    await flush();
    expect(o.log.length).toBe(n);                                 // checked 10 s ago: not due
    c.advance(120_000);
    fg.forEach((on) => on());
    await flush();
    expect(o.log.length).toBe(n + 3);
    s.stop();
  });

  it("(T1762) the phone's clock was ahead and is put right: a return checks at once, and the open app goes on within an interval", async () => {
    const HOUR = 3_600_000, EVERY = UPDATE_POLICY.feedEveryMs;
    for (const ahead of [2 * HOUR, 26 * HOUR, 40 * 24 * HOUR]) {
      const m = manifest("r1");
      const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1", [M]: JSON.stringify(m) }), c = clock(100 * 24 * HOUR);
      let wall = ahead;
      const fg: (() => void)[] = [];
      const s = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch, now: () => c.now() + wall, timers: c.timers,
                                      release: { manifestUrl: M, held: () => heldOf(m), stage: async () => OK },
                                      lifecycle: { subscribe: (on) => { fg.push(on); return () => {}; } } });
      const asked = () => o.log.filter((l) => l.url === I).length, askedRelease = () => o.log.filter((l) => l.url === M).length;
      s.start();
      await flush();
      expect(asked()).toBe(1);
      wall = 0;                                                    // put right, the app still open
      c.advance(EVERY); await flush();                             // MUTATION PIN: 1, until the clock gets there again
      expect([ahead, asked()]).toEqual([ahead, 2]);
      expect(c.next()).toBe(EVERY);                                // and every interval from here, not every second
      wall = ahead;
      c.advance(EVERY); await flush();
      expect(asked()).toBe(3);
      wall = 0;
      fg.forEach((on) => on());
      await flush();
      expect(asked()).toBe(4);
      // the release (every 3 h) too: at once on the return, and on time from there
      const n = askedRelease();
      expect(s.snapshot().release!.checkedAt).toBe(c.now());
      for (let left = UPDATE_POLICY.releaseEveryMs; left > 0; left -= EVERY) { c.advance(EVERY); await flush(); }
      expect(askedRelease()).toBe(n + 1);
      s.stop();
    }
  });

  it("what was seen is KEPT across launches: the next launch's first check is conditional", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" }), store = memStore();
    const a = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch, store });
    await a.check();
    const updated = a.snapshot().feeds.map((f) => f.updatedAt);
    const b = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch, store });
    expect(b.snapshot().feeds.map((f) => f.updatedAt)).toEqual(updated);
    await b.check();
    expect(o.log.slice(-3).map((l) => [l.inm !== null, l.status])).toEqual([[true, 304], [true, 304], [true, 304]]);
  });
});

// ── the release ──────────────────────────────────────────────────────────────────────────────────────────────────────

function manifest(release: string, o: { files?: Record<string, [number, string]>; tiles?: string; tileBytes?: number;
                                        date?: string } = {}): Manifest {
  const files = Object.fromEntries(Object.entries(o.files ?? { core: [100, "c1"], paint: [10, "p1"] })
    .map(([k, [bytes, sha256]]) => [k, { url: `${release}/${k}.gz`, bytes, gz: bytes, sha256, format: "f", section_handles: "h" }]));
  return {
    format: MANIFEST_FORMAT, data_release: release, files, basemap: null,
    tiles: { compatible: ["h.*"], current: o.tiles ? { id: o.tiles, url: `tiles/${o.tiles}/a.pmtiles`, bytes: o.tileBytes ?? 1, sha256: "t" } : null,
             assets: null, mask: null },
    regulations: { valid_until: null, versions: null },
    ...(o.date ? { sources: { dfo: { date: o.date }, fwa: { date: "2026-01-01" } } } : {}),
  } as Manifest;
}
const OK: StageOutcome = { kind: "staged", held: { tiles: null, basemap: null, files: {} } };
const heldOf = (m: Manifest): Held => ({ release: m.data_release, tiles: m.tiles.current?.id ?? null, basemap: null,
  assets: null, files: Object.fromEntries(Object.entries(m.files).map(([k, v]) => [k, v.sha256])) });

describe("the release", () => {
  it("moved / need: ONE definition of a changed set and of its bytes (the install's), for every kind of change", () => {
    const m1 = manifest("r1", { tiles: "v1" });
    expect(releaseMoved(heldOf(m1), m1)).toBe(false);
    const m2 = manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] }, tiles: "v1" });
    expect(releaseMoved(heldOf(m1), m2)).toBe(true);
    expect(installBytes(m2, heldOf(m1))).toBe(100);
    const m3 = manifest("r1", { tiles: "v2", tileBytes: 5000 });
    expect(releaseMoved(heldOf(m1), m3)).toBe(true);
    expect(installBytes(m3, heldOf(m1))).toBe(5000);
    // a rule-book-only change (the live manifest's synopsis is 11.7 MB): moved, and its bytes COUNT toward the gate
    const book = { ...m1, synopsis: { url: "synopsis/s2.pdf", bytes: 11_722_042, sha256: "s2" } } as Manifest;
    expect(releaseMoved(heldOf(m1), book)).toBe(true);
    expect(installBytes(book, heldOf(m1))).toBe(11_722_042);
    // a map-assets-only change: moved; assets are fetched by their own path (not part of the file/big-file count)
    const assets = { ...m1, tiles: { ...m1.tiles, assets: { id: "a2", url: "x", bytes: 1, sha256: "a" } } } as Manifest;
    expect(releaseMoved(heldOf(m1), assets)).toBe(true);
    // a changed file with the same release id (a rebuilt file): moved
    const sameId = manifest("r1", { files: { core: [100, "c9"], paint: [10, "p1"] }, tiles: "v1" });
    expect(releaseMoved(heldOf(m1), sameId)).toBe(true);
  });

  it("the mobile-data gate counts the rule book: 10 MB of data files plus a new synopsis is over the 20 MB wait", async () => {
    const m1 = manifest("r1");
    const m2 = { ...manifest("r2", { files: { core: [10_000_000, "c2"], paint: [10, "p1"] } }),
                 synopsis: { url: "synopsis/s2.pdf", bytes: 11_722_042, sha256: "s2" } } as Manifest;
    const o = origin({ [M]: JSON.stringify(m2) });
    const staged: string[] = [];
    // (T1310) staged at once as Wi-Fi-only system downloads (the stage stays in flight: they wait for Wi-Fi)
    const s = createUpdateService({ feeds: [], fetch: o.fetch, network: { online: () => true, metered: () => true },
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m1),
                 stage: (m, _on, so) => { staged.push(`${m.data_release} ${so.metered ? "metered" : "wifi-only"}`); return new Promise(() => {}); } } });
    await s.check(); await flush();
    expect(staged).toEqual(["r2 wifi-only"]);
    expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", target: "r2", progress: { bytes: 0, of: 21_722_042 } });
  });

  it("(T585 F12) a COLD START's applied (a set staged earlier, opened by this launch) moves only the updated time while a LATER release waits", async () => {
    // the launch opened r2 (staged before the app was last closed); the server already names r3, too big for mobile data
    const m2 = manifest("r2"), m3 = { ...manifest("r3", { files: { core: [30_000_000, "c3"], paint: [10, "p1"] } }) } as Manifest;
    const o = origin({ [M]: JSON.stringify(m3) });
    const ev: UpdateEvent[] = [];
    const s = createUpdateService({ feeds: [], fetch: o.fetch, onEvent: (e) => ev.push(e),
      network: { online: () => true, metered: () => true },
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m2), stage: () => new Promise(() => {}) } });   // waits for Wi-Fi
    await s.check(); await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", target: "r3", updatedAt: null });
    s.applied("r2", { from: "r1" });
    expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", target: "r3", progress: { bytes: 0, of: 30_000_000 } });
    expect(s.snapshot().release!.updatedAt).not.toBeNull();
    expect(ev.at(-1)).toMatchObject({ source: "release", kind: "applied", before: "r1", after: "r2" });
    // and with nothing later pending it is the plain applied: current, no target
    const s2 = createUpdateService({ feeds: [], fetch: origin({ [M]: JSON.stringify(m2) }).fetch,
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m2), stage: async () => OK } });
    await s2.check(); await flush();
    s2.applied("r2", { from: "r1" });
    expect(s2.snapshot().release).toMatchObject({ phase: "current", target: null });
    expect(s2.snapshot().release!.updatedAt).not.toBeNull();
  });

  it("a newer release is STAGED beside the set in use, then ready; applied puts it in use", async () => {
    const m1 = manifest("r1"), m2 = manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] }, date: "2026-10-27" });
    const o = origin({ [M]: JSON.stringify(m1) });
    let held = heldOf(m1);
    const staged: string[] = [];
    const s = createUpdateService({ feeds: [], fetch: o.fetch, release: {
      manifestUrl: M, held: () => held,
      stage: async (m, on) => { on(50, 100); staged.push(m.data_release); on(100, 100); return OK; },
    } });
    await s.check();
    expect(s.snapshot().release).toMatchObject({ phase: "current", target: null, error: null });
    o.files.set(M, JSON.stringify(m2));
    await s.check();
    await flush();
    expect(staged).toEqual(["r2"]);
    expect(s.snapshot().release).toMatchObject({ phase: "ready", target: "r2", targetDate: "2026-10-27" });
    // ready: nothing more is fetched under it
    const n = o.log.length;
    await s.check();
    expect(o.log.length).toBe(n);
    held = heldOf(m2);
    s.applied("r2");
    expect(s.snapshot().release).toMatchObject({ phase: "current", target: null });
    expect(s.snapshot().release!.updatedAt).not.toBeNull();
    await s.check();
    expect(staged).toEqual(["r2"]);
  });

  it("SHA MISMATCH in the download: nothing staged, the error said, tried again at the next check", async () => {
    const m1 = manifest("r1"), m2 = manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] } });
    const o = origin({ [M]: JSON.stringify(m2) });
    let bad = true, tries = 0;
    const s = createUpdateService({ feeds: [], fetch: o.fetch, release: {
      manifestUrl: M, held: () => heldOf(m1),
      stage: async () => { tries++; if (bad) throw new VerifyError("core: sha256 0123…, the manifest says c2…"); return OK; },
    } });
    await s.check();
    await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "current", target: null });
    expect(s.snapshot().release!.error).toContain("sha256");
    expect(s.snapshot().release!.newest).toBe(false);   // (T2044) the server still has newer data
    bad = false;
    await s.check();
    await flush();
    expect(tries).toBe(2);
    expect(s.snapshot().release).toMatchObject({ phase: "ready", target: "r2", error: null });
  });

  it("(T1310) METERED: a big download on mobile data is STAGED AT ONCE as Wi-Fi-only system downloads; Download now hands them to the system with mobile data", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const o = origin({ [M]: JSON.stringify(big) });
    let metered = true;
    const subs: ((on: boolean) => void)[] = [];
    const staged: string[] = [], remetered: boolean[] = [];
    let progress: ((bytes: number, of: number) => void) | null = null, done: (() => void) | null = null;
    const store = memStore();
    const s = createUpdateService({ feeds: [], fetch: o.fetch, store,
      network: { online: () => true, metered: () => metered, subscribe: (on) => { subs.push(on); return () => {}; } },
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m1),
                 stage: (m, on, so) => { staged.push(`${m.tiles.current!.id!} ${so.metered ? "metered" : "wifi-only"}`); progress = on;
                                         return new Promise((r) => { done = () => r(OK); }); },
                 remeter: async (on) => { remetered.push(on); } } });
    s.start();
    await flush(); await flush();
    // nothing held in the app: the system holds Wi-Fi-only jobs, which start by themselves on Wi-Fi (the app open or not)
    expect(staged).toEqual(["v2 wifi-only"]);
    expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", target: "r1", progress: { bytes: 0, of: 500_000_000 }, queued: true });
    // a check under the stage in flight reads nothing again
    await s.check({ release: true }); await flush();
    expect(staged).toEqual(["v2 wifi-only"]);
    // the reader opts in (the bell's Download now): the same stage, its files handed to the system with mobile data
    s.allowMetered(true);
    await flush();
    expect(remetered).toEqual([true]);
    expect(staged).toEqual(["v2 wifi-only"]);
    expect(s.snapshot().release!.phase).toBe("downloading");
    expect(JSON.parse(store.text!).mobileData).toBe("always");
    expect(s.snapshot()).toMatchObject({ mobileData: "always", mobileDataAnswered: true });
    progress!(250_000_000, 500_000_000);
    expect(s.snapshot().release).toMatchObject({ phase: "downloading", progress: { bytes: 250_000_000, of: 500_000_000 } });
    // (T1310 review) the reader opts OUT again (Wi-Fi only) mid-download: the files go to the system again Wi-Fi only
    // (MUTATION PIN: the opt-out was never handed over, and the update went on over mobile data against the setting)
    s.setMobileData("wifi");
    await flush();
    expect(remetered).toEqual([true, false]);
    expect(s.snapshot().release!.phase).toBe("waiting-wifi");
    done!(); await flush();
    expect(s.snapshot().release!.phase).toBe("ready");
    s.stop();

    // without opting in, Wi-Fi coming back: the same Wi-Fi-only stage is "downloading", never staged a second time
    const staged2: string[] = [];
    const s2 = createUpdateService({ feeds: [], fetch: o.fetch,
      network: { online: () => true, metered: () => metered, subscribe: (on) => { subs.push(on); return () => {}; } },
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m1), stage: (m) => { staged2.push(m.tiles.current!.id!); return new Promise(() => {}); } } });
    s2.start();
    await flush(); await flush();
    expect(s2.snapshot().release!.phase).toBe("waiting-wifi");
    metered = false;
    subs.at(-1)!(true);
    await flush();
    expect(s2.snapshot().release!.phase).toBe("downloading");
    expect(staged2).toEqual(["v2"]);
    s2.stop();
  });

  it("(T1310) without the system's downloader (the spec does not say `system`) a big update on mobile data is HELD, never downloaded in the app over it", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const staged: string[] = [];
    const s = createUpdateService({ feeds: [], fetch: origin({ [M]: JSON.stringify(big) }).fetch,
      network: { online: () => true, metered: () => true },
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async (m) => { staged.push(m.data_release); return OK; } } });
    await s.check(); await flush();
    expect(staged).toEqual([]);
    expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", progress: { bytes: 0, of: 500_000_000 } });
  });

  it("(T1310) a Wi-Fi-only stage that outlives the release interval does not check every second: its next check is an interval away", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const c = clock();
    const set: number[] = [];
    let checks = 0;
    const o = origin({ [M]: JSON.stringify(big) });
    const counted: typeof fetch = (async (u: RequestInfo | URL, i?: RequestInit) => { checks++; return o.fetch(u, i); }) as typeof fetch;
    const s = createUpdateService({ feeds: [], fetch: counted, now: c.now,
      timers: { set: (_fn, ms) => { set.push(ms); return set.length; }, clear: () => {} },
      network: { online: () => true, metered: () => true },
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m1), stage: () => new Promise(() => {}) } });
    s.start();
    await flush(); await flush();
    expect(s.snapshot().release!.phase).toBe("waiting-wifi");
    c.advance(4 * 3_600_000);                                     // four hours waiting for Wi-Fi, past the 3 h interval
    await s.check({ release: true }); await flush();
    expect(set.at(-1)).toBe(3 * 3_600_000);                       // MUTATION PIN: 1000 (a check every second) before
    expect(checks).toBe(1);                                       // the stage in flight read nothing again
  });

  it("(T1692) a downloaded release that waits past the interval for its restart does not check every second either", async () => {
    const m1 = manifest("r1"), m2 = manifest("r2");
    const c = clock();
    const set: number[] = [];
    const o = origin({ [M]: JSON.stringify(m2) });
    const s = createUpdateService({ feeds: [], fetch: o.fetch, now: c.now,
      timers: { set: (_fn, ms) => { set.push(ms); return set.length; }, clear: () => {} },
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async () => OK } });
    s.start();
    await flush(); await flush();
    expect(s.snapshot().release!.phase).toBe("ready");
    c.advance(4 * 3_600_000);
    await s.check({ release: true }); await flush();
    expect(set.at(-1)).toBe(3 * 3_600_000);                       // MUTATION PIN: 1000 (a check every second) before
    expect(o.log).toHaveLength(1);
  });

  it("(T1692) the reader's check during a smaller one (the feeds alone) asks for the release too, before it says how it went", async () => {
    const m1 = manifest("r1");
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" });         // no manifest at the origin: the release check fails
    const s = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch,
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async () => OK } });
    const small = s.check({ release: false });
    const mine = s.check({ manual: true }), again = s.check({ manual: true });
    await small;
    expect(s.snapshot().manual).toBeNull();                        // MUTATION PIN: { ok: true }, the release never asked for
    await Promise.all([mine, again]);
    expect(o.log.filter((r) => r.url === M)).toHaveLength(1);
    expect(s.snapshot()).toMatchObject({ checking: false, manual: { ok: false } });
  });

  it("(T1692) the reader's check during one that already asks for everything joins it", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" });
    const s = createUpdateService({ feeds: feedsWith({}), fetch: o.fetch });
    await Promise.all([s.check(), s.check({ manual: true })]);
    expect(o.log).toHaveLength(3);
    expect(s.snapshot().manual).toMatchObject({ ok: true });
  });

  it("(T1692) a check that never gets an answer is cut, and the next one asks again (the app's timed fetch)", async () => {
    const o = origin({ [G]: "g1", [D]: "d1", [I]: "i1" });
    let hang = true;
    const f = ((u: RequestInfo | URL, i?: RequestInit) => (hang ? new Promise(() => {}) : o.fetch(u, i))) as typeof fetch;
    const s = createUpdateService({ feeds: feedsWith({}), fetch: timedFetch(f, 5) });
    await s.check({ manual: true });
    expect(s.snapshot()).toMatchObject({ checking: false, manual: { ok: false } });
    hang = false;
    await s.check({ manual: true });
    expect(s.snapshot().manual).toMatchObject({ ok: true });
  });

  it("(T1310) a failed opt-in (the system would not take the files again) is said and reported; the stage keeps waiting for Wi-Fi", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const reported: unknown[] = [];
    const unsink = setFailureSink((e) => reported.push(e));
    try {
      const s = createUpdateService({ feeds: [], fetch: origin({ [M]: JSON.stringify(big) }).fetch,
        network: { online: () => true, metered: () => true },
        release: { manifestUrl: M, system: () => true, held: () => heldOf(m1), stage: () => new Promise(() => {}),
                   remeter: async () => { throw new Error("the system's downloader would not take the download: no"); } } });
      await s.check(); await flush();
      s.allowMetered(true);
      await flush();
      expect(s.snapshot().release).toMatchObject({ phase: "waiting-wifi", error: "the system's downloader would not take the download: no" });
      expect(reported.map(String)).toEqual(["Error: update: the system's downloader would not take the download: no"]);
    } finally { unsink(); }
  });

  it("(T912) the stage carries the mobile-data rule to the system's downloader: a big update on Wi-Fi without Always is Wi-Fi only; small, or Always, may use mobile data", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const run = async (next: Manifest, always: boolean) => {
      const asked: boolean[] = [];
      const s = createUpdateService({ feeds: [], fetch: origin({ [M]: JSON.stringify(next) }).fetch,
        network: { online: () => true, metered: () => false },
        release: { manifestUrl: M, held: () => heldOf(m1), stage: async (_m, _on, o) => { asked.push(o.metered); return OK; } } });
      if (always) s.allowMetered(true);
      await s.check(); await flush();
      return asked;
    };
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const small = manifest("r2", { files: { core: [1_000_000, "c2"], paint: [10, "p1"] }, tiles: "v1" });
    // MUTATION PIN: `true` for the big one is what the lazy enqueue did before T912 (a closed app's download then went
    // on over mobile data once the reader left Wi-Fi, against the setting)
    expect(await run(big, false)).toEqual([false]);
    expect(await run(big, true)).toEqual([true]);
    expect(await run(small, false)).toEqual([true]);
  });

  it("T298: the three-way mobile-data setting — Ask until answered, kept, and an older allowMetered read as Always", () => {
    const fresh = createUpdateService({ feeds: [], store: memStore() });
    expect(fresh.snapshot()).toMatchObject({ mobileData: "ask", mobileDataAnswered: false, allowMetered: false });
    const store = memStore();
    const s = createUpdateService({ feeds: [], store });
    s.setMobileData("wifi");
    expect(s.snapshot()).toMatchObject({ mobileData: "wifi", mobileDataAnswered: true, allowMetered: false });
    expect(createUpdateService({ feeds: [], store }).snapshot()).toMatchObject({ mobileData: "wifi", mobileDataAnswered: true });
    const old = memStore();
    old.write(JSON.stringify({ v: 1, seen: {}, at: {}, allowMetered: true }));
    expect(createUpdateService({ feeds: [], store: old }).snapshot()).toMatchObject({ mobileData: "always", allowMetered: true });
  });

  it("(T1310) on a slow MOBILE line a big update is staged at once (Wi-Fi only); T265: Wi-Fi returning moves it to downloading while the slow mode is still on", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const o = origin({ [M]: JSON.stringify(big) });
    let cell = true;
    const online: ((up: boolean) => void)[] = [], meter: ((m: boolean) => void)[] = [];
    const conn = { online: () => true, metered: () => cell,
                   subscribe: (on: (up: boolean) => void) => { online.push(on); return () => {}; },
                   watchMetered: (on: (m: boolean) => void) => { meter.push(on); return () => {}; } };
    const net = createNet();
    net.setMode({ low: true, why: "cellular", offline: false });
    const staged: string[] = [];
    const s = createUpdateService({ feeds: [], fetch: o.fetch, network: phoneNetwork(conn, net),
      release: { manifestUrl: M, system: () => true, held: () => heldOf(m1),
                 stage: (m, _on, so) => { staged.push(`${m.tiles.current!.id!} ${so.metered ? "metered" : "wifi-only"}`); return new Promise(() => {}); } } });
    s.start();
    await flush(); await flush();
    expect(staged).toEqual(["v2 wifi-only"]);
    expect(s.snapshot().release!.phase).toBe("waiting-wifi");
    cell = false;
    meter.forEach((f) => f(false));                    // NetInfo: Wi-Fi — the low mode clears a render later
    await flush();
    expect(s.snapshot().release!.phase).toBe("downloading");
    net.setMode({ low: false, why: null, offline: false });
    await flush();
    expect(staged).toEqual(["v2 wifi-only"]);
    // back onto mobile data mid-download: it says it waits for Wi-Fi again (NetInfo's metered event, both ways)
    cell = true;
    meter.forEach((f) => f(true));
    await flush();
    expect(s.snapshot().release!.phase).toBe("waiting-wifi");
    s.stop();
  });

  it("T254/T265: a slow line that is NOT mobile data still holds a big update; the slow mode clearing starts it", async () => {
    const m1 = manifest("r1", { tiles: "v1" });
    const big = manifest("r1", { tiles: "v2", tileBytes: 500_000_000 });
    const conn = { online: () => true, metered: () => false, subscribe: () => () => {}, watchMetered: () => () => {} };
    const net = createNet();
    net.setMode({ low: true, why: "measured", offline: false });
    const staged: string[] = [];
    const s = createUpdateService({ feeds: [], fetch: origin({ [M]: JSON.stringify(big) }).fetch, network: phoneNetwork(conn, net),
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async (m) => { staged.push(m.tiles.current!.id!); return OK; } } });
    s.start();
    await flush(); await flush();
    expect(s.snapshot().release!.phase).toBe("waiting-wifi");
    // (T1310 review) HELD, nothing queued with the system: the bell's line must not say it downloads by itself
    expect(s.snapshot().release!.queued).toBe(false);
    expect(staged).toEqual([]);
    net.setMode({ low: false, why: null, offline: false });
    await flush();
    expect(staged).toEqual(["v2"]);
    s.stop();
  });

  it("(T1330) no second restart: the launch after the restart holds the staged set, so the same manifest is never 'ready' again", async () => {
    const m2 = manifest("r2");
    const o = origin({ [M]: JSON.stringify(m2) });
    const staged: string[] = [];
    // the fresh service of the launch after the restart: the set in use IS the release the server names
    const s = createUpdateService({ feeds: [], fetch: o.fetch,
      release: { manifestUrl: M, held: () => heldOf(m2), stage: async (m) => { staged.push(m.data_release); return OK; } } });
    s.seedRelease(m2);
    s.start();
    s.applied("r2", { from: "r1" });
    await s.check(); await flush();
    expect([staged, s.snapshot().release?.phase, s.snapshot().release?.target]).toEqual([[], "current", null]);
    s.stop();
  });

  it("(T1330 review) a launch that went back from a release: never 'ready' again this session, named, nothing to restart onto", async () => {
    // the phone rolled back from r2 for this launch only (IO, not a proven defect): r2 is still installed, so its stage
    // answers "waiting" — before the fix that was "ready", the popup, and a restart on every return
    const m1 = manifest("r1"), m2 = manifest("r2");
    const o = origin({ [M]: JSON.stringify(m2) });
    let back: (() => void) | null = null;
    const c = clock();
    const staged: string[] = [];
    const s = createUpdateService({ feeds: [], fetch: o.fetch, now: c.now, timers: c.timers,
      lifecycle: { subscribe: (on) => { back = on; return () => {}; } },
      release: { manifestUrl: M, held: () => heldOf(m1),
                 stage: async (m) => { staged.push(m.data_release); return { kind: "waiting" } as StageOutcome; } } });
    const phases: string[] = [];
    s.subscribe(() => { const r = s.snapshot().release; if (r && phases.at(-1) !== r.phase) phases.push(r.phase); });
    // as App.tsx runs it: the boot's manifest seeds the service and it starts (a stage in flight), then the boot is said
    s.seedRelease(m2);
    s.start();
    s.notApplied("r2", "the paint would not open");
    await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "current", refused: "r2", target: null });
    // a later return to the app, and a manual check: never staged again, never ready
    c.advance(UPDATE_POLICY.foregroundAfterMs.release + 1);
    back!();
    await flush();
    await s.check({ manual: true }); await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "current", refused: "r2" });
    expect(phases).not.toContain("ready");
    expect(staged.length).toBeLessThanOrEqual(1);              // at most the stage already in flight at the start
    s.stop();
  });

  it("T129: a manifest the boot just read seeds the first check (no second request at start)", async () => {
    const m1 = manifest("r1");
    const o = origin({ [M]: JSON.stringify(m1) });
    const c = clock();
    const s = createUpdateService({ feeds: [], fetch: o.fetch, now: c.now, timers: c.timers,
                                    release: { manifestUrl: M, held: () => heldOf(m1), stage: async () => OK } });
    s.seedRelease(m1);
    s.start();
    await flush();
    // the seed says the release was checked an instant ago: start does not ask; the interval does
    expect(o.log.filter((l) => l.url === M).length).toBe(0);
    c.advance(c.next()!);
    await s.check({ feeds: false });
    expect(o.log.filter((l) => l.url === M).length).toBe(1);
    s.stop();
  });

  it("an unreadable manifest is an error, not an update", async () => {
    const o = origin({ [M]: "{\"format\":\"nope\"}" });
    const s = createUpdateService({ feeds: [], fetch: o.fetch,
                                    release: { manifestUrl: M, held: () => heldOf(manifest("r1")), stage: async () => OK } });
    await s.check({ manual: true });
    expect(s.snapshot().release!.error).toContain("format");
    expect(s.snapshot().manual).toMatchObject({ ok: false });
  });
});

// ── (T251) the Updates log's events, the release gate, forget ─────────────────────────────────────────────────────────

describe("(T251) every check is an event", () => {
  it("feeds: changed (sha before → after, bytes), then unchanged 304 (0 B), then a 404, then offline", async () => {
    const o = origin({ [G]: "a" });
    const ev: UpdateEvent[] = [];
    let online = true;
    const s = createUpdateService({ feeds: feedsWith({}).slice(0, 1), fetch: o.fetch, onEvent: (e) => ev.push(e),
                                    network: { online: () => online } });
    await s.check({ manual: true });
    await s.check();
    o.files.delete(G);
    await s.check();
    online = false;
    await s.check();
    const sha = sha256Hex(enc("a")).slice(0, 8);
    expect(ev.map((e) => [e.source, e.kind, e.status ?? null, e.bytes ?? null, e.before ?? null, e.after ?? null,
                          e.errorClass ?? null, !!e.manual]))
      .toEqual([
        ["gauges", "changed", 200, 1, null, sha, null, true],
        ["gauges", "unchanged", 304, 0, sha, sha, null, false],
        ["gauges", "failed", 404, 0, sha, null, "http-404", false],
        ["gauges", "offline", null, null, null, null, "offline", false],
      ]);
  });

  it("release: changed then staged (data release before → after), applied; a sha mismatch is classed", async () => {
    const m1 = manifest("r1"), m2 = manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] } });
    const o = origin({ [M]: JSON.stringify(m2) });
    const ev: UpdateEvent[] = [];
    let bad = true;
    const s = createUpdateService({ feeds: [], fetch: o.fetch, onEvent: (e) => ev.push(e), release: {
      manifestUrl: M, held: () => heldOf(m1),
      stage: async (_m, on) => { on(100, 100); if (bad) throw new VerifyError("core: sha256 0123…, the manifest says c2…"); return OK; },
    } });
    await s.check(); await flush();
    bad = false;
    await s.check(); await flush();
    s.applied("r2", { from: "r1", ms: 42 });
    expect(ev.map((e) => [e.kind, e.before, e.after, e.errorClass ?? null])).toEqual([
      ["changed", "r1", "r2", null], ["failed", "r1", "r2", "sha-mismatch"],
      ["changed", "r1", "r2", null], ["staged", "r1", "r2", null], ["applied", "r1", "r2", null],
    ]);
    expect(ev.at(-1)!.ms).toBe(42);
  });

  it("forget(): the next check downloads whole (no If-None-Match) and logs the action", async () => {
    const o = origin({ [G]: "a" });
    const ev: UpdateEvent[] = [];
    const s = createUpdateService({ feeds: feedsWith({}).slice(0, 1), fetch: o.fetch, onEvent: (e) => ev.push(e) });
    await s.check();
    s.forget();
    await s.check();
    expect(o.log.map((l) => l.inm !== null)).toEqual([false, false]);
    expect(ev.map((e) => e.kind)).toEqual(["changed", "action", "changed"]);
  });
});

describe("(T251) the release gate: minAppVersion", () => {
  const v = (s: string) => resolveAppVersion({ version: s });
  const gated = (min: string | undefined) => ({ ...manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] } }),
                                                ...(min ? { minAppVersion: min } : {}) });

  it("an older app keeps its data: nothing staged, phase app-too-old naming the version asked for", async () => {
    const m1 = manifest("r1");
    const o = origin({ [M]: JSON.stringify(gated("0.3.0")) });
    const staged: string[] = [], ev: UpdateEvent[] = [];
    const s = createUpdateService({ feeds: [], fetch: o.fetch, appVersion: v("0.2.9"), onEvent: (e) => ev.push(e),
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async (m) => { staged.push(m.data_release); return OK; } } });
    await s.check(); await flush();
    expect(staged).toEqual([]);
    expect(s.snapshot().release).toMatchObject({ phase: "app-too-old", target: "r2", needsApp: "0.3.0" });
    expect(ev.at(-1)).toMatchObject({ kind: "app-too-old", before: "r1", after: "r2", note: "needs app ≥ 0.3.0" });
    // a later manifest the app may apply clears it and stages
    o.files.set(M, JSON.stringify(gated("0.2.0")));
    await s.check(); await flush();
    expect(staged).toEqual(["r2"]);
    expect(s.snapshot().release).toMatchObject({ phase: "ready", needsApp: null });
  });

  it("a new enough app applies it; no appVersion (the web: deployed with its data) is never gated", async () => {
    for (const appVersion of [v("0.3.0"), v("1.0.0"), null]) {
      const o = origin({ [M]: JSON.stringify(gated("0.3.0")) });
      const staged: string[] = [];
      const s = createUpdateService({ feeds: [], fetch: o.fetch, appVersion,
        release: { manifestUrl: M, held: () => heldOf(manifest("r1")), stage: async (m) => { staged.push(m.data_release); return OK; } } });
      await s.check(); await flush();
      expect(staged).toEqual(["r2"]);
    }
  });

  it("the boot's own manifest (seedRelease) is gated too", () => {
    const s = createUpdateService({ feeds: [], appVersion: v("0.1.0"),
      release: { manifestUrl: M, held: () => heldOf(manifest("r1")), stage: async () => OK } });
    s.seedRelease(gated("0.2.0"));
    expect(s.snapshot().release).toMatchObject({ phase: "app-too-old", target: "r2" });
  });
});

describe("(T251) the log's ring buffer and the versioned fetch", () => {
  it("keeps the last `cap` events across a reopen; clear empties it", () => {
    const store = memStore();
    const a = createUpdateLog({ store, cap: 3 });
    for (let i = 0; i < 5; i++) a.append({ at: i, source: "gauges", kind: "unchanged" });
    const b = createUpdateLog({ store, cap: 3 });
    expect(b.events().map((e) => e.at)).toEqual([2, 3, 4]);
    b.clear();
    expect(createUpdateLog({ store, cap: 3 }).events()).toEqual([]);
  });

  it("adds the version headers to every request, the request's own headers kept", async () => {
    const seen: Headers[] = [];
    const f = versionedFetch((async (_u: RequestInfo | URL, i?: RequestInit) => { seen.push(new Headers(i?.headers));
                                                                              return new Response("x"); }) as typeof fetch,
                             { "X-App-Version": "0.1.0+3.abcdef1" });
    await checkObject(G, { etag: '"e"', sha256: null }, f);
    expect([seen[0]!.get("X-App-Version"), seen[0]!.get("If-None-Match")]).toEqual(["0.1.0+3.abcdef1", '"e"']);
  });
});

describe("(T555) what staging came to: only an installed set is ready", () => {
  const setup = (out: () => StageOutcome, ev: UpdateEvent[] = []) => {
    const m1 = manifest("r1"), m2 = manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] }, date: "2026-10-27" });
    const o = origin({ [M]: JSON.stringify(m2) });
    let tries = 0;
    const s = createUpdateService({ feeds: [], fetch: o.fetch, onEvent: (e) => ev.push(e),
      release: { manifestUrl: M, held: () => heldOf(m1), stage: async () => { tries++; return out(); } } });
    return { s, o, m2, tries: () => tries };
  };

  it("a REFUSED release is not ready: the service stays current, names it, reports it once, and never stages it again", async () => {
    const reports: string[] = [];
    const undo = setFailureSink((e) => reports.push(String((e as Error).message)));
    try {
      const { s, o, tries } = setup(() => ({ kind: "refused", release: "r2" }));
      await s.check(); await flush();
      expect(s.snapshot().release).toMatchObject({ phase: "current", target: null, refused: "r2", error: null });
      expect(reports).toHaveLength(1);
      expect(reports[0]).toMatch(/r2 was refused/);
      // later checks (and a manifest that changed again) keep the state and report nothing more
      await s.check(); await flush();
      o.files.set(M, JSON.stringify(manifest("r2", { files: { core: [100, "c2"], paint: [10, "p1"] }, date: "2026-10-28" })));
      await s.check(); await flush();
      expect(s.snapshot().release).toMatchObject({ phase: "current", refused: "r2" });
      expect(reports).toHaveLength(1);
      expect(tries()).toBe(2);        // the changed manifest asked once more; the unchanged check did not
    } finally { undo(); }
  });

  it("a set already in use is current, not ready and not updated", async () => {
    const ev: UpdateEvent[] = [];
    const { s } = setup(() => ({ kind: "in-use" }), ev);
    await s.check(); await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "current", target: null, refused: null, newest: true });
    expect(ev.at(-1)).toMatchObject({ kind: "unchanged", note: "in use" });
  });

  it("a set already installed for the next boot (waiting, or the one a rollback retries) is ready", async () => {
    const { s } = setup(() => ({ kind: "waiting" }));
    await s.check(); await flush();
    expect(s.snapshot().release).toMatchObject({ phase: "ready", target: "r2" });
  });

  it("a release this app does not read is the old-app state, not an error, and is not reported", async () => {
    const reports: unknown[] = [];
    const undo = setFailureSink((e) => reports.push(e));
    try {
      const { s } = setup(() => ({ kind: "unreadable", reason: "release r2 is not one this app reads: salmon is salmon/5, not salmon/4" }));
      await s.check(); await flush();
      expect(s.snapshot().release).toMatchObject({ phase: "app-too-old", target: "r2", error: null });
      expect(reports).toEqual([]);
    } finally { undo(); }
  });

  it("an apply whose boot went back (rolledBack) is not 'applied': refused is named, and the next check does not stage it as new", async () => {
    const ev: UpdateEvent[] = [];
    const { s, tries } = setup(() => ({ kind: "waiting" }), ev);
    await s.check(); await flush();
    expect(s.snapshot().release!.phase).toBe("ready");
    const undo = setFailureSink(() => {});
    try { s.notApplied("r2", "paint would not decode"); } finally { undo(); }
    expect(s.snapshot().release).toMatchObject({ phase: "current", target: null, refused: "r2" });
    expect(s.snapshot().release!.updatedAt).toBeNull();
    expect(ev.some((e) => e.kind === "applied")).toBe(false);
    expect(tries()).toBe(1);
  });
});

describe("(T2091) a newer release is still said after a restart with no signal", () => {
  const held = { release: "r1", tiles: null, basemap: null, assets: null, synopsis: null, files: { core: "r1" } } as Held;
  const next = (over = {}) => JSON.stringify({ format: MANIFEST_FORMAT, data_release: "r2", tiles: { compatible: [], current: null, assets: null, mask: null },
    basemap: null, files: { core: { url: "r2/c", bytes: 30 * 1024 * 1024, sha256: "r2", format: "core/1" } }, regulations: { valid_until: null, versions: null }, ...over });
  const app = (version: string) => resolveAppVersion({ version });
  /** One start of the app: its state once it settled. */
  const start = async (store: UpdateStore, o: { body: string | null; mobile?: boolean; version?: string; inUse?: Held; stage?: () => Promise<StageOutcome> }) => {
    const line = origin(o.body === null ? {} : { [M]: o.body });
    if (o.body === null) line.set("offline");
    const s = createUpdateService({ feeds: [], store, fetch: line.fetch, appVersion: app(o.version ?? "1.0.0"),
      network: { online: () => true, metered: () => !!o.mobile, expensive: () => !!o.mobile },
      release: { manifestUrl: M, held: () => o.inUse ?? held, system: () => true, stage: o.stage ?? (() => new Promise<StageOutcome>(() => {})) } });
    s.start();
    await flush(); await flush();
    return { s, line, r: s.snapshot().release! };
  };

  it("one waiting for Wi-Fi, or closed while it downloaded, waits for Wi-Fi", async () => {
    for (const mobile of [true, false]) {
      const store = memStore();
      const day1 = await start(store, { body: next(), mobile });
      expect(day1.r.phase).toBe(mobile ? "waiting-wifi" : "downloading");
      day1.s.stop();
      for (let again = 0; again < 2; again++) {
        const river = await start(store, { body: null });
        expect(river.r).toMatchObject({ phase: "waiting-wifi", target: "r2", newest: false, queued: true, offline: true, progress: { bytes: 0, of: 30 * 1024 * 1024 } });
        river.s.stop();
      }
    }
  });

  it("one that asks for a newer app says so, until the app is updated", async () => {
    const store = memStore();
    (await start(store, { body: next({ minAppVersion: "2.0.0" }) })).s.stop();
    const river = await start(store, { body: null });
    expect(river.r).toMatchObject({ phase: "app-too-old", target: "r2", needsApp: "2.0.0", newest: false });
    river.s.stop();
    const updated = await start(store, { body: null, version: "2.0.0" });
    expect(updated.r).toMatchObject({ phase: "current", newest: false });
    updated.s.stop();
  });

  it("one whose download failed is still newer, and never said to wait for Wi-Fi", async () => {
    const store = memStore(), quiet: unknown[] = [];
    setFailureSink((e) => { quiet.push(e); });
    try { (await start(store, { body: next(), stage: async () => { throw new Error("no room"); } })).s.stop(); } finally { setFailureSink(null); }
    expect(quiet).toHaveLength(1);
    const river = await start(store, { body: null });
    expect(river.r).toMatchObject({ phase: "current", newest: false });
    river.s.stop();
  });

  it("it is gone once that release is in use, or the server takes it back; a kept state of another shape is dropped", async () => {
    const store = memStore();
    (await start(store, { body: next(), mobile: true })).s.stop();
    const kept = store.text!;
    const river = await start(store, { body: null, inUse: { ...held, release: "r2", files: { core: "r2" } } });
    expect([river.r.phase, river.r.newest, store.text!.includes("newer")]).toEqual(["current", undefined, false]);
    river.s.stop();
    store.text = kept;
    const back = await start(store, { body: next({ data_release: "r1", files: { core: { url: "r1/c", bytes: 1, sha256: "r1", format: "core/1" } } }) });
    expect([back.r.phase, back.r.newest, store.text!.includes("newer")]).toEqual(["current", true, false]);
    back.s.stop();
    store.text = JSON.stringify({ v: 1, seen: {}, at: {}, newer: { set: "r2", phase: "ready" } });
    const odd = await start(store, { body: null });
    expect([odd.r.phase, odd.r.newest]).toEqual(["current", undefined]);
    odd.s.stop();
  });

  it("Download now on it reads the server's list first, then downloads", async () => {
    const store = memStore();
    (await start(store, { body: next(), mobile: true })).s.stop();
    const river = await start(store, { body: null, mobile: true });
    river.line.files.set(M, next());
    river.line.set(null);
    river.s.allowMetered(true);
    await flush(); await flush();
    expect(river.s.snapshot().release).toMatchObject({ phase: "downloading", target: "r2" });
    river.s.stop();
  });
});
