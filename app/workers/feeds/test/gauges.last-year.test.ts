// T2111: at New Year every gauge lost January to November of the year before (`daily` starts again), months before HYDAT brings that year.
import { describe, expect, it } from "vitest";
import type { Fetch } from "../src/io";
import { dailyGaps, heldLastYear, levelZeroFrom, mergeDaily, runGauges } from "../src/gauges/publish";
import { feedObserved } from "../src/gauges/score";
import { memStore, readStation } from "../parity/gauges/node";

const ST = "08MH001";
type Day = [string, number | null, number | null];
const plus = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
const span = (from: string, to: string, lv: number | null = 1, q: number | null = 50): Day[] => {
  const out: Day[] = [];
  for (let d = from; d <= to; d = plus(d, 1)) out.push([d, lv, q]);
  return out;
};
const ends = (rows: readonly unknown[][] | undefined) => (rows?.length ? [rows.length, rows[0]![0], rows.at(-1)![0]] : null);
/** a year of the archive, blank after its day `to` (of 366) */
const year = (to: number, v = 9) => Array.from({ length: 366 }, (_, i) => (i < to ? v : null));

/** One gauge through the real run, day by day. `last`: the day of the newest reading ECCC has (a silent gauge). */
function gauge(daily: Day[], clim: Record<string, unknown> = {}) {
  const feed = memStore(new Map(Object.entries({ "clim.json": JSON.stringify({ release: "20261019", stations: {}, recentYears: {}, ...clim }), [`${ST}.json`]: JSON.stringify({ station: ST, daily, forecasts: {} }) })));
  const priv = memStore();
  const asked: string[] = [];
  const HEAD = " ID,Date,Water Level / Niveau d'eau (m),Grade,Symbol / Symbole,QA/QC,Discharge / Débit (cms),Grade,Symbol / Symbole,QA/QC";
  return {
    feed, asked,
    setClim: (c: Record<string, unknown>) => feed.put("clim.json", JSON.stringify({ release: "20270419", stations: {}, recentYears: {}, ...c })),
    async on(day: string, last = day) {
      const fetch: Fetch = async (url) => {
        if (!String(url).includes(`_hourly_`)) { asked.push(String(url)); return new Response("", { status: 404 }); }
        const rows = [plus(last, -1), last].flatMap((d) => ["00:00", "06:00"].map((h) => `${ST},${d}T${h}:00-08:00,2,,,1,60,,,1`));
        return new Response([HEAD, ...rows].join("\n"));
      };
      asked.length = 0;
      await runGauges({ fetch, feed, priv, now: new Date(`${day}T20:00:00Z`), roster: [{ station: ST, realtime: true }] as never, sleep: async () => {}, noForecast: true, noReleaseCheck: true });
      return JSON.parse((await readStation(feed, ST))!) as { daily: Day[]; lastYear?: Day[] };
    },
  };
}

describe("(T2111) last year's days stay in a gauge's file until the archive has them", () => {
  it("over New Year, through the year, and gone a year later; `daily` is what it was", async () => {
    const g = gauge(span("2026-01-01", "2026-12-30"));
    let f = await g.on("2026-12-31");
    expect([ends(f.daily), ends(f.lastYear)]).toEqual([[365, "2026-01-01", "2026-12-31"], null]);
    f = await g.on("2027-01-01");
    expect([ends(f.daily), ends(f.lastYear)]).toEqual([[32, "2026-12-01", "2027-01-01"], [334, "2026-01-01", "2026-11-30"]]);
    for (let d = "2027-01-02"; d < "2027-01-31"; d = plus(d, 2)) await g.on(d);
    f = await g.on("2027-01-31");
    expect([ends(f.daily), ends(f.lastYear)]).toEqual([[62, "2026-12-01", "2027-01-31"], [334, "2026-01-01", "2026-11-30"]]);
    f = await g.on("2027-02-01");
    expect([ends(f.daily), ends(f.lastYear)]).toEqual([[32, "2027-01-01", "2027-02-01"], [365, "2026-01-01", "2026-12-31"]]);
    for (const d of ["2027-03-01", "2027-12-30", "2027-12-31"]) f = await g.on(d);
    expect(ends(f.lastYear)).toEqual([365, "2026-01-01", "2026-12-31"]);
    f = await g.on("2028-01-01");
    expect(f.lastYear!.every(([d]) => d.startsWith("2027-") && d < "2027-12-01")).toBe(true);
  });
  it("asks ECCC for no day more: no gap of last year is ever looked for", async () => {
    const holes = span("2026-01-01", "2026-12-30").filter(([d]) => d < "2026-03-01" || d > "2026-07-31");
    const g = gauge(holes);
    for (const d of ["2026-12-31", "2027-01-01", "2027-01-02"]) { await g.on(d); expect(g.asked.filter((u) => u.includes("/daily/"))).toEqual([]); }
    expect(dailyGaps(span("2026-12-01", "2027-01-02"), "2027-01-02")).toEqual([[], []]);
  });
  it("a gauge silent since December that reports again in March keeps the year too", async () => {
    const g = gauge(span("2026-01-01", "2026-12-10"));
    expect((await g.on("2027-01-05", "2026-12-11")).lastYear).toBeUndefined();   // its newest reading is still of 2026
    expect(ends((await g.on("2027-03-01")).lastYear)).toEqual([345, "2026-01-01", "2026-12-11"]);
  });
  it("a reading that goes back over New Year gives `daily` its year again", async () => {
    const g = gauge(span("2026-01-01", "2026-12-30"));
    await g.on("2027-01-01");
    const f = await g.on("2027-01-01", "2026-12-31");
    expect([ends(f.daily), ends(f.lastYear)]).toEqual([[365, "2026-01-01", "2026-12-31"], null]);
  });
  it("the monthly score reads `daily` alone, as before", async () => {
    const g = gauge(span("2026-01-01", "2026-12-30"));
    await g.on("2027-02-01");
    expect(Object.keys((await feedObserved(g.feed, [ST]))[ST]!)).toEqual(["2027-01-31", "2027-02-01"]);
  });
  it("goes from the file in the run that finds the year in the archive, each quantity by itself", async () => {
    const g = gauge(span("2026-01-01", "2026-12-31"));
    await g.on("2027-02-01");
    await g.setClim({ recentYears: { [ST]: { discharge: { 2026: year(365) } } } });
    let f = await g.on("2027-05-01");
    expect([f.lastYear!.length, f.lastYear!.every(([, lv, q]) => lv !== null && q === null)]).toEqual([365, true]);
    await g.setClim({ recentYears: { [ST]: { discharge: { 2026: year(365) }, level: { 2026: year(365) } } } });
    f = await g.on("2027-05-02");
    expect("lastYear" in f).toBe(false);
  });
});

describe("(T2111) heldLastYear", () => {
  const rows = span("2026-01-01", "2027-02-01"), daily = mergeDaily(rows, new Map(), 2027, 2);
  it("the archive has a part of the year: the days after it stay", () => {
    const got = heldLastYear(rows, daily, 2027, { discharge: { 2025: year(365), 2026: year(273) }, level: { 2026: year(365) } }, null);
    expect(ends(got)).toEqual([92, "2026-10-01", "2026-12-31"]);
    expect(got[0]).toEqual(["2026-10-01", null, 50]);
  });
  it("a leap year's last day is its 366th", () => {
    const leap = span("2028-01-01", "2028-12-31");
    expect(ends(heldLastYear(leap, [], 2029, { discharge: { 2028: year(60) }, level: { 2028: year(60) } }, null))).toEqual([306, "2028-03-01", "2028-12-31"]);
    expect(heldLastYear(leap, [], 2029, { discharge: { 2028: year(366) }, level: { 2028: year(366) } }, null)).toEqual([]);
  });
  // MUTATION: `zeroFrom` not read -> Fontas River's level of last year is drawn at 0.07 m and at 95 m in one line
  it("a level from before the gauge's zero moved goes, its flow stays", () => {
    const got = heldLastYear(rows, daily, 2027, null, "2026-08-05");
    expect(got.find(([d]) => d === "2026-08-04")).toEqual(["2026-08-04", null, 50]);
    expect(got.find(([d]) => d === "2026-08-05")).toEqual(["2026-08-05", 1, 50]);
    expect(heldLastYear(span("2026-01-01", "2026-12-31", 1, null), [], 2027, null, "2027-01-01")).toEqual([]);
  });
  it("knows a moved zero from the owner's open list and from the archive's cut", () => {
    const clim = { unsettledLevels: { A: "2026-08-05", B: "2027-06-01" }, levelSince: { A: null, B: 2027, C: 2019 } };
    expect(["A", "B", "C", "D"].map((st) => levelZeroFrom(clim, st, "2027-02-01"))).toEqual(["2026-08-05", "2027-01-01", "2019-01-01", null]);
    expect(levelZeroFrom(clim, "B", "2027-06-01")).toBe("2027-06-01");
    expect(levelZeroFrom(null, "A", "2027-02-01")).toBeNull();
  });
});
