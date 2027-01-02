// T2174, T2181: the hourly look at our own river forecast. The worker starts one run for each new weather run, once more when it brought nothing, tells the
// owner when runs stay missing, and does nothing at all while RIFFLE_RUN is not "on".
import { afterEach, describe, expect, it, vi } from "vitest";
import { join } from "node:path";
import { shardKeyOfStation } from "../../../packages/core/src/gaugeShards";
import { fixtureFetch, loadRecording, readTree } from "../parity/gauges/node";
import { addDays } from "../src/gauges/time";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import worker from "../src/index";
import { button, checkRiffle, LATEST_KEY, weatherUrl, wholeDay, WORKFLOW } from "../src/riffle";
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
/** GitHub, and the weather service: `late` are the runs it does not have yet */
const posts = (status = 204, late: string[] = []) => {
  const calls: { url: string; body: any }[] = [], asked: string[] = [];
  return { calls, asked, f: async (url: string, init?: RequestInit) => {
    if (init?.method === "HEAD") { asked.push(url); return new Response(null, { status: late.some((c) => url === weatherUrl(c)) ? 404 : 200 }); }
    calls.push({ url, body: JSON.parse(String(init!.body)) });
    return new Response(status === 204 ? null : "no", { status });
  } };
};
const result = (weather: unknown, day: unknown = "2027-01-04", without: unknown = [], format: string = FEED_FORMATS.riffleRun) => store({ [LATEST_KEY]: JSON.stringify({ format, day, weather, without }) });
const TOKEN = { GITHUB_DISPATCH_TOKEN: "t" };
const at = (h: number, m = 12) => new Date(Date.UTC(2027, 0, 5, h, m));

describe("wholeDay", () => {
  it("is yesterday in Pacific standard time once 12:10 UTC has passed, the day before until then", () => {
    expect([wholeDay(at(12, 9)), wholeDay(at(12, 10)), wholeDay(at(13)), wholeDay(at(18)), wholeDay(new Date("2027-07-01T12:12:00Z"))])
      .toEqual(["2027-01-03", "2027-01-04", "2027-01-04", "2027-01-04", "2027-06-30"]);
  });
});

describe("checkRiffle", () => {
  it("production asks for its own bucket, and its alarm says so too: the form by itself says staging", async () => {
    const g = posts(500), evs = await checkRiffle({ ...TOKEN, FEEDS_ENV: "production" }, g.f, store(), store(), at(12));
    expect(g.calls[0]!.body.inputs).toEqual({ upload: "true", day: "2027-01-04", target: "production" });
    expect(evs[0]!.text).toContain('river forecast", with target: production and upload: true.');
    expect(button({ FEEDS_ENV: "production" }, true)).toMatch(/with target: production, upload: true and clarity: true\.$/);
    expect(button({ FEEDS_ENV: "staging" }, false)).toMatch(/forecast", with upload: true\.$/);
  });

  it("a new weather run is out: starts RIFFLE for it once, and says nothing", async () => {
    for (const b of [store(), result("2027-01-05T00Z", "2027-01-03")]) {
      const g = posts(), s = store();
      expect(await checkRiffle(TOKEN, g.f, b, s, at(12))).toEqual([]);
      expect(await checkRiffle(TOKEN, g.f, b, s, at(13))).toEqual([]);
      expect(g.asked[0]).toBe("https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20270105/06/atmos/gfs.t06z.pgrb2.0p25.f234.idx");
      expect(g.calls).toEqual([{ url: `https://api.github.com/repos/canifishthis/canifishthis/actions/workflows/${WORKFLOW}/dispatches`,
                                 body: { ref: "main", inputs: { upload: "true", day: "2027-01-04" } } }]);
    }
  });

  it("four starts a day where each is done in time, and none between them", async () => {
    const g = posts(), s = store(), b = result("2027-01-04T18Z", "2027-01-03"), when: number[] = [];
    for (let h = 0; h < 24; h++) {
      const n = g.calls.length;
      await checkRiffle(TOKEN, g.f, b, s, at(h));
      if (g.calls.length > n) { when.push(h); await b.put(LATEST_KEY, JSON.stringify({ format: FEED_FORMATS.riffleRun, day: g.calls[n]!.body.inputs.day, weather: `2027-01-05T${String(h - h % 6 - (h % 6 < 5 ? 6 : 0)).padStart(2, "0")}Z`, without: [] })); }
    }
    expect(when).toEqual([5, 12, 17, 23]);
    expect(g.calls.map((c) => c.body.inputs.day)).toEqual(["2027-01-03", "2027-01-04", "2027-01-04", "2027-01-04"]);
  });

  it("the newest weather's result is there: nothing asked, started or said", async () => {
    const g = posts();
    expect(await checkRiffle(TOKEN, g.f, result("2027-01-05T06Z"), store(), at(16))).toEqual([]);
    expect([g.calls.length, g.asked.length]).toEqual([0, 0]);
  });

  it("weather that is late: waits; takes the run before it where RIFFLE lacks that one; told once RIFFLE is two behind", async () => {
    const g = posts(204, ["2027-01-05T06Z"]);
    expect(await checkRiffle(TOKEN, g.f, result("2027-01-05T00Z"), store(), at(13))).toEqual([]);
    expect(g.calls).toHaveLength(0);
    // the job refuses weather from before the day is over, so the night's run is no stand-in for the day's first
    const [e0] = await checkRiffle(TOKEN, g.f, result("2027-01-04T18Z"), store(), at(13));
    expect(g.calls).toHaveLength(0);
    expect(e0!.key).toBe("riffle:2027-01-05:weather");
    const s = store(), noon = posts(204, ["2027-01-05T12Z"]);
    expect(await checkRiffle(TOKEN, noon.f, result("2027-01-05T00Z", "2027-01-03"), s, at(18))).toEqual([]);
    expect(noon.calls.map((c) => c.body.inputs.day)).toEqual(["2027-01-04"]);
    expect(JSON.parse(s.m.get(`${WORKFLOW}.json`)!).version).toBe("2027-01-05T06Z");
    const none = posts(204, ["2027-01-05T06Z", "2027-01-05T00Z"]);
    const [e] = await checkRiffle(TOKEN, none.f, result("2027-01-04T18Z"), store(), at(13));
    expect(none.calls).toHaveLength(0);
    expect(e).toMatchObject({ key: "riffle:2027-01-05:weather", urgent: false });
    expect(e!.text).toContain("the U.S. weather forecast of 2027-01-05T06Z is not out (its server answered 404)");
  });

  it("nothing after two hours: one more start; still nothing: told only when a second run is missed, and not started again", async () => {
    for (const [had, told] of [["2027-01-05T00Z", false], ["2027-01-04T18Z", true]] as const) {
      const g = posts(), s = store(), b = result(had);
      for (const h of [12, 13]) expect(await checkRiffle(TOKEN, g.f, b, s, at(h))).toEqual([]);
      expect(await checkRiffle(TOKEN, g.f, b, s, at(14))).toEqual([]);
      expect(g.calls).toHaveLength(2);
      const evs = await checkRiffle(TOKEN, g.f, b, s, at(16));
      expect(g.calls).toHaveLength(2);
      expect(evs).toHaveLength(told ? 1 : 0);
      if (!told) continue;
      expect(evs[0]).toMatchObject({ key: "riffle:2027-01-05:overdue", kind: "health", urgent: false, title: "RIFFLE has no forecast with the weather of 2027-01-05T06Z" });
      expect(evs[0]!.text).toContain("The last one is with that of 2027-01-04T18Z.");
      expect(evs[0]!.text).toContain(button({}, false));
    }
  });

  it("a start that brought nothing is told under its own weather, also once a newer one is due and late", async () => {
    const g = posts(204, ["2027-01-05T12Z"]), s = store(), b = result("2027-01-04T18Z", "2027-01-03");
    for (const h of [12, 14]) await checkRiffle(TOKEN, g.f, b, s, at(h));
    const [e] = await checkRiffle(TOKEN, g.f, b, s, at(17));
    expect(e!.title).toBe("RIFFLE has no forecast with the weather of 2027-01-05T06Z");
  });

  it("a run missed at the same hour each day, or always back with older weather, is told though RIFFLE is never two behind", async () => {
    const g = posts(), s = store(), told: string[] = [];
    for (let d = 0; d < 2; d++) {
      const day = (h: number) => new Date(at(h).getTime() + d * 24 * 3600_000), b = result(`2027-01-0${5 + d}T00Z`, `2027-01-0${3 + d}`);
      for (const h of [12, 14, 16]) told.push(...(await checkRiffle(TOKEN, g.f, b, s, day(h))).map((e) => `${h} ${e.key}`));
    }
    expect(told).toEqual(["16 riffle:2027-01-06:overdue"]);
  });

  it("the weather server failing is no weather run that is late: nothing started, nothing thrown, told when two behind", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [answer, why] of [[async () => new Response(null, { status: 503 }), "answered 503"], [async () => { throw new Error("reset"); }, "reset"]] as const) {
      const asked: string[] = [], f = async (u: string) => { asked.push(u); return answer(); };
      expect(await checkRiffle(TOKEN, f, result("2027-01-05T00Z"), store(), at(12))).toEqual([]);
      const [e] = await checkRiffle(TOKEN, f, result("2027-01-04T18Z"), store(), at(12));
      expect(e!.text).toContain("could not be looked for");
      expect(e!.text).toContain(why);
      expect(asked).toHaveLength(2);
    }
    err.mockRestore();
  });

  it("a file that names no weather, or a run from before the day's turn, is replaced by the next run", async () => {
    for (const b of [result(undefined), result("2027-01-05T06Z", "2027-01-03")]) {
      const g = posts();
      expect(await checkRiffle(TOKEN, g.f, b, store(), at(12))).toEqual([]);
      expect(g.calls).toHaveLength(1);
    }
  });

  it("a cron some seconds early still makes the second start", async () => {
    const g = posts(), s = store(), look = (h: number) => checkRiffle(TOKEN, g.f, store(), s, new Date(at(h).getTime() - 20_000));
    await checkRiffle(TOKEN, g.f, store(), s, new Date(at(12).getTime() + 40_000));
    for (const h of [13, 14, 15]) expect(await look(h)).toEqual([]);
    expect(g.calls).toHaveLength(2);
    expect((await look(16))[0]!.key).toBe("riffle:2027-01-05:overdue");
  });

  it("a refused start is told at once and tried again at the next look", async () => {
    const s = store(), bad = posts(502), good = posts(), b = result("2027-01-05T00Z");
    const [e] = await checkRiffle(TOKEN, bad.f, b, s, new Date(at(12).getTime() + 40_000));
    expect(e!.key).toBe("riffle:2027-01-05:failed");
    expect(e!.text).toContain("It tries again every hour");
    expect(await checkRiffle(TOKEN, good.f, b, s, at(13))).toEqual([]);
    expect([bad.calls.length, good.calls.length]).toEqual([1, 1]);
    const [f] = await checkRiffle(TOKEN, bad.f, b, s, at(15));   // the second start refused: the words give the run's own two hours
    expect(f!.text).toContain("did not finish its work within 2 h");
  });

  it("stand-ins are told once a month for each kind, as news that needs nothing", async () => {
    const evs = await checkRiffle(TOKEN, posts().f, result("2027-01-05T06Z", "2027-01-04", ["final rain 2027-01-02", "final rain 2027-01-03", "hrdps"]), store(), at(13));
    expect(evs.map((e) => [e.key, e.need])).toEqual([["riffle-without:final rain:2027-01", "fyi"], ["riffle-without:hrdps:2027-01", "fyi"]]);
    expect(evs[0]!.text).toContain("final rain 2027-01-02, final rain 2027-01-03, hrdps");
  });

  it("a missing token is told, and nothing is started", async () => {
    const g = posts();
    expect((await checkRiffle({}, g.f, store(), store(), at(12)))[0]!.key).toBe("riffle:2027-01-05:no-token");
    expect((await checkRiffle({}, g.f, store(), store(), at(2)))[0]!.key).toBe("riffle:2027-01-04:no-token");   // the day of the weather run
    expect(g.calls).toHaveLength(0);
  });

  it("SILT works once a day, with the first run from a new whole day; by hand both are asked for", async () => {
    const inputs = async (b: ReturnType<typeof store>, SILT_RUN = "on") => { const g = posts(); await checkRiffle({ ...TOKEN, SILT_RUN }, g.f, b, store(), at(18)); return g.calls[0]!.body.inputs.clarity; };
    expect([await inputs(store()), await inputs(result("2027-01-05T00Z", "2027-01-03")), await inputs(result("2027-01-05T06Z", "2027-01-04"))]).toEqual(["true", "true", undefined]);
    expect(await inputs(store(), "off")).toBeUndefined();
    const [e] = await checkRiffle({ ...TOKEN, SILT_RUN: "on" }, posts(502).f, store(), store(), at(18));
    expect(e!.text).toContain(button({}, true));
  });

  it("a result of another shape throws and starts nothing", async () => {
    const g = posts(), W = "2027-01-05T06Z", D = "2027-01-04";
    for (const b of [result(W, D, [], "riffle-run/0"), result(W, D, "hrdps"), result(W, D, [1]), result(W, 5), result(W, "soon"), result(7), result("2099-01-01T06Z"), result("2027-13-45T06Z"), result("2027-01-05T05Z"), store({ [LATEST_KEY]: "{nope" })])
      await expect(checkRiffle(TOKEN, g.f, b, store(), at(12))).rejects.toThrow(LATEST_KEY);
    expect(g.calls).toHaveLength(0);
  });
});

describe("the switch", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const run = async (RIFFLE_RUN: string | undefined) => {
    const calls: string[] = [], BUCKET = new MemBucket(), jobs: Promise<unknown>[] = [];
    vi.stubGlobal("fetch", async (u: string | URL | Request) => { const url = String(u instanceof Request ? u.url : u); if (url.endsWith(".idx")) return new Response(null, { status: 200 }); calls.push(url); return new Response(null, { status: 204 }); });
    await worker.scheduled({ cron: "12 * * * *" }, { BUCKET, GITHUB_DISPATCH_TOKEN: "t", RIFFLE_RUN } as never, { waitUntil: (p) => void jobs.push(p) });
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
    vi.useFakeTimers({ now: Date.parse("2027-01-01T20:00:00Z"), toFake: ["Date"] });   // at night (UTC) the day's 06 UTC weather below is not out yet
    try {
      const look = async (files: Record<string, string>, status: number) => {
        const BUCKET = new MemBucket();
        for (const [k, v] of Object.entries(files)) BUCKET.m.set(k, v);
        vi.stubGlobal("fetch", async (u: unknown) => String(u).endsWith(".idx") ? new Response(null, { status: 200 }) : new Response(status === 204 ? null : "no", { status }));
        const r = await worker.fetch(new Request("https://w/run/riffle", { method: "POST", headers: { Authorization: "Bearer t" } }), { BUCKET, RUN_TOKEN: "t", RIFFLE_RUN: "on", GITHUB_DISPATCH_TOKEN: "t" } as never);
        return [r.status, (await r.json() as { told: object }), BUCKET] as const;
      };
      const day = wholeDay(new Date()), old = { format: FEED_FORMATS.riffleRun, day: addDays(day, -1), weather: `${addDays(day, -1)}T06Z`, without: [] };
      const [status, , b] = await look({ [LATEST_KEY]: JSON.stringify(old) }, 401);   // refused start, and a file with no flows
      expect(status).toBe(500);
      const outbox = [...b.m.entries()].filter(([k]) => k.startsWith("private/feeds/notify/")).map(([, v]) => v).join();
      expect(outbox).toMatch(/riffle:\d{4}-\d{2}-\d{2}:failed/);
      expect(outbox).toContain("riffle-look-failed:");
      // three worse days: in the outbox
      const ids = Array.from({ length: 100 }, (_, i) => `08AA${String(i).padStart(3, "0")}`), from = addDays(day, -2);
      const doc = (d: string) => JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: new Date().toISOString(), day: d, days: Array.from({ length: 9 }, (_, i) => addDays(d, i + 1)), weather: `${new Date().toISOString().slice(0, 10)}T06Z`, without: [], stations: Object.fromEntries(ids.map((s) => [s, { flow: Array(9).fill(99) }])) });
      const files: Record<string, string> = { [LATEST_KEY]: doc(day), [`private/feeds/riffle/runs/${from}.json`]: doc(from),
        "private/feeds/riffle/check.json": JSON.stringify({ days: [-2, -1].map((n) => ({ day: addDays(day, n), n: 100, riffle: 1, noChange: 0.1 })) }) };
      for (const st of ids) { const k = `feeds/live/${shardKeyOfStation(st)}`, was = files[k] ? JSON.parse(files[k]!) : {}; files[k] = JSON.stringify({ ...was, [st]: JSON.stringify({ daily: [[from, 1, 10], [day, 1, 11]] }) }); }
      const [ok, , c] = await look(files, 204);
      expect(ok).toBe(200);
      expect([...c.m.entries()].filter(([k]) => k.startsWith("private/feeds/notify/")).map(([, v]) => v).join()).toContain(`riffle-worse:${from}`);
    } finally { vi.useRealTimers(); }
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
