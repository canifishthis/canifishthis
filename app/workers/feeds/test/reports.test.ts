// T237: POST /report and GET /reports through the Worker's own fetch handler, over an in-memory bucket: a valid report
// is stored privately (no IP / UA), a 2nd report from one IP within 10 s is refused (429) while another IP is not,
// malformed and oversized ones are refused (400 / 413) and store nothing, the same id re-sent is stored once, GET needs
// the run token, and the gauge run's digest picks a new report up once — without the reporter's email.
import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { compose } from "../src/events";
import { handleReport, LIMITS, reportEvents, validateReport } from "../src/reports";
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

const report = (over: Record<string, unknown> = {}) => ({
  format: "report/1", id: "0123456789abcdef", created: "2026-10-28T20:00:00.000Z", reason: "place",
  text: "The closure ends at the bridge.", email: "angler@example.org", contact: true,
  context: { place: "Vedder River", water: "356308001", part: 2, section: 812345, day: "Today, Oct 28", mode: "salmon",
             app: "0.1.0", env: "staging", platform: "web", release: "r-0fa7927b16e5", tiles: "10cbcb72e9f907cf.edc12ab96087" },
  ...over,
});
const post = (body: unknown, ip = "203.0.113.5", extra: Record<string, string> = {}) =>
  new Request("https://w.example/report", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
                                            headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, "User-Agent": "UA/1", ...extra } });
const at = (s: string) => new Date(s);

describe("POST /report (T237)", () => {
  it("(T431) without REPORT_SALT: 503, nothing stored (the per-IP key never hashes with a constant)", async () => {
    const BUCKET = new MemBucket();
    const r = await handleReport(post(report()), { BUCKET }, at("2026-10-29T20:00:05Z"));
    expect(r.status).toBe(503);
    expect([...BUCKET.m.keys()]).toEqual([]);
  });

  it("stores a valid report privately, by day and id, without the IP or the user agent; answers only the id", async () => {
    const BUCKET = new MemBucket();
    const r = await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:05Z"));
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true, id: "0123456789abcdef" });
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const keys = [...BUCKET.m.keys()].sort();
    expect(keys[1]).toMatch(/^private\/reports\/limits\/2026-10-28\/[0-9a-f]{32}\.json$/);
    expect(keys[2]).toBe("private/reports/limits/_total-2026-10-28.json");   // (T609 W1) the day's total
    expect(keys[0]).toBe("private/reports/2026-10-28/0123456789abcdef.json");
    const stored = BUCKET.m.get(keys[0]!)!;
    expect(JSON.parse(stored)).toEqual({ ...report(), received: "2026-10-28T20:00:05.000Z" });
    expect(stored).not.toMatch(/203\.0\.113\.5|UA\/1/);
    expect(BUCKET.m.get(keys[1]!)).not.toMatch(/203\.0\.113\.5/);
  });

  it("(T407) takes an app bug and a feature request beside the data reasons; their digest title says which", () => {
    for (const reason of ["bug", "feature"]) {
      const v = validateReport(report({ reason }));
      expect(v.ok && v.report.reason).toBe(reason);
    }
  });

  it("refuses a 2nd report from one IP within 10 s (429), not from another IP, and again after 10 s", async () => {
    const BUCKET = new MemBucket();
    expect((await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"))).status).toBe(201);
    const second = await handleReport(post(report({ id: "1111111111111111" })), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:09Z"));
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({ ok: false, error: "too many reports; try again in a minute" });
    expect((await handleReport(post(report({ id: "2222222222222222" }), "198.51.100.7"), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:09Z"))).status).toBe(201);
    expect((await handleReport(post(report({ id: "1111111111111111" })), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:11Z"))).status).toBe(201);
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("limits/")).length).toBe(3);
  });

  it("caps an IP at 30 a day", async () => {
    const BUCKET = new MemBucket();
    let t = Date.parse("2026-10-28T00:00:00Z");
    for (let i = 0; i < 30; i++) {
      t += 11_000;
      expect((await handleReport(post(report({ id: i.toString(16).padStart(16, "0") })), { BUCKET, REPORT_SALT: SALT }, new Date(t))).status).toBe(201);
    }
    const r = await handleReport(post(report({ id: "ffffffffffffffff" })), { BUCKET, REPORT_SALT: SALT }, new Date(t + 11_000));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ ok: false, error: "too many reports today" });
  });

  it("the edge limiter, when bound, refuses first", async () => {
    const BUCKET = new MemBucket();
    const REPORT_LIMITER = { limit: async () => ({ success: false }) };
    expect((await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT, REPORT_LIMITER }, at("2026-10-28T20:00:00Z"))).status).toBe(429);
    expect(BUCKET.m.size).toBe(0);
  });

  it("the same id re-sent (the app's outbox after a lost answer) is stored once and not counted", async () => {
    const BUCKET = new MemBucket();
    await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"));
    const again = await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:02Z"));
    expect(again.status).toBe(200);
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("limits/"))).toHaveLength(1);
  });

  it("(T558 item 4) a retry that crosses UTC midnight is stored once, not twice", async () => {
    const BUCKET = new MemBucket();
    await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T23:59:50Z"));
    const again = await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-29T00:00:30Z"));
    expect(again.status).toBe(200);
    expect([...BUCKET.m.keys()].filter((k) => !k.includes("limits/"))).toEqual(["private/reports/2026-10-28/0123456789abcdef.json"]);
  });

  it("(T1762) the longest report the form accepts, in Chinese or Punjabi with 20 full error lines, is stored", async () => {
    for (const letter of ["鱼", "ਮ"]) {
      const BUCKET = new MemBucket();
      const body = report({ text: letter.repeat(LIMITS.text), context: { errors: Array(LIMITS.errors).fill("e".repeat(LIMITS.line)) } });
      expect(new TextEncoder().encode(JSON.stringify(body)).length).toBeGreaterThan(16_384);   // refused as too large before
      expect((await handleReport(post(body), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"))).status).toBe(201);
      expect([...BUCKET.m.keys()].filter((k) => k.startsWith("private/reports/2026"))).toHaveLength(1);
    }
  });

  it("refuses malformed and oversized reports and stores nothing", async () => {
    const BUCKET = new MemBucket();
    const now = at("2026-10-28T20:00:00Z");
    const cases: [unknown, number, string][] = [
      ["{not json", 400, "not JSON"],
      [report({ format: "report/3" }), 400, "format must be one of report/1, report/2"],
      [report({ id: "../../x" }), 400, "bad id"],
      [report({ reason: "spam" }), 400, "bad reason"],
      [report({ text: "   " }), 400, "the report says nothing"],
      [report({ text: "x".repeat(LIMITS.text + 1) }), 400, "report too long"],
      [report({ email: "nope" }), 400, "invalid email address"],
      [report({ context: { ip: "1.2.3.4" } }), 400, "unknown context.ip"],
      [report({ context: { section: -1 } }), 400, "bad context.section"],
      [report({ context: { errors: Array(21).fill("e") } }), 400, "bad context.errors"],
      [JSON.stringify(report()) + " ".repeat(LIMITS.bytes), 413, "report too large"],
    ];
    for (const [body, status, error] of cases) {
      const r = await handleReport(post(body), { BUCKET, REPORT_SALT: SALT }, now);
      expect([r.status, ((await r.json()) as { error: string }).error]).toEqual([status, error]);
    }
    expect(BUCKET.m.size).toBe(0);
  });

  it("an empty email is no email, and no email is no contact; contact must be a boolean", () => {
    const v = validateReport(report({ email: "" }));
    expect(v.ok && v.report.email).toBeNull();
    expect(v.ok && v.report.contact).toBe(false);
    const w = validateReport(report({ contact: undefined }));
    expect(w.ok && w.report.contact).toBe(false);                 // an app before 2026-10-29: not allowed
    expect(validateReport(report({ contact: "yes" }))).toEqual({ ok: false, error: "bad contact" });
  });

  it("the digest says reply not allowed when the box was not ticked (and never the address)", async () => {
    const BUCKET = new MemBucket();
    await handleReport(post(report({ contact: false })), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"));
    const ev = await reportEvents(BUCKET, () => false, at("2026-10-28T20:30:00Z"), "x");
    expect(ev[0]!.title).not.toMatch(/reply allowed/);
    expect(ev[0]!.text).toMatch(/Reply: not allowed/);
    expect(JSON.stringify(ev)).not.toMatch(/angler@example\.org/);
  });
});

describe("the worker's routes (T237)", () => {
  it("preflight, POST, and GET /reports behind the run token, newest first", async () => {
    const BUCKET = new MemBucket();
    const env = { BUCKET, REPORT_SALT: SALT, RUN_TOKEN: "tok" } as any;
    const pre = await worker.fetch(new Request("https://w.example/report", { method: "OPTIONS" }), env);
    expect(pre.status).toBe(204);
    expect(pre.headers.get("Access-Control-Allow-Methods")).toBe("POST, OPTIONS");
    expect((await worker.fetch(new Request("https://w.example/report"), env)).status).toBe(405);
    expect((await worker.fetch(post(report()), env)).status).toBe(201);
    expect((await worker.fetch(post(report({ id: "aaaaaaaaaaaaaaaa" }), "198.51.100.9"), env)).status).toBe(201);
    expect((await worker.fetch(new Request("https://w.example/reports"), env)).status).toBe(403);
    const r = await worker.fetch(new Request("https://w.example/reports?since=2020-01-01", { headers: { Authorization: "Bearer tok" } }), env);
    expect(r.status).toBe(200);
    const got = ((await r.json()) as { reports: { id: string }[] }).reports;
    expect(got.map((x) => x.id).sort()).toEqual(["0123456789abcdef", "aaaaaaaaaaaaaaaa"]);
    for (const path of ["reports", "crashes"]) for (const since of ["x", "2026-13-01", "2026-02-30"]) {                 // never an empty list that looks whole
      const no = await worker.fetch(new Request(`https://w.example/${path}?since=${since}`, { headers: { Authorization: "Bearer tok" } }), env);
      expect([no.status, await no.text()]).toEqual([400, "since must be a real day, YYYY-MM-DD"]);
    }
  });
});

describe("the owner's digest (T237: a report is a digest line, never urgent)", () => {
  it("a new report becomes one line, once; the email is never in it", async () => {
    const BUCKET = new MemBucket();
    await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"));
    const ev = await reportEvents(BUCKET, () => false, at("2026-10-28T20:30:00Z"), "2026-10-28T20:30:00Z");
    expect(ev).toHaveLength(1);
    expect(ev[0]!.key).toBe("report:0123456789abcdef");
    expect(ev[0]!.kind).toBe("report");
    expect(ev[0]!.urgent).toBeUndefined();
    expect(ev[0]!.title).toBe("Wrong place on the map: Vedder River (356308001) part 2 — The closure ends at the bridge. · reply allowed");
    expect(ev[0]!.text).toMatch(/Reply: allowed/);
    const all = JSON.stringify(ev) + compose(ev, true).map((m) => m.text).join("");
    expect(all).not.toMatch(/angler@example\.org/);
    expect(compose(ev, true)[0]!.text).toMatch(/Problem reports from the app/);
    expect(await reportEvents(BUCKET, (k) => k === "report:0123456789abcdef", at("2026-10-28T20:30:00Z"), "x")).toEqual([]);
    // yesterday's still counts
    expect(await reportEvents(BUCKET, () => false, at("2026-10-29T10:00:00Z"), "x")).toHaveLength(1);
    // (T558 item 6) no date window: a report the outbox never told is told days later (a failing gauge run lost them)
    expect(await reportEvents(BUCKET, () => false, at("2026-11-30T10:00:00Z"), "x")).toHaveLength(1);
    expect(await reportEvents(BUCKET, (k) => k === "report:0123456789abcdef", at("2026-11-30T10:00:00Z"), "x")).toEqual([]);
  });
});

describe("the test tag (T291)", () => {
  it("staging stores a tagged report under reports-test/, outside the digest and the default list; production ignores the tag", async () => {
    const { purgeTestReports, listReports } = await import("../src/reports");
    const BUCKET = new MemBucket();
    expect((await handleReport(post(report({ test: true })), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, at("2026-10-29T20:00:05Z"))).status).toBe(201);
    expect([...BUCKET.m.keys()].some((k) => k.startsWith("private/reports-test/2026-10-29/"))).toBe(true);
    expect([...BUCKET.m.keys()].some((k) => /^private\/reports\/2026/.test(k))).toBe(false);
    expect(await reportEvents(BUCKET, () => false, at("2026-10-29T21:00:00Z"), "x")).toEqual([]);
    expect(await listReports(BUCKET, "2026-10-29", at("2026-10-29T21:00:00Z"))).toHaveLength(0);
    const all = await listReports(BUCKET, "2026-10-29", at("2026-10-29T21:00:00Z"), 500, true);
    expect(all).toHaveLength(1);
    expect(all[0]!.test).toBe(true);
    expect((await purgeTestReports(BUCKET, at("2026-11-10T00:00:00Z"))).deleted).toBe(1);
    const P = new MemBucket();
    await handleReport(post(report({ test: true }), "198.51.100.7"), { BUCKET: P, REPORT_SALT: SALT, FEEDS_ENV: "production" }, at("2026-10-29T20:00:05Z"));
    expect([...P.m.keys()].some((k) => k.includes("reports-test"))).toBe(false);
    expect(await reportEvents(P, () => false, at("2026-10-29T21:00:00Z"), "x")).toHaveLength(1);
    const stored = JSON.parse([...P.m.entries()].find(([k]) => /private\/reports\/2026/.test(k))![1]);
    expect(stored.test).toBeUndefined();
  });
});

// T352: report/2 adds the map's layer, forecast offset, zoom and centre and the install id; report/1 keeps its own keys.
describe("report/2 (T352)", () => {
  const v2 = (ctx: Record<string, unknown> = {}) => report({ format: "report/2", context: { ...report().context,
    layer: "regulations · map", horizon: "3", zoom: 9.4, lat: 49.123, lon: -121.957, install: "0123456789abcdef", ...ctx } });
  it("is stored as sent, beside report/1", async () => {
    const BUCKET = new MemBucket();
    expect((await handleReport(post(v2()), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"))).status).toBe(201);
    const stored = JSON.parse(BUCKET.m.get("private/reports/2026-11-03/0123456789abcdef.json")!);
    expect(stored).toEqual({ ...v2(), received: "2026-11-03T10:00:00.000Z" });
    expect(validateReport(report()).ok).toBe(true);
    const ev = await reportEvents(BUCKET, () => false, at("2026-11-03T11:00:00Z"), "x");
    expect(ev[0]!.text).toMatch(/Map: regulations · map · forecast 3 · zoom 9\.4 · centre 49\.123, -121\.957\n/);
    expect(ev[0]!.text).toMatch(/install 0123456789abcdef/);
  });
  it("(T569) a report from a water's Conditions names the gauge, quantity, span and feed; report/1 does not take them", async () => {
    const gauge = { station: "08MH001", quantity: "Flow", span: "Last 72 hours", feed: "2026-11-10T18:05:00.000Z" };
    const v = validateReport(v2(gauge));
    expect(v).toMatchObject({ ok: true });
    if (v.ok) expect(v.report.context).toMatchObject(gauge);
    for (const k of Object.keys(gauge)) {
      expect(validateReport(report({ context: { [k]: "x" } }))).toEqual({ ok: false, error: `unknown context.${k}` });
      expect(validateReport(v2({ [k]: 3 }))).toEqual({ ok: false, error: `bad context.${k}` });
      expect(validateReport(v2({ [k]: "x".repeat(LIMITS.field + 1) }))).toEqual({ ok: false, error: `bad context.${k}` });
    }
    const BUCKET = new MemBucket();
    await handleReport(post(v2(gauge)), { BUCKET, REPORT_SALT: SALT }, at("2026-11-03T10:00:00Z"));
    const ev = await reportEvents(BUCKET, () => false, at("2026-11-03T11:00:00Z"), "x");
    expect(ev[0]!.text).toMatch(/\nGauge: 08MH001 · Flow · Last 72 hours · feed 2026-11-10T18:05:00\.000Z\n/);
  });
  it("each version takes only its own context keys, and checks the new ones", () => {
    expect(validateReport(report({ context: { zoom: 9 } }))).toEqual({ ok: false, error: "unknown context.zoom" });
    expect(validateReport(report({ context: { install: "0123456789abcdef" } }))).toEqual({ ok: false, error: "unknown context.install" });
    expect(validateReport(v2({ extra: 1 }))).toEqual({ ok: false, error: "unknown context.extra" });
    expect(validateReport(v2({ zoom: 30 }))).toEqual({ ok: false, error: "bad context.zoom" });
    expect(validateReport(v2({ lat: "49" }))).toEqual({ ok: false, error: "bad context.lat" });
    expect(validateReport(v2({ lon: -200 }))).toEqual({ ok: false, error: "bad context.lon" });
    expect(validateReport(v2({ install: "me@example.org" }))).toEqual({ ok: false, error: "bad context.install" });
    expect(validateReport(v2({ layer: "x".repeat(LIMITS.field + 1) }))).toEqual({ ok: false, error: "bad context.layer" });
  });
});

// T609 W1: one IPv6 line owns 2^64 addresses — every limit was walked around by changing the low 64 bits; no daily total
describe("limits that hold (T609 W1)", () => {
  it("ipKey: IPv6 by its /64 in every spelling; IPv4 and v4-mapped as the IPv4", async () => {
    const { ipKey } = await import("../src/reports");
    expect(ipKey("203.0.113.9")).toBe("203.0.113.9");
    expect(ipKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
    const a = ipKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    expect(a).toBe("2001:db8:1:2::/64");
    expect(ipKey("2001:0db8:0001:0002::1")).toBe(a);
    expect(ipKey("2001:DB8:1:2:ffff::")).toBe(a);
    expect(ipKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipKey("2001:db8:1:3::1")).not.toBe(a);
  });
  it("a new address in the same /64 is the same caller", async () => {
    const BUCKET = new MemBucket();
    const send = (ip: string, t: string) => handleReport(new Request("https://w/report", { method: "POST", body: JSON.stringify(report({ id: Math.random().toString(16).slice(2, 10).padEnd(16, "0") })), headers: { "CF-Connecting-IP": ip } }), { BUCKET, REPORT_SALT: SALT }, at(t));
    expect((await send("2001:db8:1:2::1", "2026-10-28T20:00:00Z")).status).toBe(201);
    expect((await send("2001:db8:1:2::2", "2026-10-28T20:00:03Z")).status).toBe(429);   // inside the 10 s gap
  });
  it("the day's total from everyone: past it a 429, the total is marked, and the gauge run tells the owner once", async () => {
    const { capEvents, REPORTS_PER_DAY_TOTAL, totalKey } = await import("../src/reports");
    const BUCKET = new MemBucket();
    BUCKET.m.set(totalKey("private/reports/limits/", "2026-10-28"), JSON.stringify({ day: "2026-10-28", n: REPORTS_PER_DAY_TOTAL }));
    const r = await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"));
    expect(r.status).toBe(429);
    expect([...BUCKET.m.keys()].some((k) => k.startsWith("private/reports/2026"))).toBe(false);
    const ev = await capEvents(BUCKET, at("2026-10-28T21:00:00Z"), "x");
    expect(ev.map((e) => [e.key, e.urgent])).toEqual([["cap:private/reports/limits/:2026-10-28", true]]);
  });
  it("a counter that cannot be read is a 503 (the app keeps the report), never a fresh count", async () => {
    const BUCKET = new MemBucket();
    const get = BUCKET.get.bind(BUCKET);
    BUCKET.get = async (k: string) => { if (k.includes("/limits/")) throw new Error("R2 down"); return get(k); };
    const r = await handleReport(post(report()), { BUCKET, REPORT_SALT: SALT }, at("2026-10-28T20:00:00Z"));
    expect(r.status).toBe(503);
  });
  it("the digest says 'and N more' past MAX_LINES_PER_KIND", async () => {
    const { MAX_LINES_PER_KIND } = await import("../src/email");
    const evs = Array.from({ length: MAX_LINES_PER_KIND + 7 }, (_, i) => ({ key: `report:${i}`, kind: "report" as const, title: `r${i}`, text: "t", at: "x" }));
    const [m] = compose(evs, true);
    expect(m!.text).toContain("…and 7 more: Review app → Reports (Sync).");
    expect(m!.keys).toHaveLength(MAX_LINES_PER_KIND + 7);
  });
});

// T609 W10: GET /reports stopped at 500 / 366 days and skipped unreadable objects without saying so
it("(T609 W10) a cut or partly unreadable list says so", async () => {
  const { listReportsCounted } = await import("../src/reports");
  const BUCKET = new MemBucket();
  for (const id of ["aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb", "cccccccccccccccc"])
    BUCKET.m.set(`private/reports/2026-10-28/${id}.json`, JSON.stringify({ id, received: "2026-10-28T10:00:00Z" }));
  BUCKET.m.set("private/reports/2026-10-28/dddddddddddddddd.json", "{broken");
  const all = await listReportsCounted(BUCKET, "2026-10-01", at("2026-10-29T00:00:00Z"));
  expect([all.reports.length, all.truncated, all.skipped]).toEqual([3, false, 1]);
  const cut = await listReportsCounted(BUCKET, "2026-10-01", at("2026-10-29T00:00:00Z"), 2);
  expect([cut.reports.length, cut.truncated]).toEqual([2, true]);
  // (T558 item 7) the store is listed whole, so a `since` years back leaves nothing out (it stopped at 366 days)
  const old = await listReportsCounted(BUCKET, "2024-01-01", at("2026-10-29T00:00:00Z"));
  expect([old.reports.length, old.truncated]).toEqual([3, false]);
});

// T558 item 7: the review tool asks for 180 days and waited over 30 s: two list requests a day, then one read at a time
describe("(T558) a long range is read in few requests", () => {
  const now = at("2026-12-22T20:00:00Z");
  const dayBack = (i: number) => new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10);
  /** pages of 1000 keys like R2, counting the list requests and the reads open at once */
  class SlowBucket extends MemBucket {
    lists = 0; open = 0; most = 0;
    override async get(k: string) {
      this.most = Math.max(this.most, ++this.open);
      await new Promise((r) => setTimeout(r, 0));
      this.open--;
      return super.get(k);
    }
    override async list(o: { prefix: string; cursor?: string }) {
      this.lists++;
      const all = (await super.list(o)).objects, from = Number(o.cursor ?? 0), more = from + 1000 < all.length;
      return { objects: all.slice(from, from + 1000), truncated: more, ...(more ? { cursor: String(from + 1000) } : {}) };
    }
  }
  const put = (b: MemBucket, day: string, n: number, prefix = "private/reports/") => {
    const id = n.toString(16).padStart(16, "0");
    b.m.set(`${prefix}${day}/${id}.json`, JSON.stringify({ id, received: `${day}T10:00:00Z` }));
  };

  it("180 days take one request a store page, six reads at once, and lose nothing", async () => {
    const { listReportsCounted } = await import("../src/reports");
    const B = new SlowBucket();
    for (let i = 0; i <= 181; i++) { put(B, dayBack(i), i); put(B, dayBack(i), 1000 + i, "private/reports-test/"); }
    for (let i = 0; i < 1500; i++) B.m.set(`private/reports/limits/${i}.json`, "{}");            // two pages, no reports
    const got = await listReportsCounted(B, dayBack(180), now, 500, true);
    expect([got.reports.length, got.truncated, got.skipped]).toEqual([362, false, 0]);
    expect([got.reports[0]!.received.slice(0, 10), got.reports.at(-1)!.received.slice(0, 10)]).toEqual([dayBack(0), dayBack(180)]);
    expect(got.reports.filter((r) => r.test)).toHaveLength(181);
    expect([B.lists, B.most]).toEqual([3, 6]);
  });

  it("a day that fills the list exactly, with older days behind it, is cut and says so", async () => {
    const { listReportsCounted } = await import("../src/reports");
    const B = new MemBucket();
    put(B, dayBack(0), 1); put(B, dayBack(0), 2); put(B, dayBack(5), 3);
    const cut = await listReportsCounted(B, dayBack(180), now, 2);
    expect([cut.reports.map((r) => r.received.slice(0, 10)), cut.truncated]).toEqual([[dayBack(0), dayBack(0)], true]);
    expect((await listReportsCounted(B, dayBack(180), now, 3)).truncated).toBe(false);
  });

  it("reports on the store's second page are read once each, and a day after today is left out", async () => {
    const { listReportsCounted } = await import("../src/reports");
    const B = new SlowBucket();
    for (let i = 0; i < 1001; i++) put(B, dayBack(i < 1000 ? 2 : 1), i);                          // the newest is alone on page two
    put(B, dayBack(-1), 5000);
    const got = await listReportsCounted(B, dayBack(180), now, 2000);
    expect([got.reports.length, new Set(got.reports.map((r) => r.id)).size, got.truncated, B.lists]).toEqual([1001, 1001, false, 2]);
    expect(got.reports[0]!.received).toBe(`${dayBack(1)}T10:00:00Z`);
  });

  it("a stored report that holds nothing is counted as skipped, a test one too", async () => {
    const { listReportsCounted } = await import("../src/reports");
    const B = new MemBucket();
    put(B, dayBack(0), 1);
    for (const p of ["reports", "reports-test"]) B.m.set(`private/${p}/${dayBack(0)}/${"0".repeat(15)}2.json`, "null");
    const got = await listReportsCounted(B, dayBack(180), now, 500, true);
    expect([got.reports.length, got.truncated, got.skipped]).toEqual([1, false, 2]);
  });
});

// T609 W19: on staging anyone may tag `test: true`; the test store had no bound
it("(T609 W19) the staging test store has its own daily total; the real one is untouched", async () => {
  const { TEST_PER_DAY_TOTAL, TEST_TOTAL_PREFIX, totalKey } = await import("../src/reports");
  const BUCKET = new MemBucket();
  BUCKET.m.set(totalKey(TEST_TOTAL_PREFIX("private/reports/limits/"), "2026-10-28"), JSON.stringify({ day: "2026-10-28", n: TEST_PER_DAY_TOTAL }));
  const r = await handleReport(post(report({ test: true })), { BUCKET, REPORT_SALT: SALT, FEEDS_ENV: "staging" }, at("2026-10-28T20:00:00Z"));
  expect(r.status).toBe(429);
  expect(BUCKET.m.has("private/reports/limits/_total-2026-10-28.json")).toBe(false);
  expect([...BUCKET.m.keys()].some((k) => k.startsWith("private/reports-test/"))).toBe(false);
});
