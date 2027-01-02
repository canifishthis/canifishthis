// T2179: how clear the rivers are (SILT), from GitHub's private file to the index the app reads. What the app's own reader would refuse, or what is older than 30
// hours, is never named; an old file goes after two days; nothing of it stops the gauges; and a morning without it is told.
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { gaugeFeedContract } from "../../../tools/gauge-feed-contract";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { clarityPlacesRef } from "../../../packages/core/src/clarityPlaces";
import { clarityRef } from "../../../packages/core/src/riverClarity";
import { dirStore, fixtureFetch, loadRecording, readTree } from "../parity/gauges/node";
import { CLARITY_KEPT, CLARITY_LATEST, publishClarity } from "../src/gauges/clarity";
import worker from "../src/index";
import { runGauges } from "../src/gauges/publish";
import { addDays } from "../src/gauges/time";
import { checkSilt, LATEST_KEY } from "../src/riffle";

const HOUR = 3_600_000, NOW = Date.parse("2027-01-02T14:00:00Z"), H = "a1e635866d66bbbd";
const iso = (ms: number) => new Date(ms).toISOString();
const store = (o: Record<string, string> = {}) => { const m = new Map(Object.entries(o)); return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, b: string) => void m.set(k, b), has: async (k: string) => m.has(k), remove: async (k: string) => void m.delete(k) }; };
const file = (made: number, steps = "012", h = H) => JSON.stringify({ format: FEED_FORMATS.riverClarity, section_handles: h, made_at: iso(made), from: iso(made).slice(0, 10), sid: [5, 1, 9], steps: [steps, "11-"], sure: "012" });
const latest = (made: number, handles: unknown = [H]) => JSON.stringify({ format: FEED_FORMATS.clarityRun, madeAt: iso(made), handles });
const silt = (made = NOW - HOUR, over: Record<string, string> = {}) => store({ [CLARITY_LATEST]: latest(made), [`${H}.json`]: file(made), ...over });
const publish = (priv: ReturnType<typeof store>, feed: ReturnType<typeof store>, now = NOW) => publishClarity({ store: priv, has: feed.has, remove: feed.remove }, feed, now, () => {});

describe("publishClarity", () => {
  it("puts the file up under its own hash, once, and says what the app's reader looks for", async () => {
    const priv = silt(), feed = store(), { refs, refused } = await publish(priv, feed);
    const text = priv.m.get(`${H}.json`)!, sum = createHash("sha256").update(text).digest("hex"), url = `clarity/${sum.slice(0, 12)}.json`;
    expect(refused).toEqual([]);
    expect(refs).toEqual([{ format: "river-clarity/1", section_handles: H, file: { url, bytes: text.length, sha256: sum } }]);
    expect(clarityRef({ clarity: refs }, H)).toEqual(refs[0]!.file);
    expect(clarityRef({ clarity: refs }, "ffff")).toBeNull();
    expect([...feed.m]).toEqual([[url, text]]);
    feed.m.set(url, "as it was");                         // there: the next run writes nothing again
    expect((await publish(priv, feed, NOW + HOUR / 2)).refs).toEqual(refs);
    expect(feed.m.get(url)).toBe("as it was");
    feed.m.clear();                                       // gone (a restore leaves it out): it comes back
    await publish(priv, feed, NOW + HOUR);
    expect(feed.m.get(url)).toBe(text);
  });
  it("names none that is over 30 hours old, missing, for other sections or out of shape; a good one beside it stays", async () => {
    expect((await publish(silt(NOW - 30 * HOUR), store())).refs).toHaveLength(1);
    for (const [priv, why] of [[silt(NOW - 30 * HOUR - 1), "too old"], [store({ [CLARITY_LATEST]: latest(NOW) }), "not there"], [silt(NOW, { [`${H}.json`]: file(NOW, "012", "ffff") }), "cut for section handles"],
      [silt(NOW, { [`${H}.json`]: file(NOW, "019") }), "holds"], [silt(NOW, { [`${H}.json`]: "{" }), "JSON"], [store(), "no run of SILT"], [silt(NOW, { [CLARITY_LATEST]: latest(NOW, ["../x"]) }), "is not clarity-run/1"]] as const) {
      const feed = store(), r = await publish(priv, feed);
      expect([r.refs, feed.m.size]).toEqual([[], 0]);
      expect(r.refused.join()).toContain(why);
    }
    const two = silt(NOW, { [CLARITY_LATEST]: latest(NOW, ["ffff", H]), "ffff.json": "{" }), r = await publish(two, store());
    expect([r.refs.map((x) => x.section_handles), r.refused.length]).toEqual([[H], 1]);
  });
  it("takes an old file away two days after the index last named it, not before", async () => {
    const priv = silt(), feed = store();
    const old = (await publish(priv, feed)).refs[0]!.file.url;
    for (const h of [6, 12, 20]) await publish(priv, feed, NOW + h * HOUR);   // still named
    priv.m.set(CLARITY_LATEST, latest(NOW + 23 * HOUR)).set(`${H}.json`, file(NOW + 23 * HOUR, "333"));
    await publish(priv, feed, NOW + 24 * HOUR);
    expect(feed.m.has(old)).toBe(true);
    priv.m.set(CLARITY_LATEST, latest(NOW + 60 * HOUR)).set(`${H}.json`, file(NOW + 60 * HOUR, "222"));
    await publish(priv, feed, NOW + 67 * HOUR);
    expect(feed.m.has(old)).toBe(true);
    await publish(priv, feed, NOW + 69 * HOUR);
    expect(feed.m.has(old)).toBe(false);
    expect(Object.keys(JSON.parse(priv.m.get(CLARITY_KEPT)!))).toEqual([...feed.m.keys()]);
  });
});

describe("where the stretches are (T2186)", () => {
  const S = "2c1ea6c18e1b", places = (set = S, n = [1, 2]) => JSON.stringify({ format: FEED_FORMATS.clarityPlaces, set, n, lat: [500000, 10, 10], lon: [-1200000, 10, 10] });
  const along = (made: number, set = S) => JSON.stringify({ ...JSON.parse(file(made)), stretches: { set, steps: ["01", "1-"] } });
  const both = (made = NOW, over: Record<string, string> = {}) => silt(made, { [CLARITY_LATEST]: JSON.stringify({ ...JSON.parse(latest(made)), places: S }), [`${H}.json`]: along(made), [`places-${S}.json`]: places(), ...over });
  it("publishes them once, names them for the app's reader, and keeps the file while it is named", async () => {
    const priv = both(), feed = store(), r = await publish(priv, feed), text = places(), sum = createHash("sha256").update(text).digest("hex");
    expect([r.refs.length, r.refused, r.places]).toEqual([1, [], [{ format: "clarity-places/1", set: S, file: { url: `clarity/${sum.slice(0, 12)}.json`, bytes: text.length, sha256: sum } }]]);
    expect(clarityPlacesRef({ clarity_places: r.places }, S)).toEqual(r.places[0]!.file);
    expect(feed.m.get(r.places[0]!.file.url)).toBe(text);
    for (let d = 1; d < 5; d++) {
      const made = NOW + d * 24 * HOUR;
      for (const [k, v] of both(made).m) priv.m.set(k, v);
      await publish(priv, feed, made);
    }
    expect([...feed.m.keys()]).toContain(r.places[0]!.file.url);
    expect(feed.m.size).toBeLessThanOrEqual(4);          // the days' own files went
  });
  it("leaves them out, says why, and the days still go out", async () => {
    const named = (x: unknown) => ({ [CLARITY_LATEST]: JSON.stringify({ ...JSON.parse(latest(NOW)), places: x }) });
    for (const [over, why] of [[{ [`places-${S}.json`]: "{" }, "JSON"], [{ [`places-${S}.json`]: places("aaaaaaaaaaaa") }, "of the set"], [{ [`places-${S}.json`]: places(S, [1, 1, 1]) }, "no clarity file speaks of them"],
      [{ [`${H}.json`]: along(NOW, "aaaaaaaaaaaa") }, "no clarity file speaks of them"], [{ [`${H}.json`]: file(NOW) }, "no clarity file speaks of them"], [named("../x"), "names"], [named(7), "names"], [named(null), "names no set"]] as const) {
      const r = await publish(both(NOW, over as Record<string, string>), store());
      expect([r.refs.length, r.places, r.refused.length], why).toEqual([1, [], 1]);
      expect(r.refused[0]).toContain(why);
    }
    const gone = both(); gone.m.delete(`places-${S}.json`);
    expect((await publish(gone, store())).refused[0]).toContain("not there");
    const none = await publish(both(NOW - 31 * HOUR), store());      // no day: no places, and one reason
    expect([none.refs, none.places, none.refused.length]).toEqual([[], [], 1]);
  });
  it("a new model's places come in, the old ones stay two days, and one refused run takes nothing away", async () => {
    const priv = both(), feed = store(), T = "bbbbbbbbbbbb", old = (await publish(priv, feed)).places[0]!.file.url, later = NOW + 24 * HOUR;
    for (const [k, v] of both(later, { [CLARITY_LATEST]: JSON.stringify({ ...JSON.parse(latest(later)), places: T }), [`${H}.json`]: along(later, T), [`places-${T}.json`]: "{" }).m) priv.m.set(k, v);
    expect((await publish(priv, feed, later)).places).toEqual([]);
    expect(feed.m.has(old)).toBe(true);
    priv.m.set(`places-${T}.json`, places(T));
    expect((await publish(priv, feed, later + HOUR)).places.map((p) => p.set)).toEqual([T]);
    expect(feed.m.has(old)).toBe(true);
    await publish(priv, feed, NOW + 49 * HOUR);
    expect(feed.m.has(old)).toBe(false);
  });
  it("names no file too big for the app", async () => {
    const r = await publish(both(NOW, { [`places-${S}.json`]: places() + " ".repeat(4_000_001) }), store());
    expect([r.refs.length, r.places]).toEqual([1, []]);
    expect(r.refused[0]).toContain("bytes is");
  });
  it("the index names them, as the contract has it", async () => {
    const FIX = join(__dirname, "fixtures/gauges"), rec = loadRecording(FIX), now = new Date(rec.now), dir = mkdtempSync(join(tmpdir(), "gauges-places-"));
    try {
      cpSync(join(FIX, "seed"), dir, { recursive: true });
      const feed = dirStore(join(dir, "feed"));
      const s = await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now, sleep: async () => {}, roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), clarity: { store: both(now.getTime() - HOUR), has: async () => false, remove: async () => {} } });
      const index = JSON.parse((await feed.get("index.json"))!);
      expect(s.clarity).toEqual({ files: 1, places: true });
      expect(await feed.get(clarityPlacesRef(index, S)!.url)).toBe(places());
      expect(gaugeFeedContract({ "index.json": index })).toEqual([]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 20_000);
});

it("the gauge run: off, nothing; on, the index names the file and is else the same; broken, the gauges go on", async () => {
  const FIX = join(__dirname, "fixtures/gauges"), rec = loadRecording(FIX), now = new Date(rec.now);
  const run = async (priv?: ReturnType<typeof store>) => {
    const dir = mkdtempSync(join(tmpdir(), "gauges-clarity-"));
    try {
      cpSync(join(FIX, "seed"), dir, { recursive: true });
      const feed = dirStore(join(dir, "feed"));
      const s = await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now, sleep: async () => {}, roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), ...(priv ? { clarity: { store: priv, has: async () => false, remove: async () => {} } } : {}) });
      const index = JSON.parse((await feed.get("index.json"))!);
      return { s, index, file: index.clarity ? await feed.get(index.clarity[0].file.url) : null };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const off = await run(), on = await run(silt(now.getTime() - HOUR)), broken = await run(store({ [CLARITY_LATEST]: "{" }));
  const { clarity, ...rest } = on.index;
  expect([off.index.clarity, rest]).toEqual([undefined, off.index]);
  expect(clarity).toHaveLength(1);
  expect(on.file).toBe(file(now.getTime() - HOUR));
  expect([off.s.clarity, on.s.clarity]).toEqual([undefined, { files: 1 }]);
  expect(broken.index).toEqual(off.index);
  expect(broken.s.clarity).toEqual({ files: 0, refused: [expect.stringContaining("does not parse")] });
  expect(gaugeFeedContract({ "index.json": on.index })).toEqual([]);
}, 20_000);

describe("the morning look", () => {
  const riffle = (made: number, day = "2027-01-01") => JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: iso(made), day, days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), weather: `${addDays(day, 1)}T06Z`, without: [], stations: { "08AA001": { flow: Array(9).fill(1) } } });
  const look = (r: string | null, s: string | null) => checkSilt(store({ ...(r ? { "riffle/latest.json": r } : {}), ...(s ? { "clarity/latest.json": s } : {}) }), new Date(NOW), { SILT_SHOW: "on" }).then((e) => e.map((x) => x.key));
  it("tells a morning on which RIFFLE came and SILT did not", async () => {
    const made = NOW - HOUR;
    expect(await look(riffle(made), latest(made + 60_000))).toEqual([]);
    expect(await look(riffle(made), latest(made - HOUR / 2))).toEqual([]);              // RIFFLE run again by hand, without clarity
    expect(await look(riffle(made), latest(made - 24 * HOUR))).toEqual(["silt:2027-01-01:missing"]);
    expect(await look(riffle(made), null)).toEqual(["silt:2027-01-01:missing"]);
    expect(await look(riffle(NOW - HOUR / 4), null)).toEqual([]);                       // still at work
    expect(await look(riffle(made - 24 * HOUR, "2026-12-31"), null)).toEqual([]);       // RIFFLE itself is late: told by its own look
    expect(await look(null, null)).toEqual([]);
    await expect(look(riffle(made), "{}")).rejects.toThrow("is not clarity-run/1");
  });
});

describe("the switches, through the worker", () => {
  const bucket = (o: Record<string, string> = {}) => { const m = new Map(Object.entries(o)), gets: string[] = [];
    return { m, gets, head: async (k: string) => (m.has(k) ? {} : null), get: async (k: string) => { gets.push(k); const v = m.get(k); return v === undefined ? null : { text: async () => v, etag: v }; },
             put: async (k: string, b: string) => { m.set(k, b); return { etag: b }; }, delete: async (k: string | string[]) => { for (const x of [k].flat()) m.delete(x); }, list: async () => ({ objects: [], truncated: false }) }; };
  const quiet = () => { for (const m of ["log", "error"] as const) vi.spyOn(console, m).mockImplementation(() => {}); };
  const post = (job: string, env: object) => worker.fetch(new Request(`https://w/run/${job}`, { method: "POST", headers: { Authorization: "Bearer t" } }), { RUN_TOKEN: "t", ...env } as never);

  it("SILT_SHOW: only \"on\" reads and publishes it; a file refused is on /status and the gauges go on; an old file goes", async () => {
    const FIX = join(__dirname, "fixtures/gauges"), rec = loadRecording(FIX), now = Date.parse(rec.now);
    vi.useFakeTimers({ now, toFake: ["Date"] }); vi.stubGlobal("fetch", fixtureFetch(rec).fetch); quiet();
    try {
      for (const [SILT_SHOW, steps, files] of [[undefined, "012", undefined], ["off", "012", undefined], ["on", "012", 1], ["on", "019", 0]] as const) {
        const B = bucket({ [`private/feeds/clarity/${CLARITY_LATEST}`]: latest(now - HOUR), [`private/feeds/clarity/${H}.json`]: file(now - HOUR, steps),
                           [`private/feeds/clarity/${CLARITY_KEPT}`]: JSON.stringify({ "clarity/old.json": iso(now - 50 * HOUR) }), "feeds/live/clarity/old.json": "{}", "clarity/old.json": "another folder's" });
        for (const [k, v] of readTree(join(FIX, "seed/feed"))) B.m.set(`feeds/live/${k}`, v);
        for (const [k, v] of readTree(join(FIX, "seed/priv"))) B.m.set(`private/feeds/gauges/${k}`, v);
        expect((await post("gauges", { BUCKET: B, SILT_SHOW })).status).toBe(200);
        const named = JSON.parse(B.m.get("feeds/live/index.json")!).clarity, last = JSON.parse(B.m.get("private/feeds/status.json")!).feeds.gauges.lastRun;
        expect([named?.length, last.counts.clarity]).toEqual([files || undefined, files]);
        if (named) expect(B.m.get(`feeds/live/${named[0].file.url}`)).toBe(file(now - HOUR, steps));
        expect(B.gets.some((k) => k.startsWith("private/feeds/clarity/"))).toBe(files !== undefined);
        expect(last.held.filter((h: { where: string }) => h.where === "SILT")).toEqual(files === 0 ? [{ where: "SILT", why: expect.stringContaining(H) }] : []);
        expect([B.m.has("feeds/live/clarity/old.json"), B.m.has("clarity/old.json")]).toEqual([files === undefined, true]);
      }
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); }
  }, 30_000);

  it("SILT_RUN: only \"on\" looks for the day's file, and its words follow SILT_SHOW", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); quiet();
    const made = NOW - HOUR, day = "2027-01-01";
    const run = JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: iso(made), day, days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), weather: `${addDays(day, 1)}T06Z`, without: [], stations: { "08AA001": { flow: Array(9).fill(1) } } });
    try {
      for (const [SILT_RUN, SILT_SHOW, told] of [[undefined, "on", null], ["off", "on", null], ["on", "off", "No angler sees it"], ["on", "on", "The app shows one for 30 hours"]] as const) {
        const B = bucket({ [LATEST_KEY]: run }), sent: string[] = [];
        vi.stubGlobal("fetch", async (_: unknown, i?: RequestInit) => { sent.push(String(i?.body)); return new Response("ok"); });
        await post("riffle", { BUCKET: B, RIFFLE_RUN: "on", SILT_RUN, SILT_SHOW, FEED_NOTIFY_URL: "https://ntfy.test/x" });
        const all = sent.join("\n");
        expect(all.includes("SILT has no water clarity for today")).toBe(told !== null);
        if (told) expect(all).toContain(told);
      }
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); }
  });

  it("the owner turned the private runs on for staging (2027-01-02) and RIFFLE's for production (T2192); nothing is shown", () => {
    for (const [f, run] of [["wrangler.toml", "on"], ["wrangler.prod.toml", "off"]] as const) {
      const t = readFileSync(join(__dirname, "..", f), "utf-8");
      for (const [v, is] of [["RIFFLE_RUN", "on"], ["RIFFLE_SHOW", "off"], ["SILT_RUN", run], ["SILT_SHOW", "off"]] as const) expect(t.match(new RegExp(`^${v} = .*$`, "gm")), f).toEqual([`${v} = "${is}"`]);
    }
  });
});
