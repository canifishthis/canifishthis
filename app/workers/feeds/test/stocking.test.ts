// (T200) the daily stocking read (src/stocking.ts). What must never happen: fish shown in a lake GoFishBC did not mean, a broken
// list taken for the truth, or a read of their site while the switch is off.
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseStockingFeed } from "../../../packages/core/src/stocking";
import worker, { lateJobEvents } from "../src/index";
import { r2Store } from "../src/io";
import { bcDay, INDEX_KEY, LAKES_KEY, runStocking, STATE_KEY, STOCKING_STATUS_KEY, type Index } from "../src/stocking";
import { MemBucket } from "./membucket";

const LAKES = {
  format: "stocking-lakes/1", held: [9], streams: [31],
  lakes: {
    "7": { code: "00002BBBB", name: "BIRCH", town: "", items: ["wbk:3"], called: "Birch" },
    "11": { code: "00001AAAA", name: "ALDER", town: "HOPE", items: ["wbk:1", "wbk:2"] },
  },
};
const NAMES: Record<number, [string, string, string | null]> = {
  7: ["00002BBBB", "BIRCH", null], 9: ["00003CCCC", "CEDAR", "HOPE"], 11: ["00001AAAA", "ALDER", "HOPE"], 31: ["00000RRRR", "SOME RIVER", "HOPE"], 40: ["00009ZZZZ", "NEWMAN", "CHASE"],
};
interface Row { id: number; date: string; waterbodyId: number; wbid: string; water: string; town: string | null; speciesCode: string; stage: string; sizeG: number; qty: number }
let id = 0;
const row = (lake: number, date: string, over: Partial<Row> = {}): Row => {
  const [wbid, water, town] = NAMES[lake]!;
  return { id: (id += 1), date, waterbodyId: lake, wbid, water, town, speciesCode: "RB", stage: "Yearling", sizeG: 60.5, qty: 1000, ...over };
};
/** GoFishBC as it answers: a year at a time, `size` rows a page. `break_` changes a page before it is served */
function site(rows: () => readonly Row[], break_: (page: any, year: number, n: number) => any = (p) => p, size = 100) {
  const asked: string[] = [];
  const f = async (url: string) => {
    const u = new URL(url), y = u.searchParams.get("start")!.slice(0, 4), n = Number(u.searchParams.get("page"));
    asked.push(`${y} ${n}`);
    const all = rows().filter((r) => r.date.startsWith(y));
    const out = break_({ rows: all.slice((n - 1) * size, n * size), total: all.length, incomplete: 0 }, Number(y), n);
    return out instanceof Response ? out : Response.json(out);
  };
  return { f, asked };
}
const TUE = new Date("2027-03-02T15:30:00Z"), WED = new Date("2027-03-03T15:30:00Z"), THU = new Date("2027-03-04T15:30:00Z"), MON = new Date("2027-03-08T15:30:00Z");
const bucket = (lakes: unknown = LAKES) => { const b = new MemBucket(); b.m.set(LAKES_KEY, JSON.stringify(lakes)); return b; };
const index = (b: MemBucket): Index => JSON.parse(b.m.get(INDEX_KEY)!);
const dates = (b: MemBucket, item: string) => index(b).lakes[item]?.rows.map((r) => r[0]);

describe("the feed", () => {
  it("binds by GoFishBC's lake number, newest first, and the app reads it whole", async () => {
    const rows = [row(11, "2020-05-01", { stage: "Fry", sizeG: 1.2 }), row(11, "2027-02-20", { speciesCode: "EB" }), row(7, "2026-10-03"), row(9, "2026-10-04"), row(31, "2026-10-05", { speciesCode: "ACT" })];
    const s = site(() => rows), b = bucket();
    const r = await runStocking(s.f, r2Store(b, ""), TUE);
    expect(index(b)).toEqual({
      format: "stocking-feed/1", minAppVersion: "0.0.0", checkedAt: TUE.toISOString(), newest: "2027-02-20",
      lakes: {
        "wbk:1": { rows: [["2027-02-20", "EB", "Yearling", 1000, 60.5, "2027-03-02"], ["2020-05-01", "RB", "Fry", 1000, 1.2, "2027-03-02"]] },
        "wbk:2": { rows: [["2027-02-20", "EB", "Yearling", 1000, 60.5, "2027-03-02"], ["2020-05-01", "RB", "Fry", 1000, 1.2, "2027-03-02"]] },
        "wbk:3": { called: "Birch", rows: [["2026-10-03", "RB", "Yearling", 1000, 60.5, "2027-03-02"]] },
      },
    });
    expect(parseStockingFeed(index(b))).toMatchObject({ unread: 0, lakes: index(b).lakes });
    // the first list of all wakes nobody, and a held number and a stream are quiet on purpose
    expect(r).toEqual({ events: [], wake: false, status: { at: TUE.toISOString(), ok: true, checkedAt: TUE.toISOString(), lakes: 3, newest: "2027-02-20" } });
    expect(s.asked).toEqual(["2020 1", "2021 1", "2022 1", "2023 1", "2024 1", "2025 1", "2026 1", "2027 1"]);
  });

  it("reads this year and the last each day, and every year on Mondays or when asked", async () => {
    const s = site(() => [row(11, "2026-05-01")]), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    s.asked.length = 0; await runStocking(s.f, st, WED);
    expect(s.asked).toEqual(["2026 1", "2027 1"]);
    s.asked.length = 0; await runStocking(s.f, st, MON);
    expect(s.asked.length).toBe(8);
    s.asked.length = 0; await runStocking(s.f, st, new Date("2027-03-09T15:30:00Z"), { whole: true });
    expect(s.asked.length).toBe(8);
  });

  it("a new stocking gets the day it was first seen and wakes the phones; it keeps that day when its numbers are corrected", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(11, "2027-03-01"));
    expect((await runStocking(s.f, st, WED)).wake).toBe(true);
    expect(index(b).lakes["wbk:1"]!.rows[0]).toEqual(["2027-03-01", "RB", "Yearling", 1000, 60.5, "2027-03-03"]);
    rows[1] = { ...rows[1]!, qty: 1200 };
    const r = await runStocking(s.f, st, THU);
    expect(index(b).lakes["wbk:1"]!.rows[0]).toEqual(["2027-03-01", "RB", "Yearling", 1200, 60.5, "2027-03-03"]);
    expect(r.wake).toBe(false);
    expect(r.events).toEqual([{ key: `stocking-changed:${THU.toISOString()}`, kind: "stocking", at: THU.toISOString(), need: "fyi", title: "GoFishBC corrected 1 stockings in its list",
      text: "New numbers (1):\nALDER, 2027-03-01, RB Yearling: 1000 of 60.5 g, now 1200 of 60.5 g" }]);
  });

  it("a stocking of a stream or a held lake wakes nobody", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(31, "2027-03-01"), row(9, "2027-03-01"));
    expect(await runStocking(s.f, st, WED)).toMatchObject({ wake: false, events: [], status: { ok: true } });
  });

  it("a day to come waits for its day, and is new on that day", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(11, "2027-03-04"));
    expect((await runStocking(s.f, st, WED)).wake).toBe(false);
    expect(dates(b, "wbk:1")).toEqual(["2026-05-01"]);
    expect((await runStocking(s.f, st, THU)).wake).toBe(true);
    expect(index(b).lakes["wbk:1"]!.rows[0]).toEqual(["2027-03-04", "RB", "Yearling", 1000, 60.5, "2027-03-04"]);
  });

  it("the first stockings of a new year are news", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, new Date("2026-12-31T15:30:00Z"));
    rows.push(row(11, "2027-01-01"));
    expect((await runStocking(s.f, st, new Date("2027-01-01T15:30:00Z"))).wake).toBe(true);
  });

  it("the first-seen day is the B.C. day", () => {
    expect(bcDay(new Date("2027-01-02T05:00:00Z"))).toBe("2027-01-01");
    expect(bcDay(new Date("2027-01-02T15:30:00Z"))).toBe("2027-01-02");
  });
});

describe("a lake it is not sure of shows nothing", () => {
  it("a number the reviewed list lacks: told, and shown with its first-seen day once it is in the list", async () => {
    const rows = [row(11, "2026-05-01"), row(40, "2026-06-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    const r = await runStocking(s.f, st, TUE);
    expect(Object.keys(index(b).lakes)).toEqual(["wbk:1", "wbk:2"]);
    expect(r.events).toEqual([{ key: "stocking-new-lake:40", kind: "stocking", at: TUE.toISOString(), title: "GoFishBC stocked a lake that is not in our list: NEWMAN near CHASE",
      text: "GoFishBC's lake number 40, lake code 00009ZZZZ. The app shows nothing for it.\n\nFind which lake it is, add it to data/curated/stocking/matches.json, then upload the feed inputs again." }]);
    b.m.set(LAKES_KEY, JSON.stringify({ ...LAKES, lakes: { ...LAKES.lakes, "40": { code: "00009ZZZZ", name: "NEWMAN", town: "CHASE", items: ["wbk:8"] } } }));
    expect(await runStocking(s.f, st, WED)).toMatchObject({ events: [], wake: false });
    expect(index(b).lakes["wbk:8"]).toEqual({ rows: [["2026-06-01", "RB", "Yearling", 1000, 60.5, "2027-03-02"]] });
  });

  it.each([
    ["code", { wbid: "00005XXXX" }, "GoFishBC changed a lake in its list: ALDER is now ALDER near HOPE"],
    ["name", { water: "ALDERS" }, "GoFishBC changed a lake in its list: ALDER is now ALDERS near HOPE"],
    ["town", { town: null }, "GoFishBC changed a lake in its list: ALDER is now ALDER"],
  ])("another %s under the same number: every water of that number goes, and the owner is told", async (_, over, title) => {
    const rows = [row(7, "2026-05-02"), row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(11, "2027-03-01", over));
    const r = await runStocking(s.f, st, WED);
    expect(Object.keys(index(b).lakes)).toEqual(["wbk:3"]);
    expect(r.wake).toBe(false);
    expect(r.events.map((e) => [e.title, e.need])).toEqual([[title, undefined]]);
  });

  it("a kind, a stage or a number it cannot read: left out; the lake shows nothing when that is its newest stocking", async () => {
    for (const over of [{ speciesCode: "XX" }, { stage: "Egg" }, { qty: 0 }, { sizeG: 0 }]) {
      const old = site(() => [row(7, "2026-01-01"), row(11, "2026-05-01", over), row(11, "2026-06-01")]), b = bucket();
      const r = await runStocking(old.f, r2Store(b, ""), TUE);
      expect(dates(b, "wbk:1")).toEqual(["2026-06-01"]);
      expect(r.events.map((e) => e.title)).toEqual(["GoFishBC's list has a stocking the app cannot read: ALDER, 2026-05-01"]);
      const now = site(() => [row(7, "2026-01-01"), row(11, "2026-06-01", over), row(11, "2026-05-01")]), c = bucket();
      await runStocking(now.f, r2Store(c, ""), TUE);
      expect(Object.keys(index(c).lakes)).toEqual(["wbk:3"]);
    }
  });
});

describe("a list that is not whole or looks broken changes nothing", () => {
  const many = (n: number, lake: number, from = 0) => Array.from({ length: n }, (_, i) => row(lake, `2026-${String(1 + Math.floor((i + from) / 28)).padStart(2, "0")}-${String(1 + ((i + from) % 28)).padStart(2, "0")}`));

  it.each([
    ["rows missing", (p: any, y: number) => (y === 2026 ? { ...p, total: p.total + 1 } : p), "GoFishBC's list of 2026, page 2: the pages stop at 3 of 4 rows"],
    ["the same row twice", (p: any, y: number) => (y === 2026 ? { ...p, rows: [p.rows[0], p.rows[1], p.rows[0]] } : p), "GoFishBC's list of 2026: 3 rows, 2 of them different, but it says 3"],
    ["not complete", (p: any) => ({ ...p, incomplete: 2 }), "GoFishBC's list of 2026, page 1: GoFishBC says its list is not complete (2)"],
    ["another shape", () => ({ data: [] }), "GoFishBC's list of 2026, page 1: not the list the worker knows (no rows or no total)"],
    ["a row in another shape", (p: any, y: number) => (y === 2026 ? { ...p, rows: p.rows.map(({ waterbodyId: _, ...r }: Row) => r) } : p), "GoFishBC's list of 2026: a row is not in the shape the worker knows: "],
    ["another year's rows", (p: any, y: number) => (y === 2026 ? { ...p, rows: p.rows.map((r: Row) => ({ ...r, date: "2019-01-01" })) } : p), "GoFishBC's list of 2026: a row is not in the shape the worker knows: "],
    ["refused", () => new Response("no", { status: 403 }), "GoFishBC's list of 2026, page 1: HTTP 403"],
  ])("%s: the kept rows and the feed stay", async (_, break_, why) => {
    const rows = many(3, 11), b = bucket(), st = r2Store(b, "");
    await runStocking(site(() => rows).f, st, TUE);
    const kept = [b.m.get(STATE_KEY), b.m.get(INDEX_KEY)];
    const r = await runStocking(site(() => rows, break_).f, st, WED);
    expect(r.status).toMatchObject({ ok: false, checkedAt: TUE.toISOString() });
    expect(r.status.error!.startsWith(why), r.status.error).toBe(true);
    expect([b.m.get(STATE_KEY), b.m.get(INDEX_KEY)]).toEqual(kept);
    expect(r).toMatchObject({ events: [], wake: false });                              // one bad morning needs nobody
    const later = await runStocking(site(() => rows, break_).f, st, new Date("2027-03-05T15:30:00Z"));
    expect(later.events.map((e) => [e.key, e.title, e.need])).toEqual([["stocking-failed:2027-03-02T15:30:00.000Z:2027-03-01", "GoFishBC's stocking list could not be read", undefined]]);
  });

  it("a list that changes between two pages is not kept", async () => {
    const rows = many(3, 11), b = bucket();
    const r = await runStocking(site(() => rows, (p, y, n) => (y === 2026 && n === 2 ? { ...p, total: 4 } : p), 2).f, r2Store(b, ""), TUE);
    expect(r.status.error).toBe("GoFishBC's list of 2026, page 2: the list changed while it was read (3 rows, then 4)");
    expect(b.m.has(INDEX_KEY)).toBe(false);
    expect(r.events.map((e) => e.key)).toEqual(["stocking-failed:never:2027-03-01"]);
  });

  it("a page that fails once is asked for again; a refusal is not", async () => {
    let n = 0;
    const ok = site(() => many(3, 11), (p, y) => (y === 2020 && (n += 1) === 1 ? new Response("down", { status: 503 }) : p));
    expect((await runStocking(ok.f, r2Store(bucket(), ""), TUE)).status.ok).toBe(true);
    const no = site(() => [], () => new Response("no", { status: 403 }));
    await runStocking(no.f, r2Store(bucket(), ""), TUE);
    expect(no.asked).toEqual(["2020 1"]);
  });

  it("every page of a year is read", async () => {
    const s = site(() => many(5, 11), undefined, 2), b = bucket();
    await runStocking(s.f, r2Store(b, ""), TUE);
    expect(dates(b, "wbk:1")!.length).toBe(5);
    expect(s.asked.filter((x) => x.startsWith("2026"))).toEqual(["2026 1", "2026 2", "2026 3"]);
  });

  it("10 stockings gone is a correction; 11 stops the job until the owner takes the list", async () => {
    const keep = [row(7, "2026-01-01")];
    for (const [n, ok] of [[10, true], [11, false]] as const) {
      let rows: Row[] = [...keep, ...many(n, 11)];
      const s = site(() => rows), b = bucket(), st = r2Store(b, "");
      await runStocking(s.f, st, TUE);
      rows = keep;
      const r = await runStocking(s.f, st, WED);
      expect(r.status.ok).toBe(ok);
      expect(dates(b, "wbk:1")?.length).toBe(ok ? undefined : 11);
      expect(r.events.map((e) => [e.title, e.need])).toEqual([ok ? ["GoFishBC corrected 10 stockings in its list", "fyi"] : ["GoFishBC's stocking list looks broken, so the app keeps the last one", undefined]]);
      if (ok) continue;
      expect((await runStocking(s.f, st, WED, { accept: true })).status.ok).toBe(true);
      expect(dates(b, "wbk:1")).toBeUndefined();
    }
  });

  it("150 new stockings in a day is spring; 151 stops the job, and after two weeks without a read it does not", async () => {
    for (const [n, day, ok] of [[150, WED, true], [151, WED, false], [151, new Date("2027-03-10T15:30:00Z"), true]] as const) {
      let rows = many(1, 11);
      const s = site(() => rows), b = bucket(), st = r2Store(b, "");
      await runStocking(s.f, st, TUE);
      rows = [...rows, ...many(n, 11, 1)];
      const r = await runStocking(s.f, st, day);
      expect([n, r.status.ok]).toEqual([n, ok]);
      if (!ok) expect(r.status.error).toBe("GoFishBC's list has 151 new stockings at once; the most in a week before was 118.");
    }
  });

  it("no reviewed list, another format, or no lake of it in the feed: nothing is written", async () => {
    const s = site(() => [row(40, "2026-05-01")]);
    for (const [lakes, why] of [[null, `${LAKES_KEY} is not uploaded: upload the feed inputs`], [{ ...LAKES, format: "stocking-lakes/2" }, `${LAKES_KEY} is not stocking-lakes/1: upload the feed inputs`],
                                [LAKES, "the feed made from GoFishBC's list is not served: no lake in it"]] as const) {
      const b = bucket(lakes);
      expect((await runStocking(s.f, r2Store(b, ""), TUE)).status.error).toBe(why);
      expect([...b.m.keys()]).toEqual([LAKES_KEY]);
    }
  });
});

describe("the switch and the routes", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const post = (path: string, env: object, token = "t") => worker.fetch(new Request(`https://w${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }), { RUN_TOKEN: "t", ...env } as never);

  it("off: nothing is asked of GoFishBC and nothing is written, by the cron or by hand", async () => {
    const asked = vi.fn(); vi.stubGlobal("fetch", asked);
    for (const STOCKING_LIVE of [undefined, "off", "ON", "1"]) {
      const b = bucket(), jobs: Promise<unknown>[] = [];
      expect(await (await post("/run/stocking", { BUCKET: b, STOCKING_LIVE })).json()).toEqual({ ok: true, off: true });
      await worker.scheduled({ cron: "30 15 * * *" }, { BUCKET: b, STOCKING_LIVE } as never, { waitUntil: (p) => jobs.push(p) });
      expect(await Promise.all(jobs)).toEqual([{ ok: true, off: true }]);
      expect([...b.m.keys()]).toEqual([LAKES_KEY]);
    }
    expect(asked).not.toHaveBeenCalled();
  });

  it("on: the run writes the feed and its status, tells the owner, and wakes the phones for a new stocking", async () => {
    vi.useFakeTimers({ now: TUE, toFake: ["Date"] });
    const rows = [row(11, "2026-05-01"), row(40, "2026-05-01")], s = site(() => rows), b = bucket();
    vi.stubGlobal("fetch", s.f);
    const env = { BUCKET: b, STOCKING_LIVE: "on" };
    expect(await (await post("/run/stocking", env)).json()).toEqual({ at: TUE.toISOString(), ok: true, checkedAt: TUE.toISOString(), lakes: 2, newest: "2026-05-01",
      events: ["stocking-new-lake:40"], told: { failed: 0 }, push: null });
    expect(JSON.parse(b.m.get(STOCKING_STATUS_KEY)!)).toMatchObject({ ok: true, lakes: 2 });
    rows.push(row(11, "2027-03-01"));
    vi.setSystemTime(WED);
    expect(await (await post("/run/stocking", env)).json()).toMatchObject({ ok: true, push: { reason: "stocking" } });
    // a read that fails answers 502 and says why
    vi.stubGlobal("fetch", async () => new Response("no", { status: 403 }));
    const bad = await post("/run/stocking", env);
    expect([bad.status, ((await bad.json()) as { error: string }).error]).toEqual([502, "GoFishBC's list of 2026, page 1: HTTP 403"]);
  });

  it("by hand it needs the token, and passes on accept and whole", async () => {
    const b = bucket(), asked = vi.fn(); vi.stubGlobal("fetch", asked);
    expect((await post("/run/stocking", { BUCKET: b, STOCKING_LIVE: "on" }, "no")).status).toBe(403);
    expect(asked).not.toHaveBeenCalled();
    vi.useFakeTimers({ now: TUE, toFake: ["Date"] });
    let rows = [row(7, "2026-01-01"), ...Array.from({ length: 11 }, (_, i) => row(11, `2026-05-${10 + i}`))];
    const s = site(() => rows); vi.stubGlobal("fetch", s.f);
    const env = { BUCKET: b, STOCKING_LIVE: "on" };
    await post("/run/stocking", env);
    rows = rows.slice(0, 1);
    expect((await post("/run/stocking", env)).status).toBe(502);
    s.asked.length = 0;
    expect((await post("/run/stocking?accept=1&whole=1", env)).status).toBe(200);
    expect(s.asked.length).toBe(8);
  });

  it("a read that stopped coming is told, once it has run", async () => {
    const b = new MemBucket();
    expect(await lateJobEvents(b, WED, WED.toISOString())).toEqual([]);
    b.m.set(STOCKING_STATUS_KEY, JSON.stringify({ at: "2027-03-01T15:30:00Z", ok: true }));
    expect((await lateJobEvents(b, WED, WED.toISOString())).map((e) => e.key)).toEqual(["late:stocking list:2027-03-01T15:30:00Z"]);
  });
});
