// T2175: RIFFLE held against the river. Every day: two days' old forecast of the newest whole day, against "no change", told after three worse days in a row.
// Every month: against each of the Centre's forecasts, on the same gauges and days, high water counted, and the Centre's own score untouched by it.
import { describe, expect, it } from "vitest";
import { shardKeyOfStation } from "../../../packages/core/src/gaugeShards";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { type Case, ownScores, poolOwn, runSkill, skillText } from "../src/gauges/score";
import { addDays } from "../src/gauges/time";
import { checkAgainstRiver, CHECK_KEY, CHECK_MIN, WORSE_DAYS } from "../src/riffle";

const store = (o: Record<string, string> = {}) => {
  const m = new Map(Object.entries(o));
  return { m, get: async (k: string) => m.get(k) ?? null, put: async (k: string, b: string) => void m.set(k, b) };
};
const IDS = Array.from({ length: CHECK_MIN }, (_, i) => `08A${String.fromCharCode(65 + (i % 7))}${String(i).padStart(3, "0")}`);
const river = (flow: (day: string) => number, ids = IDS, from = "2027-01-01", days = 20) => {
  const shards: Record<string, Record<string, unknown>> = {};
  for (const st of ids) (shards[shardKeyOfStation(st)] ??= {})[st] = { station: st, daily: Array.from({ length: days }, (_, i) => { const d = addDays(from, i); return [d, 1, flow(d)]; }) };
  return store(Object.fromEntries(Object.entries(shards).map(([k, v]) => [k, `{${Object.entries(v).map(([s, f]) => `"${s}":${JSON.stringify(JSON.stringify(f))}`).join(",\n")}}`])));
};
const run = (day: string, flow: (d: string) => number) => JSON.stringify({ format: FEED_FORMATS.riffleRun, madeAt: `${addDays(day, 1)}T12:20:00Z`, weather: `${addDays(day, 1)}T06Z`, day,
  days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), stations: Object.fromEntries(IDS.map((st) => [st, { flow: Array.from({ length: 9 }, (_, i) => flow(addDays(day, i + 1))) }])) });
const dayNo = (d: string) => Number(d.slice(8));
const rising = (d: string) => 10 + dayNo(d);
const now = (d: number) => new Date(Date.UTC(2027, 0, d, 13, 12));

describe("checkAgainstRiver", () => {
  const runs = (flow: (d: string) => number) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => { const d = addDays("2027-01-01", i); return [`runs/${d}.json`, run(d, flow)]; }));
  it("sets down each day once: how far the middle gauge was from RIFFLE's forecast and from no change", async () => {
    const r = store({ ...runs(rising), "latest.json": run("2027-01-04", rising) });
    const got = await checkAgainstRiver(r, river(rising), now(5));
    expect(got.events).toEqual([]);
    expect(got.did).toContain("2027-01-04: 100 gauges");
    expect(JSON.parse(r.m.get(CHECK_KEY)!)).toEqual({ days: [{ day: "2027-01-04", n: 100, riffle: 0, noChange: +Math.log2(14 / 12).toFixed(4) }] });
    expect((await checkAgainstRiver(r, river(rising), now(5))).did).toBe("2027-01-04 is done");
  });
  it("leaves out the gauges that RIFFLE takes to stand in ice: the reading is the one that is too high", async () => {
    const iced = JSON.parse(run("2027-01-02", rising));
    iced.stations[IDS[0]!] = { flow: Array(9).fill(0.1), ice: true };
    const r = store({ "runs/2027-01-02.json": JSON.stringify(iced), "latest.json": run("2027-01-04", rising) }), ids = [...IDS, "08ZZ999"];
    expect((await checkAgainstRiver(r, river(rising, ids), now(5))).did).toBe(`2027-01-04: only ${CHECK_MIN - 1} gauges to compare`);
  });
  it("is told on the third worse day in a row, under one name for the whole spell; a good day ends it", async () => {
    const r = store({ ...runs((d) => rising(d) * (dayNo(d) === 8 ? 1 : 3)), "latest.json": run("2027-01-04", rising) }), feed = river(rising), keys: string[][] = [];
    for (let d = 4; d <= 12; d++) keys.push((await checkAgainstRiver(r, feed, now(d))).events.map((e) => e.key));
    expect(WORSE_DAYS).toBe(3);
    expect(keys).toEqual([[], [], ["riffle-worse:2027-01-03"], ["riffle-worse:2027-01-03"], ["riffle-worse:2027-01-03"], [], [], [], ["riffle-worse:2027-01-09"]]);
  });
  it("a day with no check between two worse ones breaks the spell; a dry gauge is not compared", async () => {
    const bad = (d: string) => rising(d) * 3, r = store({ ...runs(bad), "latest.json": run("2027-01-04", rising) });
    const keys: number[] = [];
    for (const d of [4, 5, 7, 8]) keys.push((await checkAgainstRiver(r, river(rising), now(d))).events.length);
    expect(keys).toEqual([0, 0, 0, 0]);
    expect((await checkAgainstRiver(r, river((d) => (d === "2027-01-08" ? 0 : 5)), now(9))).did).toBe("2027-01-08: only 0 gauges to compare");
  });
  it("nothing to compare: says so, and keeps no day", async () => {
    const last = { "latest.json": run("2027-01-04", rising) };
    expect((await checkAgainstRiver(store(), river(rising), now(5))).did).toBe("no run yet");
    expect((await checkAgainstRiver(store(last), river(rising), now(5))).did).toBe("no run of 2027-01-02 to hold against 2027-01-04");
    const few = store({ ...last, ...runs(rising) });
    expect((await checkAgainstRiver(few, river(rising, IDS.slice(1)), now(5))).did).toBe("2027-01-04: only 99 gauges to compare");
    expect(few.m.has(CHECK_KEY)).toBe(false);
  });
  it("a result that the gauge run would refuse is an error here, so the owner hears of it", async () => {
    await expect(checkAgainstRiver(store({ "latest.json": JSON.stringify({ format: FEED_FORMATS.riffleRun, day: "2027-01-04" }) }), river(rising), now(5))).rejects.toThrow("has no madeAt");
    await expect(checkAgainstRiver(store({ "latest.json": run("2027-01-04", rising), "runs/2027-01-02.json": run("2027-01-01", rising) }), river(rising), now(5))).rejects.toThrow("is of 2027-01-01");
  });
});

describe("RIFFLE in the monthly score", () => {
  const rank = () => (v: number) => Math.min(1, v / 100);   // 75 and over is high
  const c = (station: string, obs: number, by: Record<string, number>, issued = "2026-10-05"): Case => ({ station, issued, lead: 1, day: addDays(issued, 1), obs, by });
  it("counts each rival on the gauges both told, and high water caught and told for nothing", () => {
    const all = [c("a", 80, { RIFFLE: 80, CLEVER: 40 }), c("b", 40, { RIFFLE: 80, CLEVER: 40, ELF: 20 }), c("c", 80, { CLEVER: 80 }), c("d", 80, { RIFFLE: 40, CLEVER: 80 }), c("e", 80, { RIFFLE: 80, CLEVER: 80 })];
    const read = { read: new Map([["a\u00002026-10-05", 20]]), late: new Set(["d\u00002026-10-05\u0000CLEVER", "e\u00002026-10-05\u0000RIFFLE"]) };
    expect(ownScores(all, read, rank, [1])).toEqual({ "1": { "2026-10-05": {
      CLEVER: { n: 2, own: 0.5, rival: 0.5, nr: 2, ownRight: 1, rivalRight: 1, high: 1, ownCaught: 1, rivalCaught: 0, ownFalse: 1, rivalFalse: 0 },
      ELF: { n: 1, own: 1, rival: 1, nr: 1, ownRight: 0, rivalRight: 0, high: 0, ownCaught: 0, rivalCaught: 0, ownFalse: 1, rivalFalse: 0 },
      "no change": { n: 1, own: 0, rival: 2, nr: 1, ownRight: 1, rivalRight: 0, high: 1, ownCaught: 1, rivalCaught: 0, ownFalse: 0, rivalFalse: 0 },
    } } });
  });
  it("pools the months with each day once, and says who is better only past chance and enough days", () => {
    const month = (from: number, n: number, own: number) => ({ "1": Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays("2026-10-01", from + i),
      { CLEVER: { n: 10, own: own + (i % 2) / 100, rival: 0.5, nr: 10, ownRight: 8, rivalRight: 6, high: 1, ownCaught: 1, rivalCaught: 0, ownFalse: 0, rivalFalse: 1 } }])) });
    expect(poolOwn([month(0, 20, 0.2), month(19, 20, 0.2)], [1])["1"]!.CLEVER).toMatchObject({ issueDays: 39, n: 400, ownRight: 0.8, rivalRight: 0.6, high: 40, ownCaught: 40, rivalFalse: 40, why: "RIFFLE is better" });
    expect(poolOwn([month(0, 39, 0.8)], [1])["1"]!.CLEVER!.why).toBe("RIFFLE IS WORSE");
    expect(poolOwn([month(0, 2, 0.2)], [1])["1"]!.CLEVER!.why).toContain("too few days");
    // a day in two months: its errors weighed by its gauges, never counted as two days
    const v = { nr: 0, ownRight: 0, rivalRight: 0, high: 0, ownCaught: 0, rivalCaught: 0, ownFalse: 0, rivalFalse: 0 };
    expect(poolOwn([{ "1": { d: { ELF: { ...v, n: 30, own: 0.1, rival: 0.5 } } } }, { "1": { d: { ELF: { ...v, n: 10, own: 0.5, rival: 0.1 } } } }], [1])["1"]!.ELF).toMatchObject({ issueDays: 1, n: 40, own: 0.2, rival: 0.4 });
    // enough days, and too few gauges on them; and a difference inside its own error
    const thin = (diff: (i: number) => number, n: number) => ({ "1": Object.fromEntries(Array.from({ length: 25 }, (_, i) => [addDays("2026-10-01", i), { ELF: { ...v, n, own: 0.5 + diff(i), rival: 0.5 } }])) });
    expect(poolOwn([thin(() => -0.2, 2)], [1])["1"]!.ELF!.why).toContain("too few forecasts");
    expect(poolOwn([thin((i) => (i % 2 ? 0.3 : -0.28), 20)], [1])["1"]!.ELF!.why).toBe("no clear difference");
  });
  it("leaves the Centre's score as it is without our runs, and reports ours beside it", async () => {
    const days = Array.from({ length: 20 }, (_, i) => addDays("2026-10-01", i)), ids = IDS.slice(0, 20), flow = (d: string) => 20 + 5 * Math.sin(dayNo(d));
    const line = (model: string, f: number, h: string) => days.flatMap((d) => ids.map((station) => JSON.stringify({ station, model, issuedAt: `${d}T${h}:00:00-08:00`, at: `${d}T20:30:00Z`, observed: flow(d), scale: 1,
      days: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [addDays(d, i), flow(addDays(d, i)) * f])) })));
    const centre = [...line("CLEVER", 1.5, "10"), ...line("COFFEE", 0.6, "11")], ours = line("RIFFLE", 1.05, "05");
    const clim = JSON.stringify({ stations: Object.fromEntries(ids.map((s) => [s, { discharge: Object.fromEntries(Array.from({ length: 73 }, (_, p) => [p, [12, 16, 20, 25, 32]])) }])) });
    const score = (lines: string[]) => { const feed = river(flow, ids, "2026-10-01", 31); feed.m.set("clim.json", clim);
      return runSkill({ feed, priv: store({ "runs/2026-10.jsonl": lines.join("\n") }), now: new Date("2026-11-12T10:55:00Z"), weights: { CLEVER: 1, COFFEE: 1 } }); };
    const before = await score(centre), after = await score([...centre, ...ours]);
    const { own, ...rest } = after;
    expect(rest).toEqual({ ...before });
    expect(before.own).toBeUndefined();
    expect(Object.keys(own!["1"]!).sort()).toEqual(["CLEVER", "COFFEE", "no change"]);
    expect(own!["1"]!.CLEVER).toMatchObject({ issueDays: 20, own: 0.07, rival: 0.585, why: "RIFFLE is better" });
    expect(skillText(before)).not.toContain("RIFFLE");
    expect(skillText(after)).toMatch(/1 day ahead, against CLEVER: RIFFLE is better\. Right \d+ % against \d+ %, over 20 days\. Above normal \(the top quarter of its record\) came \d+ times/);
  });
});
