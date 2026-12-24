// (T1685) Each quantity of a gauge by its own rules, on the cases the retired Python publisher
// answered the same way, and a forecast that failed once is asked for again.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { percentileInBand, type Band } from "../../../packages/core/src/flow";
import { healthSection } from "../src/email";
import { refusedNumberEvents } from "../src/index";
import { ageGate, dailyMeans, fetchTemperatures, FORECAST_STATE, levelOnRating, mergeDaily, parseHourly, percentileOf, runGauges, temperatureEnvelope, waterTemperature } from "../src/gauges/publish";
import type { Fetch } from "../src/io";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";
import CASES from "./fixtures/gauge-quantity-cases.json";

describe("the cases of each quantity's rules", () => {
  it.each(CASES.rank)("ranks a value many years share in the middle of them: $name", (c) => {
    expect(percentileOf(c.value, c.band)).toBeCloseTo(c.want, 12);
    expect(percentileInBand(c.value, c.band as unknown as Band)).toBeCloseTo(c.want, 12);   // and the app the same
  });
  it.each(CASES.rating)("a big flood is not a moved gauge: $name", (c) => {
    expect(levelOnRating((CASES.ratings as Record<string, number[][]>)[c.station], c.discharge, c.level, 0.5, c.day, c.daily)).toBe(c.want);
  });
  it.each(CASES.parse)("flow and level each from its own newest row: $name", (c) => {
    const { station: _s, recent: _r, ...got } = parseHourly("08XX001", c.csv)!;
    expect(got).toEqual(c.want);
  });
  it.each(CASES.age)("each quantity goes with its own time: $name", (c) => {
    expect(ageGate(c.entry as Record<string, unknown>, Date.parse(CASES.ageNow))).toEqual(c.want === "same" ? c.entry : c.want);
  });
  it.each(CASES.temperature)("a number no river can have is no temperature: $c", (c) => {
    expect(waterTemperature(c.c)).toBe(c.want);
  });
  it("impossible and old temperatures are not published", async () => {
    const now = Date.parse("2026-12-22T20:00:00Z"), at = (h: number) => new Date(now - h * 3_600_000).toISOString().replace(".000", "");
    const rows: [string, string, number][] = [["08AA001", at(1), -8.2], ["08AA002", at(1), 3.4], ["08AA003", at(7), 5], ["08AA004", at(2), 6],
                                              ["08AA004", at(1), 99999]];
    const fetch: Fetch = async () => new Response(rows.map(([s, t, v]) => `${s},${t},5,${v},,,Provisional,,\n`).join(""));
    expect([...await fetchTemperatures(fetch, [...new Set(rows.map((r) => r[0]))], now, async () => {})])
      .toEqual([["08AA002", [at(1), 3.4]], ["08AA004", [at(2), 6]]]);
  });
  it("impossible temperatures kept from before count for nothing", () => {
    expect(temperatureEnvelope({ "08KH020": { "1": [...Array(9).fill(-96.7), ...Array(9).fill(4)] } })).toEqual({});
    expect(temperatureEnvelope({ "08KH020": { "1": [...Array(9).fill(-96.7), ...Array(10).fill(4)] } })).toEqual({ "08KH020": { "1": [4, 4, 4, 4, 4] } });
  });
});

describe("(T1836) numbers no gauge can send", () => {
  const head = CASES.parse[0]!.csv.split("\n")[0]!;
  // MUTATION: average every row -> the day's mean level is 25001.155
  it("a day's mean leaves them out, and each day is judged beside itself", () => {
    const rows = (day: string, levels: number[]) => levels.map((lv, i) => `08XX001,2026-12-${day}T0${i}:00:00-08:00,${lv},,,1,,,,1`);
    const text = [head, ...rows("21", [340.1, 340.3]), ...rows("22", [1.5, 1.6, 99999, 1.52])].join("\n");
    expect([...dailyMeans(text)]).toEqual([["2026-12-21", [340.2, null]], ["2026-12-22", [1.54, null]]]);
  });
  it.each(CASES.kept)("the kept record: $name", ({ daily, want }) => {
    expect(mergeDaily(daily, new Map(), 2026)).toEqual(want);
  });
  it("the owner is told once for each gauge and day, with nothing to do", () => {
    const day = (h: string) => `2026-12-22T${h}:00-08:00`;
    const [a, ...rest] = refusedNumberEvents("09AA001", [[day("10:30"), "level", 99999], [day("10:35"), "level", 99999]], "2026-12-22T19:00:00Z");
    expect(rest).toEqual([]);
    expect(a).toEqual({ key: "gauge-number:09AA001:2026-12-22", kind: "health", need: "fyi", at: "2026-12-22T19:00:00Z", title: "Gauge 09AA001 sent a number that cannot be real",
      text: "Gauge 09AA001 sent a water level of 99999 m on 2026-12-22 at 10:30, and 1 more like it that day. The app does not use it: the chart has a gap there." });
    expect(healthSection([a!], null).steps).toEqual([{ text: "Nothing to do." }]);
  });
});

describe("a forecast series that was not read", () => {
  const FIX = join(__dirname, "fixtures/gauges");
  const rec = loadRecording(FIX);
  const SERIES = /^https:\/\/bcrfc\.env\.gov\.bc\.ca\/.*\.csv$/i;

  /** runs on one store; `break_` answers a request itself (null: the recording does) */
  function bed() {
    const dir = mkdtempSync(join(tmpdir(), "gauges-t1685-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), priv = dirStore(join(dir, "priv"));
    const run = async (hoursLater: number, break_: (url: string) => Response | null = () => null, extra: Partial<Parameters<typeof runGauges>[0]> = {}) => {
      const base = fixtureFetch(rec).fetch;
      const asked: string[] = [];
      const fetch: Fetch = async (url, init) => {
        if (/FeatureServer\/0\?f=json$/.test(url)) return new Response(JSON.stringify({ editingInfo: { dataLastEditDate: 1 } }));
        if (SERIES.test(url)) asked.push(url);
        return break_(url) ?? base(url, init);
      };
      const s = await runGauges({ fetch, feed, priv, now: new Date(Date.parse(rec.now) + hoursLater * 3_600_000),
                                  roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), sleep: async () => {}, ...extra });
      const index = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, { ahead?: Record<string, { model?: string; discharge?: number }>; aheadDays?: { from: string } }> };
      const missing = (JSON.parse((await priv.get(FORECAST_STATE))!) as { missing?: [string, string][] }).missing;
      return { s, asked, index: index.stations, missing, file: async (st: string) => JSON.parse((await readStation(feed, st))!) };
    };
    return run;
  }
  const stationOf = (url: string) => /([0-9]{2}[A-Z]{2}[0-9]{3})/.exec(url)![1]!;
  /** a station whose only flow forecast is CLEVER's, and that series' address (ELF gives it a level too) */
  async function lone(): Promise<{ url: string; st: string }> {
    const { asked, file } = await bed()(0);
    for (const url of asked) {
      const st = stationOf(url);
      if (new RegExp(`/${st}\\.CSV$`).test(url) && !("COFFEE" in ((await file(st)).forecasts as object))) return { st, url };
    }
    throw new Error("the recording has no station forecast by CLEVER and not COFFEE: give this test another way to lose a forecast");
  }
  /** whose forecast the index gives for tomorrow's flow (ELF's stands in where CLEVER's is not held) */
  const tomorrowFrom = (r: { index: Record<string, { ahead?: Record<string, { model?: string }> }> }, st: string) => r.index[st]?.ahead?.["1"]?.model;

  it("is asked for again on the next run, though the Centre issued nothing new, and said to be missing till then", async () => {
    const { st, url } = await lone();
    const run = bed();
    const down = (u: string) => (u === url ? new Response("", { status: 503 }) : null);
    const first = await run(0, down);
    expect(tomorrowFrom(first, st)).toBe("ELF");
    expect(first.s.seriesFailed).toEqual([`${st} CLEVER`]);
    const second = await run(0.25, down);
    expect(second.s.forecastReused).toBe(true);
    expect(second.asked).toEqual([url]);                 // that one alone
    expect(second.s.seriesFailed).toEqual(first.s.seriesFailed);
    const third = await run(0.5);
    expect(third.asked).toEqual([url]);
    expect(third.s.seriesFailed).toBeUndefined();
    expect(tomorrowFrom(third, st)).toBe("CLEVER");
    expect(Object.values((await third.file(st)).forecasts as Record<string, { series?: unknown }>).every((f) => f.series)).toBe(true);
    expect(third.missing).toEqual([]);
    expect((await run(0.75)).asked).toEqual([]);         // and never again
  });

  // (T1836) MUTATION: leave `refused` out of the run's summary -> undefined
  it("a run says which gauge sent an impossible number, and publishes the number before it", async () => {
    const good = await bed()(0);
    const st = good.s.stationFiles!.find((x) => [...rec.urls.keys()].some((u) => u.includes(`BC_${x}_hourly`)) && typeof (good.index[x] as { level?: number }).level === "number")!;
    const url = [...rec.urls.keys()].find((u) => u.includes(`BC_${st}_hourly`))!;
    const text = (await (await fixtureFetch(rec).fetch(url)).text()).trimEnd();
    const last = text.split("\n").at(-1)!.split(",");
    const at = last[1]!.replace(/T\d\d:\d\d/, "T23:59");
    const broken = `${text}\n${[st, at, "99999", ...last.slice(3).map(() => "")].join(",")}\n`;
    const r = await bed()(0, (u) => (u === url ? new Response(broken) : null));
    expect(r.s.refused).toEqual([{ station: st, numbers: [[at, "level", 99999]] }]);
    expect((r.index[st] as { level?: number }).level).toBe((good.index[st] as { level?: number }).level);
  });

  it("read for a station whose own file the run could not make is asked for with the next one", async () => {
    const { st, url } = await lone();
    const run = bed();
    const first = await run(0, (u) => (u.includes(`BC_${st}_hourly`) ? new Response("", { status: 503 }) : null));
    expect(first.missing).toEqual([[st, "CLEVER"], [st, "ELF"]]);
    const second = await run(0.25);
    expect(second.asked).toContain(url);
    expect(second.asked).toHaveLength(2);
    expect(tomorrowFrom(second, st)).toBe("CLEVER");
    expect(second.missing).toEqual([]);
  });

  it("stays on the list through a hand run on a few stations, which writes no index", async () => {
    const { st, url } = await lone();
    const run = bed();
    const first = await run(0, (u) => (u === url ? new Response("", { status: 503 }) : null));
    expect(first.missing).toEqual([[st, "CLEVER"]]);
    expect((await run(0.25, () => null, { limit: 100 })).missing).toEqual([[st, "CLEVER"]]);
    const third = await run(0.5);
    expect(third.asked).toEqual([url]);
    expect(tomorrowFrom(third, st)).toBe("CLEVER");
  });

  it("yesterday's days ahead do not stay under today's, for a station whose own file failed when the day turned", async () => {
    const { st } = await lone();
    const down = (u: string) => (u.includes(`BC_${st}_hourly`) ? new Response("", { status: 503 }) : null);
    const run = bed(), clean = bed();
    await run(0);
    await run(12, down);                                  // past the Centre's midnight
    const late = await run(12.5);
    await clean(0);
    await clean(12);
    const good = await clean(12.5);
    expect(late.s.forecastReused).toBe(true);
    expect(late.index[st]!.aheadDays!.from).toBe(good.index[st]!.aheadDays!.from);
    expect(late.index[st]!.ahead).toEqual(good.index[st]!.ahead);
  });
});

describe("a gauge whose flow stopped while its level goes on", () => {
  const FIX = join(__dirname, "fixtures/gauges");
  /** the recording with one station's CSV rewritten, run once */
  async function runWith(st: string, edit: (rows: string[][], now: number) => void, rating?: number[][]) {
    const rec = loadRecording(FIX), dir = mkdtempSync(join(tmpdir(), "gauges-t1685-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), base = fixtureFetch(rec).fetch;
    if (rating) {
      const clim = JSON.parse((await feed.get("clim.json"))!) as Record<string, unknown>;
      await feed.put("clim.json", JSON.stringify({ ...clim, ratings: { [st]: rating }, ratingPadM: 0.5 }));
    }
    const fetch: Fetch = async (url, init) => {
      const r = await base(url, init);
      if (!url.includes(`BC_${st}_hourly`)) return r;
      const [head, ...lines] = (await r.text()).trimEnd().split("\n");
      const rows = lines.map((l) => l.split(","));
      edit(rows, Date.parse(rec.now));
      return new Response([head, ...rows.map((c) => c.join(","))].join("\n"));
    };
    await runGauges({ fetch, feed, priv: dirStore(join(dir, "priv")), now: new Date(rec.now),
                      roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), sleep: async () => {} });
    const index = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, Record<string, unknown>> };
    return { entry: index.stations[st]!, now: JSON.parse((await readStation(feed, st))!).now as Record<string, unknown> };
  }
  const LEVEL = 2, FLOW = 6;
  const age = (r: string[], now: number) => (now - Date.parse(r[1]!)) / 3_600_000;

  it("shows its level, ranked, once the flow is over six hours old: never the flow with no rank", async () => {
    const { entry, now } = await runWith("07EA004", (rows, t) => { for (const r of rows) if (age(r, t) < 6.5) r[FLOW] = ""; });
    expect(entry).toMatchObject({ parameter: "level", reports: ["level"] });
    expect(entry.percentile).toBe(entry.level);
    expect(entry.percentile).toBeGreaterThan(0);
    expect(entry).not.toHaveProperty("discharge");
    expect(now).toMatchObject({ parameter: "level", percentile: entry.percentile });
  });

  it("holds the level to the record with a flow of its own row: a rise since the last flow is no moved gauge", async () => {
    const plain = (await runWith("07EA004", () => {})).now as { discharge: number; level: number };
    const at = [plain.level - 0.2, plain.level + 0.2], rating = [[plain.discharge * 0.5, ...at], [plain.discharge * 1.5, ...at], [plain.discharge * 3, ...at]];
    // that much higher WITH its flow on the same row is a moved gauge
    const moved = await runWith("07EA004", (rows) => { for (const r of rows) r[LEVEL] = String(Number(r[LEVEL]) + 5); }, rating);
    expect(moved.entry.reports).toEqual(["discharge"]);
    // the level goes far off the rating of a flow three hours old, as on a river that rises fast
    const { entry } = await runWith("07EA004", (rows, t) => {
      for (const r of rows) if (age(r, t) < 3) { r[FLOW] = ""; r[LEVEL] = String(Number(r[LEVEL]) + 5); }
    }, rating);
    expect(entry.reports).toEqual(["discharge", "level"]);
    expect(entry.level).toBe(0.95);
  });
});
