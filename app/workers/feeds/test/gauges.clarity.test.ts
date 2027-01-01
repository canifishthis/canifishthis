// T2179: how clear the rivers are (SILT), from GitHub's private file to the index the app reads. What the app's own reader would refuse, or what is older than 30
// hours, is never named; an old file goes after two days; nothing of it stops the gauges; and a morning without it is told.
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { gaugeFeedContract } from "../../../tools/gauge-feed-contract";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { clarityRef } from "../../../packages/core/src/riverClarity";
import { dirStore, fixtureFetch, loadRecording, readTree } from "../parity/gauges/node";
import { CLARITY_KEPT, CLARITY_LATEST, publishClarity } from "../src/gauges/clarity";
import worker from "../src/index";
import { runGauges } from "../src/gauges/publish";
import { addDays } from "../src/gauges/time";
import { checkRiffle, checkSilt, LATEST_KEY } from "../src/riffle";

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
  const riffle = (made: number, day = "2027-01-01") => JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: iso(made), day, days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), without: [], stations: { "08AA001": { flow: Array(9).fill(1) } } });
  const look = (r: string | null, s: string | null) => checkSilt(store({ ...(r ? { "riffle/latest.json": r } : {}), ...(s ? { "clarity/latest.json": s } : {}) }), new Date(NOW), true).then((e) => e.map((x) => x.key));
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
  it("asks GitHub for clarity only when SILT_RUN is on", async () => {
    const inputs = async (SILT_RUN?: string) => { let body = ""; await checkRiffle({ GITHUB_DISPATCH_TOKEN: "t", SILT_RUN }, async (_, i) => { body = String(i!.body); return new Response(null, { status: 204 }); }, store({ [LATEST_KEY]: riffle(NOW - 24 * HOUR, "2026-12-31") }), store(), new Date(NOW)); return JSON.parse(body).inputs; };
    expect(await inputs("on")).toEqual({ upload: "true", day: "2027-01-01", clarity: "true" });
    for (const v of [undefined, "off"]) expect(await inputs(v)).toEqual({ upload: "true", day: "2027-01-01" });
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
    const run = JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: iso(made), day, days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), without: [], stations: { "08AA001": { flow: Array(9).fill(1) } } });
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

  it("neither config has a switch on: the owner turns them on", () => {
    for (const f of ["wrangler.toml", "wrangler.prod.toml"]) {
      const t = readFileSync(join(__dirname, "..", f), "utf-8");
      for (const v of ["SILT_RUN", "SILT_SHOW"]) expect(t.match(new RegExp(`^${v} = .*$`, "gm")), f).toEqual([`${v} = "off"`]);
    }
  });
});
