// T242: POST /crash and GET /crashes — one object per error kind (repeats and other versions fold into it), no IP /
// User-Agent stored, per-IP limits, malformed / oversized / unknown-key payloads refused, the digest tells a new kind once.
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { compose } from "../src/events";
import { classifyCrash, classifyKind, crashEvent, crashEvents, crashHash, handleCrash, listCrashes, listCrashesCounted, parseClasses, purgeCrashes, validateCrash, CRASH_PER_DAY, CRASH_TEST_PER_DAY, KIND_VERSIONS } from "../src/crashes";
import type { R2BucketLike } from "../src/io";

/** (T431) the required secret (a worker without it answers 503) */
const SALT = "test-salt";

class MemBucket implements R2BucketLike {
  m = new Map<string, string>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => v }; }
  async put(k: string, b: string) { this.m.set(k, b); }
  async delete(k: string | string[]) { for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) {
    return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort().map((key) => ({ key })), truncated: false };
  }
}
const crash = (over: Record<string, unknown> = {}) => ({
  format: "crash/1", created: "2026-10-29T20:00:00.000Z", kind: "js", fatal: true, route: "water",
  app: "0.1.0+12", env: "staging", platform: "android 35", release: "r-0fa7927b16e5",
  name: "TypeError", message: "undefined is not an object (evaluating 'x.items')",
  stack: "TypeError: boom\n    at render (address at index.android.bundle:1:123456)\n    at Shell (address at index.android.bundle:1:99)", ...over,
});
const post = (body: unknown, ip = "203.0.113.5") =>
  new Request("https://w.example/crash", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
                                           headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, "User-Agent": "UA/1" } });
const at = (s: string) => new Date(s);

describe("POST /crash (T242)", () => {
  it("(T431) without REPORT_SALT: 503, nothing stored (the per-IP key never hashes with a constant)", async () => {
    const BUCKET = new MemBucket();
    const r = await handleCrash(post(crash()), { BUCKET }, at("2026-10-29T20:00:05Z"));
    expect(r.status).toBe(503);
    expect([...BUCKET.m.keys()]).toEqual([]);
  });

  it("stores one object per kind with no IP or user agent; a repeat and a new version fold into it", async () => {
    const BUCKET = new MemBucket();
    const r = await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:05Z"));
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true });
    const keys = [...BUCKET.m.keys()].filter((k) => !k.includes("/limits/"));
    expect(keys).toHaveLength(1);
    const stored = JSON.parse(BUCKET.m.get(keys[0]!)!);
    expect(stored).toMatchObject({ format: "crash-kind/1", count: 1, first: "2026-10-29T20:00:05.000Z", versions: { "0.1.0+12": 1 } });
    expect(JSON.stringify(stored)).not.toMatch(/203\.0\.113|UA\/1/);
    // the same error from another build (line/column moved) and another person: the same kind
    const r2 = await handleCrash(post(crash({ app: "0.1.0+13", stack: crash().stack.replace("123456", "654321") }), "198.51.100.9"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-30T09:00:00Z"));
    expect(r2.status).toBe(201);
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("/limits/"))).toEqual(keys);
    expect(JSON.parse(BUCKET.m.get(keys[0]!)!)).toMatchObject({ count: 2, first: "2026-10-29T20:00:05.000Z", last: "2026-10-30T09:00:00.000Z",
                                                                versions: { "0.1.0+12": 1, "0.1.0+13": 1 } });
  });

  it("(T1699) phones that report one crash in the same moment each count", async () => {
    let n = 0;
    const tags = new Map<string, string>();
    class Versioned extends MemBucket {
      /** the first 20 reads of the kind all come before any write of it */
      waiting: (() => void)[] | null = [];
      override async get(k: string) {
        if (this.waiting && !k.includes("/limits/") && !this.m.has(k)) await new Promise<void>((go) => {
          this.waiting!.push(go);
          if (this.waiting!.length === 20) { const all = this.waiting!; this.waiting = null; all.forEach((f) => f()); }
        });
        return this.read(k);
      }
      async read(k: string) { const v = this.m.get(k), etag = tags.get(k); await Promise.resolve(); return v === undefined ? null : { text: async () => v, ...(etag ? { etag } : {}) }; }
      override async put(k: string, b: string, o?: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: "*" } }): Promise<any> {
        await Promise.resolve();
        if (o?.onlyIf && (o.onlyIf.etagDoesNotMatch ? this.m.has(k) : tags.get(k) !== o.onlyIf.etagMatches)) return null;
        this.m.set(k, b); tags.set(k, `e${++n}`);
        return {};
      }
    }
    const BUCKET = new Versioned(), t = at("2026-10-29T20:00:05Z");
    const send = (i: number) => handleCrash(post(crash({ app: `0.1.0+${i % 2}` }), `198.51.100.${i}`), { BUCKET, REPORT_SALT: SALT }, t);
    const many = async (from: number) => new Set((await Promise.all(Array.from({ length: 20 }, (_, i) => send(from + i)))).map((r) => r.status));
    expect(await many(0)).toEqual(new Set([201]));                 // a kind nobody had met: every one of the first 20 counts
    expect(await many(20)).toEqual(new Set([201]));
    const key = [...BUCKET.m.keys()].find((k) => !k.includes("/limits/"))!;
    expect(JSON.parse(BUCKET.m.get(key)!)).toMatchObject({ count: 40, versions: { "0.1.0+0": 20, "0.1.0+1": 20 } });
  });

  it("a different error is another kind", async () => {
    const a = await crashHash(crash());
    expect(await crashHash(crash({ name: "RangeError" }))).not.toBe(a);
    expect(await crashHash(crash({ message: "other thing" }))).not.toBe(a);
  });

  it("refuses a 2nd POST from one IP within the gap and the daily cap, but not another IP", async () => {
    const BUCKET = new MemBucket();
    expect((await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"))).status).toBe(201);
    expect((await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00.500Z"))).status).toBe(429);
    expect((await handleCrash(post(crash(), "198.51.100.9"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:01Z"))).status).toBe(201);
    let t = Date.parse("2026-10-29T21:00:00Z"), last = 201;
    for (let i = 0; i < CRASH_PER_DAY + 1; i++) { last = (await handleCrash(post(crash(), "192.0.2.1"), { BUCKET, REPORT_SALT: SALT }, new Date(t))).status; t += 1500; }
    expect(last).toBe(429);
  });

  it("refuses malformed, oversized, unknown-key, wrong-enum payloads and stores nothing", async () => {
    const BUCKET = new MemBucket();
    for (const [body, status] of [
      ["{not json", 400], [crash({ format: "crash/2" }), 400], [crash({ route: "Vedder River" }), 400], [crash({ extra: "x" }), 400],
      [crash({ lat: 49.1 }), 400], [crash({ stack: "x".repeat(2001) }), 400], [crash({ message: "m".repeat(201) }), 400],
      [crash({ fatal: "yes" }), 400], [crash({ name: " " }), 400], ["x".repeat(9000), 413],
    ] as const) {
      expect((await handleCrash(post(body, `10.0.0.${status + String(body).length % 200}`), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"))).status).toBe(status);
    }
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("/limits/"))).toEqual([]);
    expect(validateCrash(crash()).ok).toBe(true);
  });

  it("the worker routes it: OPTIONS 204, GET /crash 405, GET /crashes needs the token", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT, RUN_TOKEN: "tok" } as never;
    expect((await worker.fetch(new Request("https://w.example/crash", { method: "OPTIONS" }), env)).status).toBe(204);
    expect((await worker.fetch(new Request("https://w.example/crash"), env)).status).toBe(405);
    expect((await worker.fetch(new Request("https://w.example/crashes"), env)).status).toBe(403);
    await worker.fetch(post(crash()), env);
    const list = await worker.fetch(new Request("https://w.example/crashes?since=2000-01-01", { headers: { authorization: "Bearer tok" } }), env);
    expect(list.status).toBe(200);
    expect(((await list.json()) as { crashes: unknown[] }).crashes).toHaveLength(1);
  });

  it("the digest tells a new kind once, a known one never, and the line has no IP", async () => {
    const BUCKET = new MemBucket();
    await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"));
    const ev = await crashEvents(BUCKET, () => false, at("2026-10-29T21:00:00Z"), "2026-10-29T21:00:00Z");
    expect(ev).toHaveLength(1);
    expect(ev[0]!.kind).toBe("crash");
    expect(ev[0]!.text).not.toMatch(/203\.0\.113/);
    expect(await crashEvents(BUCKET, (k) => k === ev[0]!.key, at("2026-10-29T21:00:00Z"), "x")).toEqual([]);
    // (T558 item 6) a defect the outbox never told is told whenever the run comes back, not only within two days
    expect((await crashEvents(BUCKET, () => false, at("2026-11-05T21:00:00Z"), "x")).map((e) => e.key)).toEqual([ev[0]!.key]);
    const msgs = compose(ev, true);
    expect(msgs.length).toBeGreaterThan(0);
    expect(msgs[0]!.text).toMatch(/New app errors/);
  });

  it("the purge deletes kinds unseen for 90 days and keeps limits and recent kinds", async () => {
    const BUCKET = new MemBucket();
    await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-06-01T00:00:00Z"));
    await handleCrash(post(crash({ name: "RangeError" }), "198.51.100.9"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-20T00:00:00Z"));
    const r = await purgeCrashes(BUCKET, at("2026-10-29T00:00:00Z"));
    expect(r).toEqual({ ok: true, deleted: 1, failed: 0 });
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("/limits/"))).toHaveLength(1);
  });
});

describe("the test tag (T291)", () => {
  it("is honoured on staging only: stored apart, not in the digest, listed with ?test=1, purged after 7 days", async () => {
    const BUCKET = new MemBucket();
    await handleCrash(post(crash({ test: true })), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, at("2026-10-29T20:00:00Z"));
    expect([...BUCKET.m.keys()].filter((k) => k.startsWith("private/crashes-test/"))).toHaveLength(1);
    expect([...BUCKET.m.keys()].filter((k) => /^private\/crashes\/[0-9a-f]{16}/.test(k))).toEqual([]);
    expect(await crashEvents(BUCKET, () => false, at("2026-10-29T21:00:00Z"), "x")).toEqual([]);
    const env = { BUCKET, REPORT_SALT: SALT, RUN_TOKEN: "tok", FEEDS_ENV: "staging" } as never;
    const get = async (q: string) => ((await (await worker.fetch(new Request(`https://w.example/crashes?since=2000-01-01${q}`, { headers: { authorization: "Bearer tok" } }), env)).json()) as { crashes: { test?: boolean }[] }).crashes;
    expect(await get("")).toHaveLength(0);
    expect((await get("&test=1"))[0]!.test).toBe(true);
    expect((await purgeCrashes(BUCKET, at("2026-11-10T00:00:00Z"))).deleted).toBe(1);
  });
  it("a production worker (or none) ignores the tag: the kind is an ordinary one and the digest tells it", async () => {
    const BUCKET = new MemBucket();
    await handleCrash(post(crash({ test: true })), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "production" }, at("2026-10-29T20:00:00Z"));
    expect([...BUCKET.m.keys()].filter((k) => k.includes("crashes-test"))).toEqual([]);
    expect(await crashEvents(BUCKET, () => false, at("2026-10-29T21:00:00Z"), "x")).toHaveLength(1);
  });
});

// (iOS crash lane, 2026-11-15) the iPhone's exit record, as the 0.7.9 simulator build sent it (`exitPayload` of the Swift
// record: CRASH_NATIVE, SIGSEGV, foreground; the `--testbed` build tags it `test`). Every send in the T718 runs was answered
// 429 with a 45-byte body — exactly the per-address day limit's — and the one sent just after 00:00 UTC was taken (201).
const IOS_EXIT = {
  format: "crash/2", created: "2026-11-14T20:16:36.123Z", kind: "native", fatal: true, background: false,
  route: "other", water: null, view: null, part: null, whole: false, sheet: null, install: "0123456789abcdef",
  app: "0.7.9 (31)", env: "staging", platform: "ios 26.5", release: "r-f749475d0962",
  name: "NativeExit", message: "CRASH_NATIVE while foreground, 274 MB in use, status 11: SIGSEGV", stack: "", test: true,
};
describe("the iPhone's exit record (iOS crash lane)", () => {
  it("is taken: 201, stored apart as a test kind on staging", async () => {
    const BUCKET = new MemBucket();
    const r = await handleCrash(post(IOS_EXIT), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, at("2026-11-15T00:01:01Z"));
    expect([r.status, await r.json()]).toEqual([201, { ok: true }]);
    expect([...BUCKET.m.keys()].filter((k) => k.startsWith("private/crashes-test/"))).toHaveLength(1);
  });
  it("the refusal the simulator got is the per-address day limit: 429, body exactly 45 bytes", async () => {
    const BUCKET = new MemBucket();
    const untagged = { ...IOS_EXIT, test: undefined };
    let t = Date.parse("2026-11-14T17:00:00Z");
    for (let i = 0; i < CRASH_PER_DAY; i++) { await handleCrash(post(untagged), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, new Date(t)); t += 1500; }
    const r = await handleCrash(post(untagged), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, new Date(t));
    const body = await r.text();
    expect([r.status, body, new TextEncoder().encode(body).length]).toEqual([429, '{"ok":false,"error":"too many reports today"}', 45]);
    // a new UTC day takes it again
    expect((await handleCrash(post(untagged), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, at("2026-11-15T00:00:30Z"))).status).toBe(201);
  });
  it("a tool's crash (`test`, staging) counts against its own per-address day, so test beds never spend a real phone's 40", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" };
    let t = Date.parse("2026-11-14T17:00:00Z");
    const send = async (b: unknown) => { const s = (await handleCrash(post(b), env, new Date(t))).status; t += 1500; return s; };
    for (let i = 0; i < CRASH_PER_DAY; i++) expect(await send(IOS_EXIT)).toBe(201);
    expect(await send({ ...IOS_EXIT, test: undefined })).toBe(201);           // the same address's real report is still taken
    for (let i = CRASH_PER_DAY; i < CRASH_TEST_PER_DAY; i++) await send(IOS_EXIT);
    expect(await send(IOS_EXIT)).toBe(429);                                  // the tool's own day is bounded too
    // on production the tag is not honoured: one counter, as before
    const prod = { BUCKET: new MemBucket(), REPORT_SALT: SALT, FEEDS_ENV: "production" };
    for (let i = 0; i < CRASH_PER_DAY; i++) { await handleCrash(post(IOS_EXIT), prod, new Date(t)); t += 1500; }
    expect((await handleCrash(post(IOS_EXIT), prod, new Date(t))).status).toBe(429);
  });
});

// T352: crash/2 (the open water, its pane, the install id, `background`) beside crash/1; one hash across browsers; background
// OS kills out of the digest and the default list; env "local" answered and never stored.
const crash2 = (over: Record<string, unknown> = {}) => ({
  ...crash(), format: "crash/2", background: false, install: "0123456789abcdef",
  water: "356308001", view: "map", part: 2, whole: false, sheet: null, ...over,
});
const kinds = (b: MemBucket) => [...b.m.keys()].filter((k) => /^private\/crashes\/[0-9a-f]{16}\.json$/.test(k));

// T1164 (owner 2026-12-17 "Yes we should"): crash/3 is crash/2 and the screen whose boundary caught the error
const crash3 = (over: Record<string, unknown> = {}) => ({ ...crash2(), format: "crash/3", boundary: "key", ...over });

describe("crash/3 (T1164): the screen that caught it", () => {
  it("is taken with a boundary or null, and refused without one or with a screen the app has not", () => {
    expect(validateCrash(crash3()).ok).toBe(true);
    expect(validateCrash(crash3({ boundary: null })).ok).toBe(true);
    for (const [b, e] of [[crash3({ boundary: undefined }), "bad boundary"], [crash3({ boundary: "Vedder River" }), "bad boundary"],
                          [crash3({ extra: 1 }), "unknown extra"]] as const)
      expect(validateCrash(JSON.parse(JSON.stringify(b)))).toEqual({ ok: false, error: e });
  });

  it("a crash/2 kind met by a crash/3 takes its sample, and its digest line names the screen", async () => {
    const BUCKET = new MemBucket();
    expect((await handleCrash(post(crash2()), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"))).status).toBe(201);
    expect((await handleCrash(post(crash3(), "198.51.100.1"), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:01Z"))).status).toBe(201);
    expect(kinds(BUCKET)).toHaveLength(1);
    const k = JSON.parse(BUCKET.m.get(kinds(BUCKET)[0]!)!);
    expect(k).toMatchObject({ count: 2, sample: { boundary: "key" } });
    const line = crashEvent(k, "2026-11-03T11:00:00Z").text.split("\n").find((l) => l.startsWith("New error kind"));
    expect(line).toBe(`New error kind ${k.hash} (fatal): js error on the water screen (water 356308001, map view, part 2, caught by the key screen's boundary).`);
  });
});

describe("crash/2 (T352)", () => {
  it("is taken beside crash/1, each with exactly its own keys", async () => {
    expect(validateCrash(crash2()).ok).toBe(true);
    expect(validateCrash(crash2({ water: null, view: null, part: null, sheet: "search" })).ok).toBe(true);
    expect(validateCrash(crash()).ok).toBe(true);
    const bad: [Record<string, unknown>, string][] = [
      [crash({ install: "0123456789abcdef" }), "unknown install"],             // a crash/2 field on a crash/1
      [crash2({ extra: 1 }), "unknown extra"],
      [crash2({ format: "crash/4" }), "format must be one of crash/1, crash/2, crash/3"],
      [crash2({ boundary: "water" }), "unknown boundary"],                     // a crash/3 field on a crash/2
      [crash2({ install: "not-hex" }), "bad install"],
      [crash2({ install: undefined }), "bad install"],
      [crash2({ water: "Vedder River" }), "bad water"],
      [crash2({ view: "list" }), "bad view"],
      [crash2({ sheet: "layers" }), "bad sheet"],
      [crash2({ part: -1 }), "bad part"],
      [crash2({ section: 1 }), "unknown section"],
      [crash2({ background: "no" }), "bad background"],
      [crash2({ whole: undefined }), "bad whole"],
    ];
    for (const [b, e] of bad) expect(validateCrash(JSON.parse(JSON.stringify(b)))).toEqual({ ok: false, error: e });
  });

  it("stores the richer sample and counts distinct installs; crash/1 and crash/2 of one error are one kind", async () => {
    const BUCKET = new MemBucket();
    expect((await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"))).status).toBe(201);
    expect((await handleCrash(post(crash2(), "198.51.100.1"), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:01Z"))).status).toBe(201);
    expect((await handleCrash(post(crash2({ install: "fedcba9876543210" }), "198.51.100.2"), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:02Z"))).status).toBe(201);
    expect((await handleCrash(post(crash2(), "198.51.100.3"), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:03Z"))).status).toBe(201);
    expect(kinds(BUCKET)).toHaveLength(1);
    const k = JSON.parse(BUCKET.m.get(kinds(BUCKET)[0]!)!);
    expect(k).toMatchObject({ count: 4, installs: ["0123456789abcdef", "fedcba9876543210"] });
    expect(k.sample).toMatchObject({ water: "356308001", view: "map", part: 2, install: "0123456789abcdef" });
    expect(k.background).toBeUndefined();
    const ev = await crashEvents(BUCKET, () => false, at("2026-11-03T11:00:00Z"), "x");
    expect(ev[0]!.text).toMatch(/on the water screen \(water 356308001, map view, part 2\)/);
    expect(ev[0]!.text).toMatch(/installs: 2/);
  });

  it("hashes Chrome, Safari and Firefox stacks of one error alike (function names only)", async () => {
    const base = { name: "Error", message: "Requiring unknown module \"1234\"" };
    const chrome = "at importAll (entry-abc.js:1:2345)\nat Object.openHighlighted (entry-abc.js:1:999)\nat entry-abc.js:1:5\nat async run (entry-abc.js:2:1)";
    const safari = "importAll@entry-abc.js:1:2345\nopenHighlighted@entry-abc.js:1:999\n@entry-abc.js:1:5\nrun@entry-abc.js:2:1";
    const firefox = "importAll@entry-abc.js:1:2345\nopenHighlighted/<@entry-abc.js:1:999\nrun@entry-abc.js:2:1";
    const h = await crashHash({ ...base, stack: chrome });
    expect(await crashHash({ ...base, stack: safari })).toBe(h);
    expect(await crashHash({ ...base, stack: firefox })).toBe(h);
    expect(await crashHash({ ...base, stack: "at other (entry-abc.js:1:1)" })).not.toBe(h);
  });
});

describe("background OS kills (T352)", () => {
  it("crash/2 background: stored marked, never in the digest, listed only with ?background=1", async () => {
    const BUCKET = new MemBucket();
    const kill = crash2({ kind: "native", fatal: false, background: true, name: "NativeExit", stack: "", message: "LOW_MEMORY while background, 412 MB in use",
                          route: "other", water: null, view: null, part: null });
    expect((await handleCrash(post(kill), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"))).status).toBe(201);
    expect(JSON.parse(BUCKET.m.get(kinds(BUCKET)[0]!)!).background).toBe(true);
    expect(await crashEvents(BUCKET, () => false, at("2026-11-03T11:00:00Z"), "x")).toEqual([]);
    const env = { BUCKET, REPORT_SALT: SALT, RUN_TOKEN: "tok" } as never;
    const get = async (q: string) => ((await (await worker.fetch(new Request(`https://w.example/crashes?since=2000-01-01${q}`, { headers: { authorization: "Bearer tok" } }), env)).json()) as { crashes: unknown[] }).crashes;
    expect(await get("")).toHaveLength(0);
    expect(await get("&background=1")).toHaveLength(1);
  });
  it("a crash/1 (0.4.0) kill is read from its exit line; a foreground one stays a crash", async () => {
    const BUCKET = new MemBucket();
    const v1 = (message: string) => crash({ kind: "native", name: "NativeExit", stack: "", route: "other", message });
    await handleCrash(post(v1("SIGNALED while background, 300 MB in use, status 9")), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"));
    await handleCrash(post(v1("LOW_MEMORY while foreground, 900 MB in use"), "198.51.100.1"), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:01Z"));
    const ev = await crashEvents(BUCKET, () => false, at("2026-11-03T11:00:00Z"), "x");
    expect(ev).toHaveLength(1);
    expect(ev[0]!.title).toMatch(/LOW_MEMORY while foreground/);
  });
});

describe("env local (T352)", () => {
  it("is answered 202 and never stored, on staging and production alike (a test tag changes nothing)", async () => {
    for (const FEEDS_ENV of ["staging", "production"]) {
      const BUCKET = new MemBucket();
      for (const body of [crash({ env: "local" }), crash2({ env: "local" }), crash2({ env: "local", test: true })]) {
        const r = await handleCrash(post(body, `10.1.0.${Math.random() * 200 | 0}`), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV }, at("2026-11-03T10:00:00Z"));
        expect(r.status).toBe(202);
        expect(await r.json()).toEqual({ ok: true, stored: false });
      }
      expect([...BUCKET.m.keys()]).toEqual([]);
    }
  });
});

describe("(T595) a class on each kind: defect / network / expected", () => {
  it("classifies the kinds the worker has seen", () => {
    const c = (name: string, message: string) => classifyCrash({ name, message });
    expect(c("Error", "Failed to check for updates: Failed to bind to the service")).toBe("expected");
    expect(c("Error", "release r-d14bdb180f55 is not one this app reads")).toBe("expected");
    expect(c("Error", "SecurityException: Unsupported path /data/local/tmp/x.apk")).toBe("expected");
    expect(c("SecurityException", "Unsupported path /data/local/tmp/x.apk")).toBe("expected");
    expect(c("SecurityException", "Unsupported path /data/user/0/app/x")).toBe("defect");
    expect(c("BootError", "first run: the manifest could not be read (HTTP 504)")).toBe("network");
    expect(c("Error", "update: fetch failed: UnknownHostException")).toBe("network");
    expect(c("TypeError", "Failed to fetch")).toBe("network");
    expect(c("NoSuchFileException", "/data/user/0/x/water.sqlite.part")).toBe("defect");
    expect(c("TypeError", "undefined is not an object (evaluating 'x.items')")).toBe("defect");
    // (T1365) a cross-origin script's withheld error is a foreign script's; a real message that mentions it stays ours
    expect(c("Error", "Script error.")).toBe("expected");
    expect(c("Error", "Script error. in our code")).toBe("defect");
    // (T1365) a headless renderer with no real WebGL context (its own text says so): a crawler, not a defect; the same error in a real browser's stack is
    expect(classifyCrash({ name: "TypeError", message: "r.isContextLost is not a function", stack: "at r (<obscura:bootstrap>:1:1)" })).toBe("crawler");
    expect(classifyCrash({ name: "TypeError", message: "x is not a function", stack: "at f (<obscura:bootstrap>:3:9)" })).toBe("crawler");
    // the message alone is a real browser's fault too: a defect of ours until an obscura frame says otherwise
    expect(classifyCrash({ name: "TypeError", message: "x.isContextLost is not a function" })).toBe("defect");
    expect(classifyCrash({ name: "TypeError", message: "this.expression.evaluate is not a function", stack: "at updatePaintArray (app.js:1:1)" })).toBe("defect");
    // (T1005) the triage's additions: a browser with no WebGL and our own 429 are known states; three line failures
    // (T1010) a region page whose names file was replaced by a newer release
    expect(c("Error", "names file out of date (HTTP 404)")).toBe("expected");
    expect(c("Error", "names file 500")).toBe("defect");
    expect(c("Error", "gauge search file out of date (HTTP 404)")).toBe("expected");    // (T1121) the /gauges page older than its release
    expect(c("Error", "gauge search file format 2")).toBe("defect");
    expect(c("Error", "Failed to initialize WebGL")).toBe("expected");
    expect(c("UnknownError", "Database deleted by request of the user")).toBe("expected");    // (T1092) the browser cleared the site's data
    expect(c("UnknownError", "Database deleted by a bug in the app")).toBe("defect");          // (T1092) an unrelated message is still a defect
    expect(c("Error", "Location request failed due to unsatisfied device settings.")).toBe("expected");    // (T1093)
    expect(c("CodedError", "Location request failed due to unsatisfied device settings")).toBe("expected");
    expect(c("Error", "Location request failed due to unsatisfied device settings, then a crash in our code")).toBe("defect");   // anchored
    expect(c("MapUnavailable", "Failed to initialize WebGL")).toBe("expected");
    expect(c("Error", "an exit record was refused by the crash server: HTTP 429 (too many reports today)")).toBe("expected");
    expect(c("Error", "an exit record was refused by the crash server: HTTP 429 (too many new error kinds today)")).toBe("expected");
    // the gap's 429 is a client sending too fast, and a 429 with no words cannot be told apart: defects
    expect(c("Error", "an exit record was refused by the crash server: HTTP 429 (too many reports; try again in a minute)")).toBe("defect");
    expect(c("Error", "an exit record was refused by the crash server: HTTP 429")).toBe("defect");
    expect(c("Error", "core-abc.json.gz: no whole file in 30000 ms")).toBe("network");
    expect(c("SyntaxError", "update: JSON Parse error: Unexpected end of JSON input")).toBe("network");
    expect(c("Error", "The source image could not be decoded")).toBe("network");
    expect(c("SyntaxError", "Unexpected end of JSON input")).toBe("defect");        // not an update check: still a defect
    expect(c("Error", "play/r-1/index.json: HTTP 404")).toBe("defect");             // (T1014) stays a defect until fixed
    expect(c("Error", "HTTP 429")).toBe("defect");                                  // a 429 that is not our exit record
    // (T1016) a web tab older than what is served, named so by the app; the same words under another name, or the raw
    // 404 (a file of the LIVE release missing), stay defects
    expect(c("ReleaseReplaced", "a file of release r-a is no longer served (HTTP 404); the server's release is r-c: … HTTP 404")).toBe("expected");
    expect(c("SiteReplaced", "a code chunk of the site this page opened is no longer served (HTTP 404); …")).toBe("expected");
    expect(c("Error", "a file of release r-a is no longer served (HTTP 404); the server's release is r-c")).toBe("defect");
    expect(c("AsyncRequireError", "Loading module … failed. (error: …)")).toBe("defect");
    // anchored on the NAME: the words elsewhere in a message (another error wrapping one) stay a defect
    expect(c("Error", "regs read: ReleaseReplaced: a file of release r-a is no longer served (HTTP 404)")).toBe("defect");
    expect(c("TypeError", "x is undefined (SiteReplaced: …)")).toBe("defect");
    // (T1016 review) a chunk asked again with no answer is the line's
    expect(c("AsyncRequireError", "no answer when asked again (Failed to fetch): Loading module … failed.")).toBe("network");
    // (T1016, crash b99224ef706d45c9) a chunk that loads when asked again is the line's too: the words the web sends
    // (ui `replaced.ts` loadsNow), as they arrive scrubbed
    expect(c("AsyncRequireError", "fetch failed, then the chunk loaded when asked again (the line, not this app): Loading module … failed. (error: …)")).toBe("network");
  });

  it("?class: absent = defects; all; a list; anything else refused", () => {
    expect(parseClasses(null)).toEqual(["defect"]);
    expect(parseClasses("all")).toEqual(["defect", "network", "expected", "crawler"]);
    expect(parseClasses("crawler")).toEqual(["crawler"]);
    expect(parseClasses("network,expected")).toEqual(["network", "expected"]);
    expect(parseClasses("bogus")).toBeNull();
  });

  async function seeded() {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT };
    for (const [i, m] of ["undefined is not an object", "Failed to bind to the service", "Failed to fetch"].entries())
      await handleCrash(post(crash({ message: m, name: i === 2 ? "TypeError" : "Error" }), `198.51.100.${i + 1}`), env, at("2026-11-09T20:00:00Z"));
    return { BUCKET, env };
  }

  it("GET /crashes lists only defects by default, counts the rest, and drops nothing", async () => {
    const { BUCKET } = await seeded();
    const def = await listCrashesCounted(BUCKET, "2000-01-01");
    expect(def.crashes.map((k) => k.sample.message)).toEqual(["undefined is not an object"]);
    expect(def.crashes[0]!.class).toBe("defect");
    expect(def.counts).toEqual({ defect: 1, network: 1, expected: 1, crawler: 0 });
    const others = await listCrashes(BUCKET, "2000-01-01", 500, false, false, ["network", "expected"]);
    expect(others.map((k) => k.class).sort()).toEqual(["expected", "network"]);
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("/limits/"))).toHaveLength(3);      // all three still stored
  });

  // (T1005) one install (a916f6f81cd61f75, a crawler) sent 11 of production's 20 defect kinds: its reports are a class of
  // their own, by the app's platform line or, from an older build, the request's User-Agent; only the verdict is stored
  it("a kind only crawlers or automated browsers sent is class crawler; one a reader also met stays a defect; the UA is never stored", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT };
    const send = (message: string, platform: string, ua: string, i: number) => {
      const r = post(crash({ message, platform }), `198.51.100.${i}`);
      r.headers.set("User-Agent", ua);
      return handleCrash(r, env, at(`2026-11-22T20:0${i}:00Z`));
    };
    const GOOGLE = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
    expect((await send("a is not a function", "web", GOOGLE, 1)).status).toBe(201);              // an older build: by its UA
    expect((await send("b is not a function", "web (crawler)", "Mozilla/5.0", 2)).status).toBe(201);  // the app's own verdict
    expect((await send("c is not a function", "web (automated)", "Mozilla/5.0 HeadlessChrome", 3)).status).toBe(201);
    expect((await send("d is not a function", "web", GOOGLE, 4)).status).toBe(201);
    expect((await send("d is not a function", "web", "Mozilla/5.0 (iPhone)", 5)).status).toBe(201);  // a reader met it too
    const all = await listCrashesCounted(BUCKET, "2000-01-01", 500, false, false, ["defect", "crawler"]);
    const by = Object.fromEntries(all.crashes.map((k) => [k.sample.message, k.class]));
    expect(by).toEqual({ "a is not a function": "crawler", "b is not a function": "crawler", "c is not a function": "crawler", "d is not a function": "defect" });
    expect(all.counts).toEqual({ defect: 1, network: 0, expected: 0, crawler: 3 });
    expect((await listCrashesCounted(BUCKET, "2000-01-01")).crashes.map((k) => k.sample.message)).toEqual(["d is not a function"]);
    const stored = [...BUCKET.m.values()].join("\n");
    expect(stored).not.toContain("Googlebot");
    expect(stored).not.toContain("HeadlessChrome");
    // the digest tells no crawler kind as a defect line; they are counted in the one line
    const ev = await crashEvents(BUCKET, () => false, at("2026-11-22T21:00:00Z"), "2026-11-22T21:00:00Z");
    expect(ev.filter((e) => e.key.startsWith("crash:")).map((e) => e.title)).toEqual([expect.stringMatching(/^TypeError: d is not a function/)]);
    expect(ev.find((e) => e.key.startsWith("crash-other:"))!.title).toMatch(/3 crawler/);
  });

  // (T1374) kind c920e3c59673b7ec: 142 reports, ONE install (a916f6f81cd61f75), the 49 from 0.9.0 on `web (crawler)`, the 93
  // from 0.8.x builds (before the app named crawlers) plain `web`: the install named itself, so the kind is a crawler's.
  // By who sent it, never by its text: a second install, a crash/1 version, or a full version list keeps it a defect
  it("(T1374) a kind every report of which is ONE install that named itself a crawler is class crawler; any doubt keeps it a defect", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT };
    let n = 0;
    const send = async (message: string, app: string, platform: string, install = "a916f6f81cd61f75") => {
      n++;
      const r = post(crash2({ message, app, platform, install, env: "production", route: "map", water: null, view: null, part: null }),
                     `198.51.100.${n}`);
      r.headers.set("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36");
      expect((await handleCrash(r, env, at(`2026-12-03T10:${String(n).padStart(2, "0")}:00Z`))).status).toBe(201);
    };
    const OLD = "0.8.1 (build 36, d0b7bf8, 2026-11-19)", NEW = "0.11.0 (build 47, 7e38a20, 2026-12-02)";
    // the PMTiles kind as it stands: untagged reports from the old build, then a tagged one from the new, one install
    await send("Wrong magic number for PMTiles archive", OLD, "web");
    await send("Wrong magic number for PMTiles archive", OLD, "web");
    await send("Wrong magic number for PMTiles archive", NEW, "web (crawler)");
    // the same install, never tagged: nothing says it is a crawler
    await send("Unable to parse the tile", OLD, "web");
    // a reader met it too (a second install): a defect, whoever else sent it
    await send("Unimplemented type", OLD, "web");
    await send("Unimplemented type", NEW, "web (crawler)");
    await send("Unimplemented type", NEW, "web", "0123456789abcdef");
    // a version that sent crash/1 (no install id) reached the kind: `installs` may not hold every sender
    await send("in a 0.4.0 version", "0.4.0 (build 7, 89ebd94, 2026-10-31)", "web");
    await send("in a 0.4.0 version", NEW, "web (crawler)");
    // ONE install that is sometimes a crawler (a tester's profile that also ran Lighthouse) and, on a build that can say
    // so, sent an untagged report: a reader met it, a defect
    await send("a mixed install", OLD, "web");
    await send("a mixed install", NEW, "web (crawler)");
    await send("a mixed install", NEW, "web");
    const all = await listCrashesCounted(BUCKET, "2000-01-01", 500, false, false, ["defect", "crawler"]);
    const by = Object.fromEntries(all.crashes.map((k) => [k.sample.message, k.class]));
    expect(by).toEqual({ "Wrong magic number for PMTiles archive": "crawler", "Unable to parse the tile": "defect",
                         "Unimplemented type": "defect", "in a 0.4.0 version": "defect", "a mixed install": "defect" });
    expect(all.counts).toEqual({ defect: 4, network: 0, expected: 0, crawler: 1 });
    // still stored, counted and reachable: the class is a label, never a deletion
    expect(kinds(BUCKET)).toHaveLength(5);
  });

  it("(T1374) a kind whose version list is at its cap, or whose sender has no app version, stays a defect", () => {
    const sample = { name: "Error", message: "Wrong magic number for PMTiles archive" } as never;
    const versions = (k: number) => Object.fromEntries(Array.from({ length: k }, (_, i) => [`0.${10 + i}.0 (build ${i})`, 1]));
    const one = { count: 60, crawler: 30, installs: ["a916f6f81cd61f75"], sample };
    expect(classifyKind({ ...one, versions: versions(KIND_VERSIONS - 1) })).toBe("crawler");
    expect(classifyKind({ ...one, versions: versions(KIND_VERSIONS) })).toBe("defect");
    expect(classifyKind({ ...one, versions: { "gauge-page": 30 } })).toBe("defect");
    expect(classifyKind({ ...one, versions: { "0.4.1 (build 8)": 30 } })).toBe("crawler");
    expect(classifyKind({ ...one, versions: { "0.3.9 (build 6)": 30 } })).toBe("defect");
    expect(classifyKind({ ...one, installs: undefined, versions: versions(1) })).toBe("defect");
    expect(classifyKind({ ...one, crawler: 0, versions: versions(1) })).toBe("defect");
    // every report from 0.9.0 on (the first build that names crawlers) must be a crawler's; 0.8.5 cannot say
    const split = { "0.8.5 (build 42)": 40, "0.9.0 (build 44)": 20 };
    expect(classifyKind({ ...one, crawler: 20, versions: split })).toBe("crawler");
    expect(classifyKind({ ...one, crawler: 19, versions: split })).toBe("defect");
  });

  // (T1374) a crawler's kind a reader then meets is a NEW defect to the digest: told again under its own key, once
  it("(T1374) a kind that leaves the crawler class is told again, on the day's pass, once", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT };
    let n = 0;
    const send = async (app: string, platform: string, install: string) => {
      n++;
      const r = post(crash2({ message: "Wrong magic number for PMTiles archive", app, platform, install, env: "production" }), `198.51.100.${n}`);
      expect((await handleCrash(r, env, at(`2026-12-03T10:0${n}:00Z`))).status).toBe(201);
    };
    await send("0.8.1 (build 36)", "web", "a916f6f81cd61f75");
    await send("0.11.0 (build 47)", "web (crawler)", "a916f6f81cd61f75");
    const [key] = kinds(BUCKET);
    const hash = /([0-9a-f]{16})\.json$/.exec(key!)![1]!;
    const told = new Set([`crash:${hash}`]);                         // told long ago, as a defect, before it was classed
    const day = (now: string, k: Set<string>) => crashEvents(BUCKET, (x) => k.has(x), at(now), now);
    expect((await day("2026-12-04T09:00:00Z", told)).filter((e) => e.key.startsWith("crash:"))).toEqual([]);
    expect(JSON.parse(BUCKET.m.get(key!)!).reopened).toBeUndefined();
    await send("0.11.0 (build 47)", "web", "0123456789abcdef");        // a reader meets it
    const kind = JSON.parse(BUCKET.m.get(key!)!);
    expect(kind.reopened).toBe("2026-12-03T10:03:00.000Z");
    // a run after the day's repeat pass skips the kinds told under their plain key; the next day's pass reads it again
    // and tells it under its own key, saying why
    expect((await day("2026-12-05T09:00:00Z", new Set([...told, "crash-repeats:2026-12-04"]))).filter((e) => e.key.startsWith("crash:"))).toEqual([]);
    expect((await day("2026-12-05T09:00:00Z", told)).filter((e) => e.key.startsWith("crash:")).map((e) => [e.key, e.text.split("\n").find((l) => l.startsWith("Error kind"))]))
      .toEqual([[`crash:${hash}:reopened:2026-12-03T10:03:00.000Z`, expect.stringMatching(/a crawler's until a reader .* met it on 2026-12-03/)]]);
    // told once
    told.add(`crash:${hash}:reopened:2026-12-03T10:03:00.000Z`);
    expect((await day("2026-12-06T09:00:00Z", told)).filter((e) => e.key.startsWith("crash:"))).toEqual([]);
  });

  it("the digest: a line per new defect, the others counted in ONE line, told once", async () => {
    const { BUCKET } = await seeded();
    const ev = await crashEvents(BUCKET, () => false, at("2026-11-09T21:00:00Z"), "2026-11-09T21:00:00Z");
    expect(ev).toHaveLength(2);
    const other = ev.find((e) => e.key.startsWith("crash-other:"))!;
    expect(other.title).toBe("2 new error kinds that are not defects (1 expected, 1 network)");
    expect(await crashEvents(BUCKET, (k) => k === other.key, at("2026-11-09T21:00:00Z"), "x")).toHaveLength(1);
  });
});

// T609 W1: no overall cap — a flood of new kinds was stored without limit
describe("the day's total of new error kinds (T609 W1)", () => {
  it("past the cap a NEW kind is refused (429); a repeat of a known kind still counts", async () => {
    const { CRASH_KINDS_PER_DAY_TOTAL, totalKey } = await import("../src/reports");
    const BUCKET = new MemBucket();
    expect((await handleCrash(post(crash()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"))).status).toBe(201);
    BUCKET.m.set(totalKey("private/crashes/limits/", "2026-10-29"), JSON.stringify({ day: "2026-10-29", n: CRASH_KINDS_PER_DAY_TOTAL }));
    expect((await handleCrash(post(crash({ message: "another" }), "198.51.100.7"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:05Z"))).status).toBe(429);
    expect((await handleCrash(post(crash(), "198.51.100.8"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:06Z"))).status).toBe(201);
  });
});

// T609 W11: the size check counted characters after reading everything; an app value 'constructor' stored junk
describe("bodies and names (T609 W11)", () => {
  it("a body over the byte cap is 413 even with no Content-Length and few characters", async () => {
    const big = JSON.stringify({ ...crash(), pad: "€".repeat(3000) });   // < 8192 characters, > 8192 bytes
    expect(big.length).toBeLessThan(8192);
    const req = new Request("https://w/crash", { method: "POST", body: new Blob([big]).stream(), duplex: "half", headers: { "CF-Connecting-IP": "203.0.113.5" } } as RequestInit);
    expect(req.headers.get("content-length")).toBeNull();
    expect((await handleCrash(req, { BUCKET: new MemBucket(), REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"))).status).toBe(413);
  });
  it("app versions 'constructor' and '__proto__' count like any other", async () => {
    const BUCKET = new MemBucket();
    await handleCrash(post(crash({ app: "constructor" })), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:00Z"));
    await handleCrash(post(crash({ app: "__proto__" }), "198.51.100.1"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T20:00:02Z"));
    const k = [...BUCKET.m.entries()].find(([key]) => /crashes\/[0-9a-f]{16}\.json$/.test(key))!;
    expect(Object.entries(JSON.parse(k[1]).versions)).toEqual([["constructor", 1], ["__proto__", 1]]);
  });
});

describe("(T627) repeats, as a count", () => {
  it("known kinds seen again yesterday are one count, told once for that day, and never the reason for a digest", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT };
    const put = (over: Record<string, unknown>, when: string, ip: string) => handleCrash(post(crash(over), ip), env, at(when));
    // A: first two days ago, again yesterday. B: first yesterday, again yesterday. C: first two days ago, again only today.
    await put({ name: "A" }, "2026-11-08T20:00:00Z", "203.0.113.1");
    await put({ name: "A" }, "2026-11-09T21:00:00Z", "203.0.113.2");
    await put({ name: "B" }, "2026-11-09T08:00:00Z", "203.0.113.3");
    await put({ name: "B" }, "2026-11-09T22:00:00Z", "203.0.113.4");
    await put({ name: "C" }, "2026-11-08T20:10:00Z", "203.0.113.5");
    await put({ name: "C" }, "2026-11-10T01:00:00Z", "203.0.113.6");
    const now = at("2026-11-10T15:00:00Z");
    const fresh = await crashEvents(BUCKET, () => false, now, "x");
    expect(fresh.map((e) => e.title.split(":")[0]).sort()).toEqual(["A", "B", "C"]);     // none told yet: three new kinds, no repeat
    const told = new Set(fresh.map((e) => e.key));
    const again = await crashEvents(BUCKET, (k) => told.has(k), now, "2026-11-10T15:00:00.000Z");
    expect(again).toEqual([{
      key: "crash-repeats:2026-11-09", kind: "crash", fine: true, at: "2026-11-10T15:00:00.000Z",
      title: "1 known error kind was seen again on 2026-11-09",
      text: "1 error kind already told was reported again on 2026-11-09 (UTC). List them, newest first: GET /crashes on the feeds worker (Bearer RUN_TOKEN).",
      data: { repeats: 1, day: "2026-11-09" },
    }]);
    // told for that day: not counted again, and the kinds already told are not read again
    told.add("crash-repeats:2026-11-09");
    let reads = 0;
    const counting = { ...BUCKET, m: BUCKET.m, get: async (k: string) => { reads++; return BUCKET.get(k); }, put: BUCKET.put.bind(BUCKET),
                       delete: BUCKET.delete.bind(BUCKET), list: BUCKET.list.bind(BUCKET) };
    expect(await crashEvents(counting as unknown as MemBucket, (k) => told.has(k), now, "x")).toEqual([]);
    expect(reads).toBe(0);
    // the new kind's digest line carries the fields the digest's one entry is made of
    expect(fresh.find((e) => e.title.startsWith("A"))!.data).toMatchObject({ name: "A", route: "water", platform: "android 35", count: 2, versions: ["0.1.0+12"], fatal: true });
  });
});
