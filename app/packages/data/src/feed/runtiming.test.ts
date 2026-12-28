import { gzipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { sha256Hex } from "../sha256";
import { httpRunTiming, type RunTimingStore } from "./runtiming";

const enc = new TextEncoder();
const runs = enc.encode(JSON.stringify({ format: "runtiming-runs/1", slots: ["Steelhead"], default: 0,
  relations: ["spawning", "passage", "observed"], relation_words: {}, sources: {}, runs: [
    { id: "psf:1", src: "psf", sp: "Steelhead", slot: 0, name: "X", months: 1, pentads: "1".padStart(19, "0") }] }));
const paintOf = (runsSha: string) => enc.encode(JSON.stringify({ format: "runtiming-paint/1", section_handles: "h",
  tile_version: null, runs_sha256: runsSha, profiles: [{ r: [0], s: 1, m: [[0, 1, 0]] }], sid: [7], p: [0], km: [0] }));
const paint = paintOf(sha256Hex(runs));
const index = { format: "runtiming-index/1", built_at: "t", section_handles: "h", tile_version: null, sources: {},
  files: { runs: { url: "runs-a.json.gz", bytes: runs.length, sha256: sha256Hex(runs) },
           paint: { url: "paint-b.json.gz", bytes: paint.length, sha256: sha256Hex(paint) } } };

function memStore(): RunTimingStore & { text: string | null } {
  const s = { text: null as string | null, async read() { return s.text; }, async write(t: string) { s.text = t; } };
  return s;
}
const serve = (files: Record<string, Uint8Array | string>, calls: string[] = []) => (async (url: string) => {
  const name = String(url).split("/").pop()!;
  calls.push(name);
  const f = files[name];
  if (f === undefined) return new Response("no", { status: 404 });
  return new Response(typeof f === "string" ? f : new Blob([f as BlobPart]));
}) as unknown as typeof fetch;

describe("httpRunTiming", () => {
  it("fetches the index and its two files verified, and keeps the capture", async () => {
    const store = memStore();
    const got = await httpRunTiming("https://o/runtiming", store, serve({ "index.json": JSON.stringify(index),
      "runs-a.json.gz": runs, "paint-b.json.gz": paint })).latest();
    expect(got?.from).toBe("live");
    expect(got?.facts.state(7, [0], 0)).toBe("spawn");
    expect(store.text).not.toBeNull();
  });

  it("(T1584) a capture that cannot be kept is logged and reported; the live answer stands", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const failing: RunTimingStore = { read: async () => null, write: async () => { throw new Error("disk full"); } };
      const live = await httpRunTiming("o", failing, serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                                              "paint-b.json.gz": paint })).latest();
      expect(live?.from).toBe("live");
      await new Promise((r) => setTimeout(r, 0));
      expect(got.map(String)).toEqual(["Error: disk full"]);
      expect(warn).toHaveBeenCalled();
    } finally { undo(); warn.mockRestore(); }
  });

  it("(T1762) read while the phone's clock was ahead, then put right: asked again at once", async () => {
    const calls: string[] = [], files = serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs, "paint-b.json.gz": paint }, calls);
    let t = 1_000;
    const f = httpRunTiming("o", memStore(), files, { ttlMs: 10, now: () => t });
    await f.latest();
    t = 500;
    await f.latest();
    await f.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(2);
  });

  it("(T1013) the answer does not wait for the capture's write; the capture still lands", async () => {
    let finish: () => void = () => {};
    const written: string[] = [];
    const slow: RunTimingStore = { read: async () => null,
      write: (t) => new Promise<void>((ok) => { finish = () => { written.push(t); ok(); }; }) };
    const got = await httpRunTiming("o", slow, serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                                      "paint-b.json.gz": paint })).latest();
    expect(got?.from).toBe("live");                 // answered while the write is still going
    expect(written).toEqual([]);
    finish();
    await Promise.resolve();
    expect(written).toHaveLength(1);
  });

  it("offline, the last capture answers; an unchanged index fetches no file again", async () => {
    const store = memStore();
    await httpRunTiming("o", store, serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                            "paint-b.json.gz": paint })).latest();
    const off = await httpRunTiming("o", store, serve({})).latest();
    expect(off?.from).toBe("capture");
    expect(off?.facts.has(7)).toBe(true);
    const calls: string[] = [];
    await httpRunTiming("o", store, serve({ "index.json": JSON.stringify(index) }, calls)).latest();
    expect(calls).toEqual(["index.json"]);
  });

  it("a file whose bytes are not the index's is refused: nothing, or the capture", async () => {
    const bad = await httpRunTiming("o", memStore(), serve({ "index.json": JSON.stringify(index),
      "runs-a.json.gz": runs, "paint-b.json.gz": paintOf("x") })).latest();
    expect(bad).toBeNull();
  });

  it("(T552 item 5) a null answer is not held: back online, the next ask fills", async () => {
    const files: Record<string, Uint8Array | string> = {};
    const src = httpRunTiming("o", memStore(), serve(files));
    expect(await src.latest()).toBeNull();
    Object.assign(files, { "index.json": JSON.stringify(index), "runs-a.json.gz": runs, "paint-b.json.gz": paint });
    expect((await src.latest())?.from).toBe("live");
  });

  it("(T552 item 5) asked again after the TTL, not before", async () => {
    let t = 0;
    const calls: string[] = [];
    const src = httpRunTiming("o", memStore(), serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
      "paint-b.json.gz": paint }, calls), { ttlMs: 1000, now: () => t });
    await src.latest();
    t = 999;
    await src.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(1);
    t = 1001;
    await src.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(2);
  });

  it("(T552 item 6) a capture of the device's own atlas is never overwritten by a set bound to another", async () => {
    const store = memStore();
    await httpRunTiming("o", store, serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                            "paint-b.json.gz": paint })).latest();
    const kept = store.text;
    const paint2 = enc.encode(new TextDecoder().decode(paint).replace('"section_handles":"h"', '"section_handles":"h2"'));
    const index2 = { ...index, section_handles: "h2",
      files: { ...index.files, paint: { url: "paint-c.json.gz", bytes: paint2.length, sha256: sha256Hex(paint2) } } };
    const newer = { "index.json": JSON.stringify(index2), "runs-a.json.gz": runs, "paint-c.json.gz": paint2 };
    const calls: string[] = [];
    const onOld = await httpRunTiming("o", store, serve(newer, calls), { handles: () => "h" }).latest();
    expect(onOld?.from).toBe("capture");
    expect(onOld?.facts.handles).toBe("h");
    expect(store.text).toBe(kept);
    expect(calls).toEqual(["index.json"]);
    // the device has taken the new release: the new set is read and kept
    const onNew = await httpRunTiming("o", store, serve(newer), { handles: () => "h2" }).latest();
    expect(onNew?.from).toBe("live");
    expect(onNew?.facts.handles).toBe("h2");
    expect(store.text).not.toBe(kept);
  });

  it("(T552 item 5) the hour's hold is for the atlas it read: the device taking another release asks again at once", async () => {
    const calls: string[] = [];
    let mine = "h";
    const src = httpRunTiming("o", memStore(), serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                                       "paint-b.json.gz": paint }, calls), { handles: () => mine, ttlMs: 3_600_000 });
    await src.latest();
    await src.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(1);
    mine = "h2";
    await src.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(2);
  });

  it("(T552 item 5) the asker's handles win over a late parent: the new atlas is read, not the held old one", async () => {
    const store = memStore();
    await httpRunTiming("o", store, serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs, "paint-b.json.gz": paint })).latest();
    const paint2 = enc.encode(new TextDecoder().decode(paint).replace('"section_handles":"h"', '"section_handles":"h2"'));
    const index2 = { ...index, section_handles: "h2",
      files: { ...index.files, paint: { url: "paint-c.json.gz", bytes: paint2.length, sha256: sha256Hex(paint2) } } };
    const newer = { "index.json": JSON.stringify(index2), "runs-a.json.gz": runs, "paint-c.json.gz": paint2 };
    // the source's own `handles` still says the old atlas (the parent's effect has not run yet); the asker says the new one
    const src = httpRunTiming("o", store, serve(newer), { handles: () => "h", ttlMs: 3_600_000 });
    expect((await src.latest({ handles: "h" }))?.facts.handles).toBe("h");
    expect((await src.latest({ handles: "h2" }))?.facts.handles).toBe("h2");
  });

  it("(T552 item 5) a sync that found something new (`fresh`) asks again inside the hour, on an unchanged atlas too", async () => {
    const calls: string[] = [];
    const src = httpRunTiming("o", memStore(), serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs,
                                                       "paint-b.json.gz": paint }, calls), { ttlMs: 3_600_000 });
    await src.latest();
    await src.latest();
    expect(calls.filter((c) => c === "index.json")).toHaveLength(1);
    await src.latest({ fresh: true });
    expect(calls.filter((c) => c === "index.json")).toHaveLength(2);
  });

  it("(T733 review) a fresh re-read of an UNCHANGED feed answers the same object (nothing moves on the map); a moved feed a new one", async () => {
    const files: Record<string, Uint8Array | string> = { "index.json": JSON.stringify(index), "runs-a.json.gz": runs, "paint-b.json.gz": paint };
    const src = httpRunTiming("o", memStore(), serve(files), { ttlMs: 3_600_000 });
    const first = await src.latest();
    expect(first?.from).toBe("live");
    expect(await src.latest({ fresh: true })).toBe(first);
    // the feed moved (a new build of the same files is a new index): the re-read answers the new set
    files["index.json"] = JSON.stringify({ ...index, built_at: "t2", files: { ...index.files, runs: { ...index.files.runs, url: "runs-c.json.gz" } } });
    files["runs-c.json.gz"] = runs;
    const moved = await src.latest({ fresh: true });
    expect(moved).not.toBe(first);
    expect(moved?.from).toBe("live");
  });

  it("(T733 review) a re-read with an answer in memory never reads the few-MB capture back (it held the JS thread); offline it answers as captured", async () => {
    const store = memStore();
    let reads = 0;
    const read = store.read.bind(store);
    store.read = async () => { reads += 1; return read(); };
    let online = true;
    const files = serve({ "index.json": JSON.stringify(index), "runs-a.json.gz": runs, "paint-b.json.gz": paint });
    const src = httpRunTiming("o", store, (async (u: string) => { if (!online) throw new TypeError("offline"); return files(u); }) as typeof fetch,
                              { ttlMs: 3_600_000 });
    const first = await src.latest();
    expect(reads).toBe(1);                                               // the first read: no answer in memory yet
    expect(await src.latest({ fresh: true })).toBe(first);
    online = false;
    const off = await src.latest({ fresh: true });
    expect(reads).toBe(1);
    expect(off?.from).toBe("capture");
    expect(off?.facts).toBe(first?.facts);
  });
});

/**
 * (T1955, Dawson 2026-12-25, isbug-r60-weak-6: "The map loads slowly, but it loads.") A line of 200 kbit/s: each file came for longer than the 30
 * seconds the whole request had, was cut, and was asked for from the start.
 */
describe("the run timing on a slow line", () => {
  // as large as the real ones, whose time limit is by their size
  const bigRuns = enc.encode(JSON.stringify({ ...JSON.parse(new TextDecoder().decode(runs)), pad: "x".repeat(1_400_000) }));
  const bigPaint = enc.encode(JSON.stringify({ ...JSON.parse(new TextDecoder().decode(paintOf(sha256Hex(bigRuns)))), pad: "y".repeat(1_400_000) }));
  const big = { ...index, files: { runs: { url: "runs-a.json.gz", bytes: bigRuns.length, sha256: sha256Hex(bigRuns) },
                                   paint: { url: "paint-b.json.gz", bytes: bigPaint.length, sha256: sha256Hex(bigPaint) } } };
  const HEAD = JSON.stringify(big), stored = { runs: gzipSync(bigRuns), paint: gzipSync(bigPaint) };
  /** both files stored gzipped, sent in ten pieces `gapMs` apart; `cutAt`: the first answer of each stops there, with an error */
  const slow = (gapMs: number, cutAt?: number) => {
    const asked: (string | null)[] = [];
    const seen = new Set<string>();
    const f = (async (url: string, init?: RequestInit) => {
      const name = String(url).split("/").pop()!;
      if (name === "index.json") return new Response(HEAD);
      const whole = stored[name.startsWith("runs") ? "runs" : "paint"];
      const range = new Headers(init?.headers).get("Range");
      asked.push(range);
      const from = range ? Number(/bytes=(\d+)-/.exec(range)![1]) : 0;
      const cut = cutAt !== undefined && !seen.has(name) ? cutAt : whole.length;
      seen.add(name);
      const piece = Math.ceil(whole.length / 10);
      let at = from;
      return new Response(new ReadableStream<Uint8Array>({ async pull(c) {
        await new Promise((r) => setTimeout(r, gapMs));
        if (at >= cut) { if (cut < whole.length) c.error(new Error("dropped")); else c.close(); return; }
        const to = Math.min(cut, at + piece);
        c.enqueue(whole.slice(at, to)); at = to;
      } }), { status: from ? 206 : 200 });
    }) as unknown as typeof fetch;
    return { f, asked };
  };
  const until = async <T,>(p: Promise<T>, ms: number): Promise<T | "waiting"> => {
    const got: { v: T }[] = [];
    void p.then((v) => { got.push({ v }); });
    for (let t = 0; t < ms && !got.length; t += 500) await vi.advanceTimersByTimeAsync(500);
    return got.length ? got[0]!.v : "waiting";
  };
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("comes whole after 60 seconds, each file asked for once", async () => {
    const { f, asked } = slow(6_000);
    const got = await until(httpRunTiming("o", memStore(), f).latest(), 100_000);
    expect(got).toMatchObject({ from: "live" });
    expect(asked).toEqual([null, null]);
  });
  it("goes on from where the line dropped", async () => {
    const { f, asked } = slow(100, 40);
    expect(await until(httpRunTiming("o", memStore(), f, { sleep: async () => {} }).latest(), 100_000)).toMatchObject({ from: "live" });
    expect(asked).toEqual([null, null, "bytes=40-", "bytes=40-"]);
  });
  const older = { ...index, files: { ...index.files, runs: { ...index.files.runs, url: "runs-old.json.gz" } } };
  const keptOlder = () => {
    const store = memStore();
    store.text = JSON.stringify({ index: older, runs: JSON.parse(new TextDecoder().decode(runs)), paint: JSON.parse(new TextDecoder().decode(paint)) });
    return store;
  };
  it("(T2002) a phone with an older set shows that after 3 seconds; the new one comes behind it and is held", async () => {
    const { f, asked } = slow(6_000);
    const s = httpRunTiming("o", keptOlder(), f);
    const t = Date.now();
    const first = await until(s.latest(), 100_000);
    expect([first, Date.now() - t <= 3_500]).toEqual([expect.objectContaining({ from: "capture" }), true]);
    // asked again meanwhile (a sync found something): the same answer, and nothing more goes down the slow line
    expect([await until(s.latest({ fresh: true }), 1_000), asked.length]).toEqual([first, 2]);
    const next = await until((first as { coming: Promise<unknown> }).coming, 100_000);
    expect([next, await until(s.latest(), 1_000) === next, asked.length]).toEqual([expect.objectContaining({ from: "live" }), true, 2]);
  });
  it("(T2002) an older set of another atlas than the device draws is not shown early: it paints nothing", async () => {
    const s = httpRunTiming("o", keptOlder(), slow(6_000).f);
    expect(await until(s.latest({ handles: "another" }), 30_000)).toBe("waiting");
  });
  it("(T2002) the index itself never answers: the saved set after 3 seconds", async () => {
    const s = httpRunTiming("o", keptOlder(), (() => new Promise(() => {})) as unknown as typeof fetch);
    expect(await until(s.latest(), 3_500)).toMatchObject({ from: "capture" });
  });
});
