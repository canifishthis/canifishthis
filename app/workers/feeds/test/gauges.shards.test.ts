// T1337: the gauge run writes its station files into 16 shard objects, not one object per station (R2 bills a write per
// object). The shard layout (gauges/shards.ts), the conflict rule, the one-off migration from the per-station objects, the run's
// Class A count, and that what the data worker serves for a station URL is the very text the run made.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAUGE_SHARDS, shardKey, shardKeyOfStation, shardOfStation } from "../../../packages/core/src/gaugeShards";
import { meteredStore, newMeter, r2Store, type R2BucketLike } from "../src/io";
import { runGauges } from "../src/gauges/publish";
import { allStationTexts, StationShards } from "../src/gauges/shards";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";
// @ts-expect-error — a plain-JS worker module
import dataWorker from "../../../../deploy/staging/data-worker.js";

const FIX = join(__dirname, "fixtures/gauges");

/** an R2 bucket in memory: etags that change with every write, `onlyIf` honoured, the reads and writes counted */
function bucket() {
  const data = new Map<string, { text: string; etag: string }>();
  let n = 0;
  const calls = { get: 0, put: 0 };
  const b: R2BucketLike & { data: typeof data; calls: typeof calls; beforePut?: (key: string) => void } = {
    data, calls,
    async get(key) { calls.get++; const o = data.get(key); return o ? { text: async () => o.text, etag: o.etag } : null; },
    async head(key) { return data.get(key) ?? null; },
    async put(key, body, opts) {
      calls.put++;
      b.beforePut?.(key);
      if (opts?.onlyIf && "etagMatches" in opts.onlyIf && data.get(key)?.etag !== opts.onlyIf.etagMatches) return null;
      data.set(key, { text: body, etag: `"e${++n}"` });
      return {};
    },
    async delete(key) { for (const k of [key].flat()) data.delete(k); },
  };
  return b;
}
const st = (k: number) => `08MH${String(k).padStart(3, "0")}`;

describe("(T1337) the shard rule", () => {
  it("is stable, covers every shard, and keeps a station in one", () => {
    const ids = Array.from({ length: 438 }, (_, i) => `08${"ABCDEFGHJKLMN"[i % 13]}${"ABCDEFGHJKLMN"[(i * 7) % 13]}${String(i).padStart(3, "0")}`);
    const used = new Set(ids.map(shardOfStation));
    expect([...used].sort((a, b) => a - b)).toEqual(Array.from({ length: GAUGE_SHARDS }, (_, i) => i));
    expect(shardOfStation("08MF005")).toBe(shardOfStation("08MF005"));
    expect(shardKey(0)).toBe("shards/00.json");
    expect(shardKey(15)).toBe("shards/0f.json");
    // frozen: a change of this hash would put every station in another shard
    expect(["08MF005", "08MH001", "07EA004", "10DA001"].map(shardKeyOfStation)).toEqual(["shards/0d.json", "shards/03.json", "shards/02.json", "shards/0e.json"]);
  });
});

describe("(T1337) StationShards", () => {
  it("writes one object per shard a station changed in, sorted, and nothing for an unchanged file", async () => {
    const b = bucket();
    const feed = r2Store(b, "feeds/live/");
    const first = new StationShards(feed, { migrate: { stations: async () => [] } });
    for (let k = 0; k < 40; k++) await first.put(st(k), JSON.stringify({ station: st(k), v: 1 }));
    const written = await first.flush();
    expect(written).toBe(new Set(Array.from({ length: 40 }, (_, k) => shardOfStation(st(k)))).size);
    expect(b.calls.put).toBe(written);
    for (const key of b.data.keys()) expect(key).toMatch(/^feeds\/live\/shards\/[0-9a-f]{2}\.json$/);
    const body = JSON.parse(b.data.get(`feeds/live/${shardKeyOfStation(st(3))}`)!.text);
    expect(Object.keys(body)).toEqual(Object.keys(body).sort());
    // a run whose files are what is stored writes nothing
    b.calls.put = 0;
    const again = new StationShards(feed);
    for (let k = 0; k < 40; k++) await again.put(st(k), JSON.stringify({ station: st(k), v: 1 }));
    expect(await again.flush()).toBe(0);
    expect(b.calls.put).toBe(0);
    // one changed station writes its shard alone, and keeps the rest of it
    const one = new StationShards(feed);
    await one.put(st(3), JSON.stringify({ station: st(3), v: 2 }));
    expect(await one.flush()).toBe(1);
    expect(await readStation(feed, st(3))).toBe(JSON.stringify({ station: st(3), v: 2 }));
    for (let k = 0; k < 40; k++) if (k !== 3) expect(await readStation(feed, st(k))).toBe(JSON.stringify({ station: st(k), v: 1 }));
  });

  it("two runs that overlap keep each other's stations (the loser lays its own over the winner's shard)", async () => {
    const b = bucket();
    const feed = r2Store(b, "feeds/live/");
    const ids = Array.from({ length: 60 }, (_, k) => st(k));
    const shard = shardOfStation(ids[0]!);
    const same = ids.filter((id) => shardOfStation(id) === shard);
    expect(same.length).toBeGreaterThan(2);
    const seed = new StationShards(feed, { migrate: { stations: async () => [] } });
    for (const id of same) await seed.put(id, JSON.stringify({ id, v: 0 }));
    await seed.flush();
    const a = new StationShards(feed), c = new StationShards(feed);
    await a.put(same[0]!, JSON.stringify({ id: same[0], v: "a" }));
    await c.put(same[1]!, JSON.stringify({ id: same[1], v: "c" }));
    // both read the shard before either wrote: the second write meets a changed etag
    expect(await a.flush()).toBe(1);
    expect(await c.flush()).toBe(1);
    expect(JSON.parse((await readStation(feed, same[0]!))!).v).toBe("a");
    expect(JSON.parse((await readStation(feed, same[1]!))!).v).toBe("c");
    for (const id of same.slice(2)) expect(JSON.parse((await readStation(feed, id))!).v).toBe(0);
  });

  it("a shard changed under a run twice FAILS the run, naming the key", async () => {
    const b = bucket();
    const feed = r2Store(b, "feeds/live/");
    const seed = new StationShards(feed, { migrate: { stations: async () => [] } });
    await seed.put(st(1), "{}");
    await seed.flush();
    const run = new StationShards(feed);
    await run.put(st(1), '{"x":1}');
    let n = 0;
    b.beforePut = (key) => { if (key.endsWith(".json")) b.data.set(key, { text: b.data.get(key)!.text, etag: `"other${++n}"` }); };
    await expect(run.flush()).rejects.toThrow(/shards\/..\.json was changed by another job twice/);
  });

  it("the one-off migration builds a missing shard from the per-station objects, loudly; without it a missing shard is an error", async () => {
    const b = bucket();
    const feed = r2Store(b, "feeds/live/");
    const ids = Array.from({ length: 30 }, (_, k) => st(k));
    for (const id of ids) b.data.set(`feeds/live/${id}.json`, { text: JSON.stringify({ id, daily: [[id]] }), etag: `"o${id}"` });
    const lines: string[] = [];
    const run = new StationShards(feed, { migrate: { stations: async () => ids }, log: (s) => lines.push(s) });
    expect(JSON.parse((await run.station(ids[4]!))!).daily).toEqual([[ids[4]]]);
    await run.put(ids[5]!, JSON.stringify({ id: ids[5], daily: "new" }));
    await run.flush();
    expect(lines.join("\n")).toMatch(/did not exist: built from \d+ per-station file\(s\)/);
    // every station the old objects held is in the shards afterwards, the changed one changed
    for (const id of ids) expect(JSON.parse((await readStation(feed, id))!).daily).toEqual(id === ids[5] ? "new" : [[id]]);
    // a station nobody holds is null, never an empty file
    expect(await new StationShards(feed).station("08MH039")).toBeNull();
    // read mode, no shard: an error naming it
    await expect(new StationShards(r2Store(bucket(), "feeds/live/")).station(ids[0]!)).rejects.toThrow(/shards\/..\.json does not exist/);
  });

  it("a shard that does not read FAILS, never reads as empty", async () => {
    const b = bucket();
    b.data.set(`feeds/live/${shardKeyOfStation(st(1))}`, { text: "{not json", etag: '"x"' });
    await expect(new StationShards(r2Store(b, "feeds/live/")).station(st(1))).rejects.toThrow(/is stored but does not parse/);
    b.data.set(`feeds/live/${shardKeyOfStation(st(1))}`, { text: '{"08MH001":5}', etag: '"x"' });
    await expect(new StationShards(r2Store(b, "feeds/live/")).station(st(1))).rejects.toThrow(/is not a text/);
  });
});

describe("(T1337) a gauge run on the recording", () => {
  const rec = loadRecording(FIX);
  function seeded() {
    const dir = mkdtempSync(join(tmpdir(), "gauges-shards-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    return dir;
  }
  const roster = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8"));

  it("writes the shards and the small files only: Class A under 30, and under 17 for the station files", async () => {
    const dir = seeded();
    const m = newMeter();
    const seedFiles = dirStore(join(dir, "feed"));
    const priv = dirStore(join(dir, "priv"));
    const puts: string[] = [];
    const feed = meteredStore({ ...seedFiles, put: async (k: string, bd: string) => (puts.push(k), seedFiles.put(k, bd)) }, m);
    const s = await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: meteredStore(priv, m), now: new Date(rec.now), roster, sleep: async () => {}, changeAware: false, meter: m });
    expect(s.stationFiles.length).toBeGreaterThan(15);
    const shardPuts = puts.filter((k) => k.startsWith("shards/"));
    expect(shardPuts.length).toBe(s.shardsWritten);
    expect(shardPuts.length).toBeLessThanOrEqual(GAUGE_SHARDS);
    expect(puts.filter((k) => /^\d\d[A-Z]{2}\d{3}\.json$/.test(k))).toEqual([]);      // no per-station object any more
    expect(m.r2ClassA).toBeLessThan(30);
  });

  it("serves, for each station URL, exactly the text the run made (the data worker slices the shard)", async () => {
    const dir = seeded();
    const feed = dirStore(join(dir, "feed"));
    const s = await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now: new Date(rec.now), roster, sleep: async () => {}, changeAware: false });
    const files = await allStationTexts(feed);
    expect([...files.keys()].map((k) => k.replace(/\.json$/, "")).sort()).toEqual(s.stationFiles);
    const env = { BUCKET: {
      async get(key: string) { const t = await feed.get(key.replace(/^feeds\/live\//, "")); return t === null ? null : { text: async () => t }; },
      async head() { return null; },
    } };
    for (const [key, text] of files) {
      const r = await dataWorker.fetch(new Request(`https://data.example/feeds/live/${key}`), env) as Response;
      expect(r.status, key).toBe(200);
      expect(await r.text(), key).toBe(text);
      expect(JSON.parse(text).station).toBe(key.replace(/\.json$/, ""));
    }
  });

  it("a second run with every source unchanged writes no shard", async () => {
    const dir = seeded();
    const base = fixtureFetch(rec).fetch;
    const etags: typeof base = async (url, init) => {
      const h = (init?.headers ?? {}) as Record<string, string>;
      if (h["If-None-Match"] === '"e1"') return new Response(null, { status: 304 });
      const r = await base(url, init);
      const out = new Response(await r.arrayBuffer(), { status: r.status, headers: { etag: '"e1"' } });
      return out;
    };
    const feed = dirStore(join(dir, "feed")), priv = dirStore(join(dir, "priv"));
    const first = await runGauges({ fetch: etags, feed, priv, now: new Date(rec.now), roster, sleep: async () => {} });
    expect(first.shardsWritten).toBeGreaterThan(0);
    const second = await runGauges({ fetch: etags, feed, priv, now: new Date(rec.now), roster, sleep: async () => {} });
    expect(second.stationFiles).toEqual([]);
    expect(second.shardsWritten).toBe(0);
  });
});

