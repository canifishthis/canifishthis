// T2174: the morning look at our own river forecast. The worker starts the day's run once, once more when it brought nothing, tells the
// owner when it stays missing, and does nothing at all while RIFFLE_RUN is not "on".
import { afterEach, describe, expect, it, vi } from "vitest";
import { join } from "node:path";
import { shardKeyOfStation } from "../../../packages/core/src/gaugeShards";
import { fixtureFetch, loadRecording, readTree } from "../parity/gauges/node";
import { addDays } from "../src/gauges/time";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import worker from "../src/index";
import { BUTTON, checkRiffle, LATEST_KEY, wholeDay, WORKFLOW } from "../src/riffle";
import type { R2BucketLike } from "../src/io";

class MemBucket implements R2BucketLike {
  m = new Map<string, string>();
  async head(k: string) { return this.m.has(k) ? {} : null; }
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => v, etag: "e" }; }
  async put(k: string, b: string) { this.m.set(k, b); }
  async delete(k: string | string[]) { for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) {
    return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).sort().map((key) => ({ key })), truncated: false };
  }
}

const store = (o: Record<string, string> = {}) => {
  const m = new Map(Object.entries(o));
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, b: string) => void m.set(k, b) };
};
const posts = (status = 204) => {
  const calls: { url: string; body: unknown }[] = [];
  return { calls, f: async (url: string, init?: RequestInit) => { calls.push({ url, body: JSON.parse(String(init!.body)) }); return new Response(status === 204 ? null : "no", { status }); } };
};
const result = (day: unknown, without: unknown = [], format: string = FEED_FORMATS.riffleRun) => store({ [LATEST_KEY]: JSON.stringify({ format, day, without }) });
const TOKEN = { GITHUB_DISPATCH_TOKEN: "t" };
const at = (h: number, m = 12) => new Date(Date.UTC(2027, 0, 5, h, m));

describe("wholeDay", () => {
  it("is yesterday in Pacific standard time once 11:00 UTC has passed, the day before until then", () => {
    expect([wholeDay(at(10, 59)), wholeDay(at(11, 0)), wholeDay(at(12)), wholeDay(at(18)), wholeDay(new Date("2027-07-01T12:12:00Z"))])
      .toEqual(["2027-01-03", "2027-01-04", "2027-01-04", "2027-01-04", "2027-06-30"]);
  });
});

describe("checkRiffle", () => {
  it("no result of yesterday: starts the run for that day once, and says nothing", async () => {
    for (const b of [store(), result("2027-01-03")]) {
      const g = posts(), s = store();
      expect(await checkRiffle(TOKEN, g.f, b, s, at(12))).toEqual([]);
      expect(await checkRiffle(TOKEN, g.f, b, s, at(13))).toEqual([]);
      expect(g.calls).toEqual([{ url: `https://api.github.com/repos/canifishthis/canifishthis/actions/workflows/${WORKFLOW}/dispatches`,
                                 body: { ref: "main", inputs: { upload: "true", day: "2027-01-04" } } }]);
    }
  });

  it("yesterday's result is there: nothing started, nothing said", async () => {
    const g = posts();
    expect(await checkRiffle(TOKEN, g.f, result("2027-01-04"), store(), at(13))).toEqual([]);
    expect(g.calls).toHaveLength(0);
  });

  it("nothing after two hours: one more start; still nothing: told, and not started again", async () => {
    const g = posts(), s = store(), b = result("2027-01-02");
    await checkRiffle(TOKEN, g.f, b, s, at(12));
    expect(await checkRiffle(TOKEN, g.f, b, s, at(14))).toEqual([]);
    expect(g.calls).toHaveLength(2);
    expect(await checkRiffle(TOKEN, g.f, b, s, at(15))).toEqual([]);
    const [e] = await checkRiffle(TOKEN, g.f, b, s, at(16));
    expect(g.calls).toHaveLength(2);
    expect(e).toMatchObject({ key: "riffle:2027-01-04:overdue", kind: "health", urgent: false, title: "RIFFLE has no forecast from 2027-01-04" });
    expect(e!.text).toContain("The last one is from 2027-01-02.");
    expect(e!.text).toContain(BUTTON);
  });

  it("a cron some seconds early still makes the second start, and the words say the two hours it had", async () => {
    const g = posts(), s = store(), b = store(), late = new Date(at(12).getTime() + 40_000), look = (h: number) => checkRiffle(TOKEN, g.f, b, s, new Date(at(h).getTime() - 20_000));
    await checkRiffle(TOKEN, g.f, b, s, late);
    for (const h of [13, 14, 15]) expect(await look(h)).toEqual([]);
    expect(g.calls).toHaveLength(2);
    expect((await look(16))[0]!.key).toBe("riffle:2027-01-04:overdue");
  });

  it("a refused start is tried again at the next look", async () => {
    const s = store(), bad = posts(502), good = posts();
    const [e] = await checkRiffle(TOKEN, bad.f, store(), s, new Date(at(12).getTime() + 40_000));
    expect(e!.text).toContain("It tries again every hour until 18:12 UTC");
    expect(await checkRiffle(TOKEN, good.f, store(), s, at(13))).toEqual([]);
    expect([bad.calls.length, good.calls.length]).toEqual([1, 1]);
    // the second start refused: the words give the run's own two hours
    const [f] = await checkRiffle(TOKEN, bad.f, store(), s, at(15));
    expect(f!.text).toContain("did not finish its work within 2 h");
    await checkRiffle(TOKEN, good.f, store(), s, at(16));
    expect(good.calls).toHaveLength(2);
  });

  it("stand-ins are told once a month for each kind, as news that needs nothing", async () => {
    const evs = await checkRiffle(TOKEN, posts().f, result("2027-01-04", ["final rain 2027-01-02", "final rain 2027-01-03", "hrdps"]), store(), at(13));
    expect(evs.map((e) => [e.key, e.need])).toEqual([["riffle-without:final rain:2027-01", "fyi"], ["riffle-without:hrdps:2027-01", "fyi"]]);
    expect(evs[0]!.text).toContain("final rain 2027-01-02, final rain 2027-01-03, hrdps");
  });

  it("a start GitHub refuses, and a missing token, are told", async () => {
    const [e] = await checkRiffle(TOKEN, posts(422).f, store(), store(), at(12));
    expect(e!.key).toBe("riffle:2027-01-04:failed");
    expect(e!.text).toContain("GitHub answered 422");
    const g = posts();
    expect((await checkRiffle({}, g.f, store(), store(), at(12)))[0]!.key).toBe("riffle:2027-01-04:no-token");
    expect(g.calls).toHaveLength(0);
  });

  it("a result of another shape throws and starts nothing", async () => {
    const g = posts();
    for (const b of [result("2027-01-04", [], "riffle-run/0"), result("2027-01-04", "hrdps"), result("2027-01-04", [1]), result(5), result("soon"), store({ [LATEST_KEY]: "{nope" })])
      await expect(checkRiffle(TOKEN, g.f, b, store(), at(12))).rejects.toThrow(LATEST_KEY);
    expect(g.calls).toHaveLength(0);
  });
});

describe("the switch", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const run = async (RIFFLE_RUN: string | undefined) => {
    const calls: string[] = [], BUCKET = new MemBucket(), jobs: Promise<unknown>[] = [];
    vi.stubGlobal("fetch", async (u: string | URL | Request) => { calls.push(String(u instanceof Request ? u.url : u)); return new Response(null, { status: 204 }); });
    await worker.scheduled({ cron: "12 12-18 * * *" }, { BUCKET, GITHUB_DISPATCH_TOKEN: "t", RIFFLE_RUN } as never, { waitUntil: (p) => void jobs.push(p) });
    const out = await jobs[0];
    return { calls, keys: [...BUCKET.m.keys()], out };
  };

  it("anything but \"on\": no request, nothing written", async () => {
    for (const v of [undefined, "off", "ON", "1"]) expect(await run(v)).toEqual({ calls: [], keys: [], out: { ok: true, off: true } });
  });

  it("\"on\": the cron starts the run and keeps the record of it", async () => {
    const r = await run("on");
    expect(r.calls).toEqual([expect.stringContaining(`/workflows/${WORKFLOW}/dispatches`)]);
    expect(r.keys).toContain(`private/feeds/dispatch/${WORKFLOW}.json`);
    expect(r.out).toMatchObject({ ok: true, events: [] });
  });

  it("a result it cannot read is a failed look, told, and answers 500", async () => {
    const told: string[] = [], BUCKET = new MemBucket();
    vi.stubGlobal("fetch", async (_: unknown, init?: RequestInit) => { told.push(String(init?.body)); return new Response("ok"); });
    BUCKET.m.set(LATEST_KEY, "{nope");
    const r = await worker.fetch(new Request("https://w/run/riffle", { method: "POST", headers: { Authorization: "Bearer t" } }),
      { BUCKET, RUN_TOKEN: "t", RIFFLE_RUN: "on", GITHUB_DISPATCH_TOKEN: "t" } as never);
    expect(r.status).toBe(500);
    expect(await r.json()).toMatchObject({ ok: false, error: expect.stringContaining(LATEST_KEY) });
    expect([...BUCKET.m.keys()].some((k) => k.includes("dispatch"))).toBe(false);
  });

  it("a start that failed is told also when the check against the river stumbles; its alarm reaches the owner too", async () => {
    const look = async (files: Record<string, string>, status: number) => {
      const BUCKET = new MemBucket();
      for (const [k, v] of Object.entries(files)) BUCKET.m.set(k, v);
      vi.stubGlobal("fetch", async () => new Response(status === 204 ? null : "no", { status }));
      const r = await worker.fetch(new Request("https://w/run/riffle", { method: "POST", headers: { Authorization: "Bearer t" } }), { BUCKET, RUN_TOKEN: "t", RIFFLE_RUN: "on", GITHUB_DISPATCH_TOKEN: "t" } as never);
      return [r.status, (await r.json() as { told: object }), BUCKET] as const;
    };
    const day = wholeDay(new Date()), old = { format: FEED_FORMATS.riffleRun, day: addDays(day, -1), without: [] };
    const [status, , b] = await look({ [LATEST_KEY]: JSON.stringify(old) }, 401);   // refused start, and a file with no flows
    expect(status).toBe(500);
    const outbox = [...b.m.entries()].filter(([k]) => k.startsWith("private/feeds/notify/")).map(([, v]) => v).join();
    expect(outbox).toContain(`riffle:${day}:failed`);
    expect(outbox).toContain("riffle-look-failed:");
    // three worse days: in the outbox
    const ids = Array.from({ length: 100 }, (_, i) => `08AA${String(i).padStart(3, "0")}`), from = addDays(day, -2);
    const doc = (d: string) => JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: new Date().toISOString(), day: d, days: Array.from({ length: 9 }, (_, i) => addDays(d, i + 1)), without: [], stations: Object.fromEntries(ids.map((s) => [s, { flow: Array(9).fill(99) }])) });
    const files: Record<string, string> = { [LATEST_KEY]: doc(day), [`private/feeds/riffle/runs/${from}.json`]: doc(from),
      "private/feeds/riffle/check.json": JSON.stringify({ days: [-2, -1].map((n) => ({ day: addDays(day, n), n: 100, riffle: 1, noChange: 0.1 })) }) };
    for (const st of ids) { const k = `feeds/live/${shardKeyOfStation(st)}`, was = files[k] ? JSON.parse(files[k]!) : {}; files[k] = JSON.stringify({ ...was, [st]: JSON.stringify({ daily: [[from, 1, 10], [day, 1, 11]] }) }); }
    const [ok, , c] = await look(files, 204);
    expect(ok).toBe(200);
    expect([...c.m.entries()].filter(([k]) => k.startsWith("private/feeds/notify/")).map(([, v]) => v).join()).toContain(`riffle-worse:${from}`);
  });

  it("the gauge run reads our forecast only when a switch is on, and offers it only when RIFFLE_SHOW is", async () => {
    const FIX = join(__dirname, "fixtures/gauges"), rec = loadRecording(FIX), now = Date.parse(rec.now);
    vi.useFakeTimers({ now, toFake: ["Date"] });
    vi.stubGlobal("fetch", fixtureFetch(rec).fetch);
    for (const m of ["log", "error"] as const) vi.spyOn(console, m).mockImplementation(() => {});
    try {
      for (const [env, asked, offered] of [[{}, false, undefined], [{ RIFFLE_RUN: "off", RIFFLE_SHOW: "off" }, false, undefined], [{ RIFFLE_RUN: "on", RIFFLE_SHOW: "off" }, true, undefined], [{ RIFFLE_SHOW: "on" }, true, ["CLEVER", "COFFEE", "ELF"]]] as const) {
        const BUCKET = new MemBucket(), gets: string[] = [], get = BUCKET.get.bind(BUCKET);
        for (const [k, v] of readTree(join(FIX, "seed/feed"))) BUCKET.m.set(`feeds/live/${k}`, v);
        for (const [k, v] of readTree(join(FIX, "seed/priv"))) BUCKET.m.set(`private/feeds/gauges/${k}`, v);
        BUCKET.get = async (k) => { gets.push(k); return get(k); };
        const r = await worker.fetch(new Request("https://w/run/gauges", { method: "POST", headers: { Authorization: "Bearer t" } }), { BUCKET, RUN_TOKEN: "t", ...env } as never);
        const out = await r.json() as { riffleRefused?: string };
        expect(gets.includes(LATEST_KEY), JSON.stringify(env)).toBe(asked);
        expect(JSON.stringify(out).includes("no run has been kept yet")).toBe(asked);
        expect(JSON.parse(BUCKET.m.get("feeds/live/index.json")!).models).toEqual(offered);
        expect(BUCKET.m.has("feeds/live/models.json")).toBe(offered !== undefined);
        const last = JSON.parse(BUCKET.m.get("private/feeds/status.json")!).feeds.gauges.lastRun;      // what /status and the alert read
        expect([last.counts.models, last.held.filter((h: { where: string }) => h.where === "RIFFLE")]).toEqual(offered ? [3, [{ where: "RIFFLE", why: expect.stringContaining("no run has been kept yet") }]] : [undefined, []]);
      }
    } finally { vi.useRealTimers(); }
  }, 30_000);

  it("the route needs the token", async () => {
    const post = (auth: string, RIFFLE_RUN: string) => worker.fetch(new Request("https://w/run/riffle", { method: "POST", headers: { Authorization: `Bearer ${auth}` } }),
      { BUCKET: new MemBucket(), RUN_TOKEN: "t", RIFFLE_RUN } as never);
    expect((await post("no", "on")).status).toBe(403);
    expect(await (await post("t", "off")).json()).toEqual({ ok: true, off: true });
  });
});
