// (T200) the daily stocking read (src/stocking.ts). What must never happen: fish shown in a lake GoFishBC did not mean, a broken
// list taken for the truth, or a read of their site while the switch is off.
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseStockingFeed } from "../../../packages/core/src/stocking";
import worker, { lateJobEvents } from "../src/index";
import { r2Store, type Store } from "../src/io";
import { bcDay, INDEX_KEY, LAKES_KEY, runStocking as run, STATE_KEY, STOCKING_STATUS_KEY, type Index } from "../src/stocking";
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
/** GoFishBC as it answers (the fields of its real answer of 2026-12-28): a year at a time, `size` rows a page. `break_` changes a page before it is served */
function site(rows: () => readonly Row[], break_: (page: any, year: number, n: number) => any = (p) => p, size = 100) {
  const asked: string[] = [];
  const f = async (url: string) => {
    const u = new URL(url), y = u.searchParams.get("start")!.slice(0, 4), n = Number(u.searchParams.get("page"));
    asked.push(`${y} ${n}`);
    const all = rows().filter((r) => r.date.startsWith(y));
    const out = break_({ rows: all.slice((n - 1) * size, n * size), total: all.length, page: n, start: `${y}-01-01`, end: `${y}-12-31`, incomplete: [], facets: {}, selection: {}, generatedAt: "2026-12-28T10:06:00Z" }, Number(y), n);
    return out instanceof Response ? out : Response.json(out);
  };
  return { f, asked };
}
/** a run, and its status kept for the next one, as index.ts does */
async function runStocking(f: Parameters<typeof run>[0], st: Store, now: Date, opts?: Parameters<typeof run>[3]) {
  const r = await run(f, st, now, opts);
  await st.put(STOCKING_STATUS_KEY, JSON.stringify(r.status));
  return r;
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

  it("two loads of one stocking: the second, seen later, gets the first one's day", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    const state = JSON.parse(b.m.get(STATE_KEY)!);
    state.years["2026"].rows = [["2027-02-20"], ["2027-02-10"]].map(([seen]) => [...state.years["2026"].rows[0].slice(0, 6), seen]);
    b.m.set(STATE_KEY, JSON.stringify(state));
    rows.push({ ...rows[0]!, id: (id += 1) });
    expect((await runStocking(s.f, st, WED)).wake).toBe(false);
    expect(index(b).lakes["wbk:1"]!.rows.map((r) => r[5])).toEqual(["2027-02-10", "2027-02-10"]);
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
    ["code", { wbid: "00005XXXX" }, "GoFishBC's list and ours differ on a lake: theirs is ALDER near HOPE, ours is ALDER near HOPE"],
    ["name", { water: "ALDERS" }, "GoFishBC's list and ours differ on a lake: theirs is ALDERS near HOPE, ours is ALDER near HOPE"],
    ["town", { town: null }, "GoFishBC's list and ours differ on a lake: theirs is ALDER, ours is ALDER near HOPE"],
  ])("another %s under the same number: every water of that number goes, and the owner is told", async (_, over, title) => {
    const rows = [row(7, "2026-05-02"), row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(11, "2027-03-01", over));
    const r = await runStocking(s.f, st, WED);
    expect(Object.keys(index(b).lakes)).toEqual(["wbk:3"]);
    expect(r.wake).toBe(false);
    expect(r.events.map((e) => [e.title, e.need])).toEqual([[title, undefined]]);
  });

  it("the reviewed list corrected to the new name: the lake is back the next day, also with years kept under the old name", async () => {
    let rows = [row(7, "2026-05-02"), row(11, "2022-05-01"), row(11, "2026-05-01")];
    const s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows = rows.map((r) => (r.waterbodyId === 11 ? { ...r, water: "ALDERS" } : r));
    await runStocking(s.f, st, WED);
    expect(Object.keys(index(b).lakes)).toEqual(["wbk:3"]);
    b.m.set(LAKES_KEY, JSON.stringify({ ...LAKES, lakes: { ...LAKES.lakes, "11": { ...LAKES.lakes["11"], name: "ALDERS" } } }));
    expect((await runStocking(s.f, st, THU)).events).toEqual([]);
    expect(dates(b, "wbk:1")).toEqual(["2026-05-01", "2022-05-01"]);
    s.asked.length = 0; await runStocking(s.f, st, new Date("2027-03-05T15:30:00Z"));
    expect(s.asked.length).toBe(2);
  });

  it("two numbers on one water: one of them in doubt takes the water off", async () => {
    const both = { ...LAKES, lakes: { ...LAKES.lakes, "40": { code: "00009ZZZZ", name: "NEWMAN", town: "CHASE", items: ["wbk:1"] } } };
    const b = bucket(both), st = r2Store(b, "");
    await runStocking(site(() => [row(11, "2026-05-01"), row(40, "2026-06-01")]).f, st, TUE);
    expect(dates(b, "wbk:1")).toEqual(["2026-06-01", "2026-05-01"]);
    await runStocking(site(() => [row(11, "2026-05-01"), row(40, "2026-06-01", { water: "OTHER" })]).f, st, WED);
    expect(Object.keys(index(b).lakes)).toEqual(["wbk:2"]);
  });

  it("a kind, a stage or a number it cannot read: left out; the lake shows nothing when that is its newest stocking", async () => {
    for (const over of [{ speciesCode: "XX" }, { stage: "Egg" }, { qty: 0 }, { sizeG: 0 }]) {
      const old = site(() => [row(7, "2026-01-01"), row(11, "2026-05-01", over), row(11, "2026-06-01")]), b = bucket();
      const r = await runStocking(old.f, r2Store(b, ""), TUE);
      expect(dates(b, "wbk:1")).toEqual(["2026-06-01"]);
      expect(index(b).newest).toBe("2026-06-01");
      expect(r.events.map((e) => e.title)).toEqual(["GoFishBC's list has a stocking the app cannot read: ALDER, 2026-05-01"]);
      for (const day of ["2026-05-01", "2026-06-01"]) {                                 // older, and on the same day
        const now = site(() => [row(7, "2026-01-01"), row(11, "2026-06-01", over), row(11, day)]), c = bucket();
        await runStocking(now.f, r2Store(c, ""), TUE);
        expect(Object.keys(index(c).lakes)).toEqual(["wbk:3"]);
        if (day === "2026-05-01") expect(index(c).newest).toBe(day);
      }
    }
  });
});

describe("releases without a number of fish or a weight", () => {
  const bare = (n: number) => Array.from({ length: n }, (_, i) => row(7, `2026-06-${String(i + 1).padStart(2, "0")}`, i % 2 ? { qty: null } as never : { sizeG: null } as never));
  it("ten hide their own lake and are told; the day's read goes on", async () => {
    const b = bucket(), r = await runStocking(site(() => [row(11, "2026-05-01"), ...bare(10)]).f, r2Store(b, ""), TUE);
    expect(r.status.ok).toBe(true);
    expect([dates(b, "wbk:1"), dates(b, "wbk:3")]).toEqual([["2026-05-01"], undefined]);
    expect(r.events.some((e) => e.title.startsWith("GoFishBC's list has a stocking the app cannot read: "))).toBe(true);
  });
  it("eleven are another shape: the year is refused", async () => {
    const r = await runStocking(site(() => [row(11, "2026-05-01"), ...bare(11)]).f, r2Store(bucket(), ""), TUE);
    expect(r.status.error).toBe("GoFishBC's list of 2026: 11 rows have no number of fish or no weight");
  });
});

describe("a list that is not whole or looks broken changes nothing", () => {
  const many = (n: number, lake: number, from = 0) => Array.from({ length: n }, (_, i) => row(lake, `2026-${String(1 + Math.floor((i + from) / 28)).padStart(2, "0")}-${String(1 + ((i + from) % 28)).padStart(2, "0")}`));

  it.each([
    ["rows missing", (p: any, y: number) => (y === 2026 ? { ...p, total: p.total + 1 } : p), "GoFishBC's list of 2026, page 2: the pages stop at 3 of 4 rows"],
    ["the same row twice", (p: any, y: number) => (y === 2026 ? { ...p, rows: [p.rows[0], p.rows[1], p.rows[0]] } : p), "GoFishBC's list of 2026: 3 rows, 2 of them different, but it says 3"],
    ["not complete", (p: any) => ({ ...p, incomplete: 1 }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, 1 in end facets "],
    ["a year named as not complete", (p: any) => ({ ...p, incomplete: [2026] }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, [2026] in end facets "],
    ["a list with an empty thing in it", (p: any) => ({ ...p, incomplete: [null] }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, [null] in end facets "],
    ["no word on being complete", (p: any) => ({ ...p, incomplete: undefined }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, undefined in end facets "],
    ["null for `incomplete`", (p: any) => ({ ...p, incomplete: null }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, null in end facets "],
    ["an empty text for `incomplete`", (p: any) => ({ ...p, incomplete: "" }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, \"\" in end facets "],
    ["false for `incomplete`", (p: any) => ({ ...p, incomplete: false }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, false in end facets "],
    ["an empty object for `incomplete`", (p: any) => ({ ...p, incomplete: {} }), "GoFishBC says its list is not complete (each year's rows add up to its own total). 2026: 3 rows, {} in end facets "],
    ["whole by its word, but rows missing", (p: any) => ({ ...p, total: p.total + 1 }), "GoFishBC's list of 2026, page 2: the pages stop at 3 of 4 rows"],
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

  it("the refusal names every year, its rows and the answer's fields", async () => {
    const rows = [...many(3, 11), row(11, "2020-05-01")];
    const r = await runStocking(site(() => rows, (p, y) => (y === 2020 || y === 2026 ? { ...p, incomplete: ["x"] } : p)).f, r2Store(bucket(), ""), TUE);
    expect(r.status.error).toBe("GoFishBC says its list is not complete (each year's rows add up to its own total). "
      + '2020: 1 rows, ["x"] in end facets generatedAt incomplete page rows selection start total; 2026: 3 rows, ["x"] in end facets generatedAt incomplete page rows selection start total');
  });

  it.each([1, 2])("one page of two that is not complete is enough: page %i", async (bad) => {
    const b = bucket(), r = await runStocking(site(() => many(3, 11), (p, y, n) => (y === 2026 && n === bad ? { ...p, incomplete: ["x"] } : p), 2).f, r2Store(b, ""), TUE);
    expect(r.status.error).toContain('2026: 3 rows, ["x"] in ');
    expect(b.m.has(INDEX_KEY)).toBe(false);
  });

  it.each([[[]], [0]])("a list that says %j is not complete is whole", async (incomplete) => {
    const b = bucket(), r = await runStocking(site(() => many(3, 11), (p) => ({ ...p, incomplete })).f, r2Store(b, ""), TUE);
    expect(r.status).toMatchObject({ ok: true, lakes: 2 });
    expect(dates(b, "wbk:1")).toHaveLength(3);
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

  it("a broken list is not taken by waiting, nor by the days that read two years only; accept takes it whole", async () => {
    const base = [row(7, "2026-01-01")], old = many(40, 11).map((r) => ({ ...r, date: r.date.replace("2026", "2022") }));
    for (const [first, then] of [[[...base, ...old], base], [base, [...base, ...many(160, 11)]]] as const) {
      let rows: readonly Row[] = first;
      const s = site(() => rows), b = bucket(), st = r2Store(b, ""), had = () => dates(b, "wbk:1")?.length, before = first.length > 1 ? 40 : undefined;
      await runStocking(s.f, st, TUE);
      rows = then;
      for (const day of [MON, new Date("2027-03-09T15:30:00Z"), new Date("2027-03-16T15:30:00Z"), new Date("2027-04-20T15:30:00Z")])
        expect([(await runStocking(s.f, st, day)).status.blocked, had()]).toEqual([MON.toISOString(), before]);
      const r = await runStocking(s.f, st, new Date("2027-04-21T15:30:00Z"), { accept: true });
      expect([r.status.ok, r.status.blocked, had()]).toEqual([true, undefined, before ? undefined : 160]);
    }
  });

  it("a first list may hold any number of stockings of this year", async () => {
    const b = bucket(), rows = many(200, 11).map((r) => ({ ...r, date: r.date.replace("2026", "2027") }));
    expect((await runStocking(site(() => rows).f, r2Store(b, ""), new Date("2027-12-25T15:30:00Z"))).status.ok).toBe(true);
  });

  it("the feed could not be written: the phones are woken by the next run that writes it", async () => {
    const rows = [row(11, "2026-05-01")], s = site(() => rows), b = bucket(), st = r2Store(b, "");
    await runStocking(s.f, st, TUE);
    rows.push(row(11, "2027-03-01"));
    b.failPut.add(INDEX_KEY);
    expect(await runStocking(s.f, st, WED)).toMatchObject({ wake: false, status: { ok: false, checkedAt: TUE.toISOString() } });
    b.failPut.clear();
    expect((await runStocking(s.f, st, THU)).wake).toBe(true);
    expect(index(b).lakes["wbk:1"]!.rows[0]![5]).toBe("2027-03-03");
  });

  it("kept rows in another format are not used", async () => {
    const b = bucket(); b.m.set(STATE_KEY, JSON.stringify({ format: "stocking-state/0", years: {} }));
    expect((await runStocking(site(() => []).f, r2Store(b, ""), TUE)).status.error).toBe(`${STATE_KEY} is not stocking-state/1`);
  });

  it("no reviewed list, another format, or no lake of it in the feed: nothing is written", async () => {
    const s = site(() => [row(40, "2026-05-01")]);
    for (const [lakes, why] of [[null, `${LAKES_KEY} is not uploaded: upload the feed inputs`], [{ ...LAKES, format: "stocking-lakes/2" }, `${LAKES_KEY} is not stocking-lakes/1: upload the feed inputs`],
                                [LAKES, "the feed made from GoFishBC's list is not served: no lake in it"]] as const) {
      const b = bucket(lakes);
      expect((await runStocking(s.f, r2Store(b, ""), TUE)).status.error).toBe(why);
      expect([...b.m.keys()].filter((k) => k !== STOCKING_STATUS_KEY)).toEqual([LAKES_KEY]);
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

  it("a status that cannot be written fails the run, and says so", async () => {
    vi.useFakeTimers({ now: TUE, toFake: ["Date"] });
    const b = bucket(); b.failPut.add(STOCKING_STATUS_KEY);
    vi.stubGlobal("fetch", site(() => [row(11, "2026-05-01")]).f);
    const r = await post("/run/stocking", { BUCKET: b, STOCKING_LIVE: "on" });
    expect([r.status, ((await r.json()) as { errors: string[] }).errors]).toEqual([502, [`the status was not written: R2 PUT ${STOCKING_STATUS_KEY} 500`]]);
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
    expect((await post("/run/stocking?accept=0", env)).status).toBe(502);
    s.asked.length = 0;
    expect((await post("/run/stocking?accept=1&whole=1", env)).status).toBe(200);
    expect(s.asked.length).toBe(8);
  });

  it("a read that stopped coming is told, once it has run", async () => {
    const b = new MemBucket();
    expect(await lateJobEvents(b, WED, WED.toISOString(), true)).toEqual([]);
    b.m.set(STOCKING_STATUS_KEY, JSON.stringify({ at: "2027-03-01T15:30:00Z", ok: true }));
    const [e, ...more] = await lateJobEvents(b, WED, WED.toISOString(), true);
    expect([e!.key, more]).toEqual(["late:stocking list:2027-03-01T15:30:00Z", []]);
    expect(e!.text).toBe('The daily stocking list (cron "30 15 * * *", 15:30 UTC) last ran 2027-03-01T15:30:00Z, more than 36 h ago: its cron has stopped or every run fails before it records.\n\n'
      + "Look: wrangler tail on the feeds worker; run it by hand: POST /run/stocking (Bearer RUN_TOKEN).");
    expect(await lateJobEvents(b, WED, WED.toISOString(), false)).toEqual([]);          // switched off again
  });
});
