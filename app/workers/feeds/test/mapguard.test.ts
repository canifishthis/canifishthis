// T1386: the Mapbox usage guard — a phone's map start counted per install per month, the owner's three-step switch, and
// the hourly check that tells the owner at 25 / 50 / 75 % of Mapbox's free 25,000 monthly users, once per mark per month.
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../src/index";
import { ID_KEEP_DAYS, IDS_PREFIX, MAP_PER_DAY, MAU_FREE, MONTHS_PREFIX, SWITCH_KEY, checkMapGuard, countMonth, handleMapStart, markEvents, marksReached, purgeMapGuard } from "../src/mapguard";
import type { R2BucketLike } from "../src/io";
import { personalKind } from "../src/backup";
import { capEvents, LIMIT_PREFIXES, MAP_NEW_PER_DAY_TOTAL, sha256hex, totalKey } from "../src/reports";

const SALT = "test-salt";
class MemBucket implements R2BucketLike {
  m = new Map<string, string>();
  up = new Map<string, Date>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => v, etag: `"${v.length}"` }; }
  async put(k: string, b: string) { this.m.set(k, b); }
  async delete(k: string | string[]) { for (const x of [k].flat()) { this.m.delete(x); this.up.delete(x); } }
  async list(o: { prefix: string; cursor?: string; limit?: number }) {
    const all = [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort();
    const from = o.cursor ? Number(o.cursor) : 0, n = o.limit ?? 1000;
    const page = all.slice(from, from + n);
    return { objects: page.map((key) => ({ key, uploaded: this.up.get(key) })), truncated: from + n < all.length, cursor: String(from + n) };
  }
}
const ID = "0123456789abcdef";
const idN = (n: number) => n.toString(16).padStart(16, "0");
const NOW = new Date("2026-12-15T12:00:00Z");
let ipN = 0;   // each call its own address: the per-address gap is the limiter's test, not every test's
const post = (id: unknown, ip = `203.0.113.${(ipN = ipN % 250 + 1)}`, had?: unknown) => new Request("https://w.example/map/start", {
  method: "POST", body: JSON.stringify(had === undefined ? { id } : { id, had }), headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip } });
const env = (b: MemBucket, extra: Record<string, unknown> = {}) => ({ BUCKET: b, REPORT_SALT: SALT, RUN_TOKEN: "tok", ...extra }) as never;
const months = (b: MemBucket, month = "2026-12") => [...b.m.keys()].filter((k) => k.startsWith(`${MONTHS_PREFIX}${month}/`));
const ids = (b: MemBucket) => [...b.m.keys()].filter((k) => k.startsWith(IDS_PREFIX));
const setStep = (b: MemBucket, step: number) => b.m.set(SWITCH_KEY, JSON.stringify({ step, at: NOW.toISOString() }));
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("POST /map/start", () => {
  it("answers 503 without REPORT_SALT, like POST /report, and stores nothing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const b = new MemBucket();
    const r = await handleMapStart(post(ID), { BUCKET: b } as never, NOW);
    expect(r.status).toBe(503);
    expect(b.m.size).toBe(0);
  });

  it("refuses a bad id and a non-POST", async () => {
    const b = new MemBucket();
    for (const bad of [undefined, 5, "", "xyz", ID.toUpperCase(), ID + "0"]) expect((await handleMapStart(post(bad), env(b), NOW)).status).toBe(400);
    expect(b.m.size).toBe(0);
    expect((await worker.fetch(new Request("https://w.example/map/start"), env(b))).status).toBe(405);
  });

  it("counts an install once a month, keeps the hash and never the id", async () => {
    const b = new MemBucket();
    const first = await handleMapStart(post(ID), env(b), NOW);
    expect(await first.json()).toEqual({ ok: true, step: 0, admitted: true });
    await handleMapStart(post(ID), env(b), new Date("2026-12-20T00:00:00Z"));
    expect(months(b)).toHaveLength(1);
    expect(ids(b)).toHaveLength(1);
    expect([...b.m.keys()].some((k) => k.includes(ID))).toBe(false);
    expect([...b.m.values()].some((v) => v.includes(ID))).toBe(false);
    await handleMapStart(post(ID), env(b), new Date("2027-01-02T00:00:00Z"));
    expect(months(b, "2027-01")).toHaveLength(1);
    expect(ids(b)).toHaveLength(1);
    expect(await countMonth(b, "2026-12")).toEqual({ count: 1, atLeast: false });
  });

  it("step 1 still draws the map (the app turns satellite and offline saves off)", async () => {
    const b = new MemBucket(); setStep(b, 1);
    expect(await (await handleMapStart(post(ID), env(b), NOW)).json()).toEqual({ ok: true, step: 1, admitted: true });
  });

  it("step 2: an install already known keeps its map; a new one gets none and nothing is stored for it", async () => {
    const b = new MemBucket();
    await handleMapStart(post(ID), env(b), NOW);
    setStep(b, 2);
    expect(await (await handleMapStart(post(ID), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: true });
    const before = new Map(b.m);
    expect(await (await handleMapStart(post(idN(7)), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: false });
    expect([...b.m.keys()].filter((k) => !before.has(k)).every((k) => k.startsWith("private/mapguard/limits/"))).toBe(true);   // only a rate counter is new
    expect(ids(b)).toHaveLength(1);
    expect(months(b)).toHaveLength(1);
  });

  it("step 2: a phone that says it has drawn a map before keeps it, and is recorded (a forged flag only gains a map)", async () => {
    const b = new MemBucket(); setStep(b, 2);
    expect(await (await handleMapStart(post(idN(9), undefined, true), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: true });
    expect(ids(b)).toHaveLength(1);
    expect(months(b)).toHaveLength(1);
    // the next ask needs no flag: it is known now
    expect(await (await handleMapStart(post(idN(9)), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: true });
    // only a real `true` counts
    for (const had of [false, "true", 1, null]) expect(await (await handleMapStart(post(idN(10), undefined, had), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: false });
  });

  it("step 2 with the day's new-install cap full: a phone that has drawn a map still keeps it (not recorded); step 3 still pauses it", async () => {
    const b = new MemBucket(); setStep(b, 2);
    b.m.set(totalKey(LIMIT_PREFIXES[3], "2026-12-15"), JSON.stringify({ day: "2026-12-15", n: MAP_NEW_PER_DAY_TOTAL }));
    expect(await (await handleMapStart(post(idN(11), undefined, true), env(b), NOW)).json()).toEqual({ ok: true, step: 2, admitted: true });
    expect(ids(b)).toHaveLength(0);
    setStep(b, 3);
    expect(await (await handleMapStart(post(idN(11), undefined, true), env(b), NOW)).json()).toEqual({ ok: true, step: 3, admitted: false });
  });

  it("step 3: every phone map is paused, known or not", async () => {
    const b = new MemBucket();
    await handleMapStart(post(ID), env(b), NOW);
    setStep(b, 3);
    expect(await (await handleMapStart(post(ID), env(b), NOW)).json()).toEqual({ ok: true, step: 3, admitted: false });
  });

  it("a switch that cannot be read is a 503 (the phone keeps its last answer), never 'off'", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const b = new MemBucket(); b.m.set(SWITCH_KEY, "{not json");
    expect((await handleMapStart(post(ID), env(b), NOW)).status).toBe(503);
    b.m.set(SWITCH_KEY, JSON.stringify({ step: 9 }));
    expect((await handleMapStart(post(ID), env(b), NOW)).status).toBe(503);
  });

  it("many phones behind one address (carrier NAT, shared Wi-Fi) are all counted: no gap, a far looser per-address limit", async () => {
    const b = new MemBucket();
    for (let i = 1; i <= 50; i++) expect((await handleMapStart(post(idN(i), "192.0.2.1"), env(b), NOW)).status).toBe(200);
    expect(months(b)).toHaveLength(50);
    const c = new MemBucket();
    c.m.set(`${LIMIT_PREFIXES[3]}2026-12-15/${(await sha256hex(`${SALT}:192.0.2.1`)).slice(0, 32)}.json`, JSON.stringify({ last: NOW.getTime(), day: "2026-12-15", n: MAP_PER_DAY }));
    expect((await handleMapStart(post(idN(1), "192.0.2.1"), env(c), NOW)).status).toBe(429);   // a real flood from one address still stops
  });

  it("limits the day's total of NEW installs from everyone", async () => {
    const b = new MemBucket();
    const b2 = new MemBucket();
    b2.m.set(totalKey(LIMIT_PREFIXES[3], "2026-12-15"), JSON.stringify({ day: "2026-12-15", n: MAP_NEW_PER_DAY_TOTAL }));
    expect((await handleMapStart(post(idN(3)), env(b2), NOW)).status).toBe(429);
    expect(ids(b2)).toHaveLength(0);
    // a known install is not a new one: it still gets its answer when the day's total is full
    const b3 = new MemBucket();
    await handleMapStart(post(idN(4)), env(b3), NOW);
    b3.m.set(totalKey(LIMIT_PREFIXES[3], "2026-12-15"), JSON.stringify({ day: "2026-12-15", n: MAP_NEW_PER_DAY_TOTAL }));
    expect((await handleMapStart(post(idN(4)), env(b3), new Date(NOW.getTime() + 5000))).status).toBe(200);
    // the flood is told to the owner (the refusal above marked the day's total capped)
    expect((await capEvents(b2, NOW, NOW.toISOString())).map((e) => e.title).join("\n")).toMatch(/new map installs/);
  });

  it("is never backed up", () => {
    for (const k of [`${IDS_PREFIX}abc.json`, `${MONTHS_PREFIX}2026-12/abc`, "private/mapguard/limits/x.json"]) expect(personalKind(k)).toBe("never");
  });
});

describe("POST /run/mapguard (the owner's switch)", () => {
  const run = (b: MemBucket, q = "", token: string | null = "tok") => worker.fetch(new Request(`https://w.example/run/mapguard${q}`, {
    method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} }), env(b));

  it("needs the run token", async () => {
    const b = new MemBucket();
    expect((await run(b, "?step=3", null)).status).toBe(403);
    expect((await run(b, "?step=3", "wrong")).status).toBe(403);
    expect(b.m.has(SWITCH_KEY)).toBe(false);
  });

  it("sets 0-3 without a release, reads with no step, refuses the rest", async () => {
    const b = new MemBucket();
    expect((await (await run(b)).json() as { step: number }).step).toBe(0);
    for (const s of [1, 2, 3, 0]) expect(await (await run(b, `?step=${s}`)).json()).toMatchObject({ ok: true, step: s });
    expect((await run(b, "?step=4")).status).toBe(400);
    expect((await run(b, "?step=x")).status).toBe(400);
    await run(b, "?step=2");
    expect(JSON.parse(b.m.get(SWITCH_KEY)!).step).toBe(2);
  });

  it("the phone's next answer follows the switch at once", async () => {
    const b = new MemBucket();
    await run(b, "?step=3");
    expect(await (await handleMapStart(post(ID), env(b), NOW)).json()).toEqual({ ok: true, step: 3, admitted: false });
  });
});

describe("the hourly count tells the owner at 25 / 50 / 75 % (fake counts)", () => {
  const seed = (b: MemBucket, n: number, month = "2026-12", from = 0) => { for (let i = from; i < from + n; i++) b.m.set(`${MONTHS_PREFIX}${month}/${idN(i + 1)}`, ""); };
  const hourly = (b: MemBucket, now: Date, sent: string[]) => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(now);   // scheduled() reads the clock: give it the test's date
    vi.stubGlobal("fetch", async (_u: string, i: RequestInit) => { sent.push(String(i.body)); return new Response("ok", { status: 200 }); });
    return worker.scheduled({ cron: "20 * * * *" }, { ...(env(b) as object), FEED_NOTIFY_URL: "https://hooks.example/notify" } as never, { waitUntil: (p: Promise<unknown>) => { pending.push(p); } });
  };
  const pending: Promise<unknown>[] = [];
  const flush = async () => { await Promise.all(pending.splice(0)); };

  it("the marks are 6,250 / 12,500 / 18,750 of 25,000", () => {
    expect(MAU_FREE).toBe(25_000);
    expect([0, 6249].map(marksReached)).toEqual([[], []]);
    expect(marksReached(6250)).toEqual([25]);
    expect(marksReached(12_500)).toEqual([25, 50]);
    expect(marksReached(25_000)).toEqual([25, 50, 75]);
  });

  it("one message per mark, once per mark per month, and again next month", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const b = new MemBucket(); const sent: string[] = [];
    seed(b, 6249);
    await hourly(b, NOW, sent); await flush();
    expect(sent).toHaveLength(0);
    seed(b, 1, "2026-12", 6249);                                    // 6,250
    await hourly(b, NOW, sent); await flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatch(/25%/);
    await hourly(b, NOW, sent); await flush();                       // the next hour: nothing again
    expect(sent).toHaveLength(1);
    seed(b, 6250, "2026-12", 6250);                                 // 12,500
    await hourly(b, NOW, sent); await flush();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatch(/50%/);
    seed(b, 6250, "2026-12", 12_500);                               // 18,750
    await hourly(b, NOW, sent); await flush();
    expect(sent).toHaveLength(3);
    expect(sent[2]).toMatch(/75%/);
    expect(sent[2]).toMatch(/run\/mapguard\?step=1/);              // the owner is told the exact command
    await hourly(b, NOW, sent); await flush();
    expect(sent).toHaveLength(3);
    // a new month starts at zero and tells its marks again
    seed(b, 6250, "2027-01");
    await hourly(b, new Date("2027-01-03T12:20:00Z"), sent); await flush();
    expect(sent).toHaveLength(4);
    expect(sent[3]).toMatch(/25%/);
    const events = markEvents("2027-01", 6250, 0, "2027-01-03T12:20:00Z");
    expect(events.map((e) => e.key)).toEqual(["mapguard:2027-01:25"]);
  });

  it("checkMapGuard keeps the count, hands over the marks and says how it failed", async () => {
    const b = new MemBucket(); seed(b, 12_500);
    const told: string[][] = [];
    const r = await checkMapGuard(b, NOW, async (e) => { told.push(e.map((x) => x.key)); });
    expect(r).toMatchObject({ ok: true, month: "2026-12", count: 12_500, marks: [25, 50], step: 0 });
    expect(told).toEqual([["mapguard:2026-12:25", "mapguard:2026-12:50"]]);
    expect(JSON.parse(b.m.get("private/mapguard/count.json")!)).toMatchObject({ count: 12_500 });
    const bad = await checkMapGuard(b, NOW, async () => { throw new Error("outbox down"); });
    expect(bad).toMatchObject({ ok: false, error: "outbox down" });
  });

  it("a mark is the owner's message even in digest mode (urgent)", () => {
    expect(markEvents("2026-12", 6250, 0, NOW.toISOString()).every((e) => e.urgent === true && e.kind === "health")).toBe(true);
  });
});

describe("the daily purge", () => {
  it("drops month markers older than three months, and install ids not seen for 400 days", async () => {
    const b = new MemBucket();
    for (const m of ["2026-09", "2026-10", "2026-11", "2026-12"]) b.m.set(`${MONTHS_PREFIX}${m}/${idN(1)}`, "");
    b.m.set(`${IDS_PREFIX}old.json`, "{}"); b.up.set(`${IDS_PREFIX}old.json`, new Date(NOW.getTime() - (ID_KEEP_DAYS + 1) * 86_400_000));
    b.m.set(`${IDS_PREFIX}new.json`, "{}"); b.up.set(`${IDS_PREFIX}new.json`, new Date(NOW.getTime() - 30 * 86_400_000));
    const r = await purgeMapGuard(b, NOW);
    expect(r).toMatchObject({ ok: true, deleted: 2, kept: 4 });
    expect([...b.m.keys()].sort()).toEqual([`${IDS_PREFIX}new.json`, `${MONTHS_PREFIX}2026-10/${idN(1)}`, `${MONTHS_PREFIX}2026-11/${idN(1)}`, `${MONTHS_PREFIX}2026-12/${idN(1)}`]);
  });
});
