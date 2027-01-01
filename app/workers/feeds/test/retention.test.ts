// T271: reports are deleted 180 days after they are received — 181 days old goes, 179 stays; a delete failure is reported.
import { describe, expect, it } from "vitest";
import { LIMIT_PREFIXES, purgeLimits, purgeReports, rateLimit, RETENTION_DAYS } from "../src/reports";
import type { R2BucketLike } from "../src/io";

class Mem implements R2BucketLike {
  m = new Map<string, string>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  failDelete = false;
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => v }; }
  async put(k: string, b: string) { this.m.set(k, b); }
  async delete(k: string | string[]) { if (this.failDelete) throw new Error("r2 down"); for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) {
    return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort().map((key) => ({ key })), truncated: false };
  }
}
const NOW = new Date("2026-10-29T09:25:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000);
const add = (b: Mem, id: string, d: number) =>
  b.m.set(`private/reports/${ago(d).toISOString().slice(0, 10)}/${id}.json`, JSON.stringify({ id, received: ago(d).toISOString() }));

describe("report retention", () => {
  it("is 180 days", () => expect(RETENTION_DAYS).toBe(180));
  it("deletes a 181-day-old report and keeps a 179-day-old one", async () => {
    const b = new Mem();
    add(b, "aaaaaaaaaaaaaaaa", 181); add(b, "bbbbbbbbbbbbbbbb", 179); add(b, "cccccccccccccccc", 0);
    b.m.set("private/reports/limits/abc.json", "{}");
    const r = await purgeReports(b, NOW);
    expect(r).toMatchObject({ ok: true, deleted: 1, kept: 2, failed: 0 });
    expect([...b.m.keys()].some((k) => k.includes("aaaaaaaaaaaaaaaa"))).toBe(false);
    expect([...b.m.keys()].some((k) => k.includes("bbbbbbbbbbbbbbbb"))).toBe(true);
    expect(b.m.has("private/reports/limits/abc.json")).toBe(true);
  });
  it("uses the stored timestamp, not the folder, and ages an unreadable report by its folder", async () => {
    const b = new Mem();
    const day = ago(180).toISOString().slice(0, 10);       // folder day 180 days ago, received late that day: kept
    b.m.set(`private/reports/${day}/dddddddddddddddd.json`, JSON.stringify({ received: `${day}T23:59:00Z` }));
    b.m.set(`private/reports/${ago(185).toISOString().slice(0, 10)}/eeeeeeeeeeeeeeee.json`, "not json");
    const r = await purgeReports(b, NOW);
    expect(r.deleted).toBe(1);
    expect(b.m.size).toBe(1);
  });
  it("reports a failed delete", async () => {
    const b = new Mem(); add(b, "aaaaaaaaaaaaaaaa", 200); b.failDelete = true;
    const r = await purgeReports(b, NOW);
    expect(r).toMatchObject({ ok: false, deleted: 0, failed: 1 });
    expect(r.error).toMatch(/could not be deleted/);
  });
});

// T559: the privacy page keeps the salted address hash "for a day's counting": a counter goes once its UTC day is over.
describe("rate-limit counters (T559)", () => {
  it("are the ones POST /report, POST /crash and (T739) POST /push/* write", async () => {
    const b = new Mem();
    await rateLimit({ BUCKET: b, REPORT_SALT: "s" }, "1.2.3.4", NOW);
    await rateLimit({ BUCKET: b, REPORT_SALT: "s" }, "1.2.3.4", NOW, { prefix: LIMIT_PREFIXES[1], gapMs: 1000, perDay: 40, edge: false });
    await rateLimit({ BUCKET: b, REPORT_SALT: "s" }, "1.2.3.4", NOW, { prefix: LIMIT_PREFIXES[2], gapMs: 1000, perDay: 20, edge: false });
    await rateLimit({ BUCKET: b, REPORT_SALT: "s" }, "1.2.3.4", NOW, { prefix: LIMIT_PREFIXES[3], gapMs: 1000, perDay: 20, edge: false });   // (T1386) POST /map/start's
    await rateLimit({ BUCKET: b, REPORT_SALT: "s" }, "1.2.3.4", NOW, { prefix: LIMIT_PREFIXES[4], gapMs: 0, perDay: 50, edge: false });   // (T2171) POST /clarity
    expect([...b.m.keys()].map((k) => k.slice(0, k.lastIndexOf("/") + 1)).sort()).toEqual(LIMIT_PREFIXES.map((p) => `${p}${NOW.toISOString().slice(0, 10)}/`).sort());
  });
  it("deletes yesterday's counters and those with no day in the name, keeps today's, leaves reports alone", async () => {
    const b = new Mem();
    const today = NOW.toISOString().slice(0, 10), yday = ago(1).toISOString().slice(0, 10);
    b.m.set(`${LIMIT_PREFIXES[0]}${yday}/a.json`, JSON.stringify({ last: 1, day: yday, n: 3 }));
    b.m.set(`${LIMIT_PREFIXES[0]}${today}/b.json`, JSON.stringify({ last: 1, day: today, n: 1 }));
    b.m.set(`${LIMIT_PREFIXES[1]}_total-${yday}.json`, JSON.stringify({ last: 1, day: yday, n: 9 }));
    b.m.set(`${LIMIT_PREFIXES[1]}d.json`, "broken");
    add(b, "aaaaaaaaaaaaaaaa", 1);
    const r = await purgeLimits(b, NOW);
    expect(r).toMatchObject({ ok: true, deleted: 3, kept: 1, failed: 0 });
    expect([...b.m.keys()].sort()).toEqual([`${LIMIT_PREFIXES[0]}${today}/b.json`, `private/reports/${yday}/aaaaaaaaaaaaaaaa.json`].sort());
  });
  // MUTATION: a read and a delete for each -> 5,200 addresses in a day used up the night's 10,000 calls, and old phone tokens stayed
  it("(T2128) many thousand counters go in a few calls, and none is read", async () => {
    const b = new Mem(), yday = ago(1).toISOString().slice(0, 10);
    for (let i = 0; i < 5200; i++) b.m.set(`${LIMIT_PREFIXES[3]}${yday}/${i}.json`, "{}");
    let calls = 0;
    const del = b.delete.bind(b);
    b.delete = async (k) => { calls++; return del(k); };
    b.get = async () => { throw new Error("read"); };
    expect([await purgeLimits(b, NOW), calls, b.m.size]).toMatchObject([{ ok: true, deleted: 5200 }, 6, 0]);
  });
  it("says so when a counter cannot be deleted", async () => {
    const b = new Mem();
    b.m.set(`${LIMIT_PREFIXES[0]}a.json`, JSON.stringify({ day: "2020-01-01" }));
    b.failDelete = true;
    const r = await purgeLimits(b, NOW);
    expect(r).toMatchObject({ ok: false, failed: 1 });
    expect(r.error).toMatch(/could not be deleted/);
  });
});

// T558 W9: the error-kind and test-report purges were read by nobody: a failure could let the 90-day promise lapse unseen.
describe("every daily purge's result is kept and a failure is told (T558 W9)", () => {
  it("a crash purge that cannot delete is in report-retention.json and in the owner's message", async () => {
    const { default: worker } = await import("../src/index");
    const b = new Mem();
    b.m.set("private/crashes/1111111111111111.json", JSON.stringify({ last: ago(120).toISOString() }));
    const del = b.delete.bind(b);
    b.delete = async (k: string) => { if (k.startsWith("private/crashes/")) throw new Error("r2 down"); return del(k); };
    const told: string[] = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (_u: string, i?: RequestInit) => (told.push(String(i?.body)), new Response("ok"))) as typeof fetch;
    try {
      const r = await worker.fetch(new Request("https://w/run/purge-reports", { method: "POST", headers: { Authorization: "Bearer t" } }),
        { BUCKET: b, RUN_TOKEN: "t", FEED_NOTIFY_URL: "https://hook.example/x" } as never);
      expect(r.status).toBe(500);
      const st = JSON.parse(b.m.get("private/feeds/report-retention.json")!);
      expect(st).toMatchObject({ ok: false, crashes: { ok: false, failed: 1 }, testReports: { ok: true }, limits: { ok: true } });
      expect(st.crashes.error).toMatch(/could not be deleted/);
    } finally { globalThis.fetch = origFetch; }
    // the message is queued for the digest (not urgent): it is in the outbox
    const outbox = JSON.parse(b.m.get("private/feeds/notify/state.json")!);
    expect([...outbox.pending.map((e: { key: string }) => e.key), ...Object.keys(outbox.told)].some((k: string) => k.startsWith("crash-purge:"))).toBe(true);
  });
});
