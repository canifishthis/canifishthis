// (T1685) Each quantity of a gauge by its own rules, on the cases the retired Python publisher
// answered the same way, and a forecast that failed once is asked for again.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { percentileInBand, type Band } from "../../../packages/core/src/flow";
import { healthSection } from "../src/email";
import { refusedNumberEvents } from "../src/index";
import { ageGate, dailyMeans, fetchTemperatures, FORECAST_STATE, levelOnRating, levelUnsettled, mergeDaily, parseHourly, percentileOf, runGauges, temperatureEnvelope, tidalMean, waterTemperature } from "../src/gauges/publish";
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
  it.each(CASES.tidal)("where the tide moves the level, the tidal day's average is ranked: $name", (c) => {
    const end = Date.parse("2026-12-20T20:00:00Z"), n = (c.hours * 60) / c.stepMin;
    const recent = Array.from({ length: n + 1 }, (_, i) => {
      const back = ((n - i) * c.stepMin) / 60;
      return [new Date(end - back * 3_600_000).toISOString(), c.mean + c.amp * Math.sin((2 * Math.PI * (c.phase - back)) / 12.42), null] as const;
    }).filter((_, i) => { const back = ((n - i) * c.stepMin) / 60; return !c.hole || back < c.hole[0]! || back > c.hole[1]!; });
    const got = tidalMean(recent);
    if (c.want === null) expect(got).toBeNull();
    else expect(Math.abs(got! - c.want)).toBeLessThan(0.1);
  });
  it("a gauge whose zero moved on a day nobody has settled is not ranked from that day on", () => {
    const clim = { unsettledLevels: { "08KH019": "2026-07-07" } };
    expect(["2026-07-06", "2026-07-07", "2026-12-22"].map((d) => levelUnsettled(clim, "08KH019", d))).toEqual([false, true, true]);
    expect([levelUnsettled(clim, "08GA022", "2026-12-22"), levelUnsettled({}, "08KH019", "2026-12-22")]).toEqual([false, false]);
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
        if (/FeatureServer\/0\?f=json$/.test(url)) return break_(url) ?? new Response(JSON.stringify({ editingInfo: { dataLastEditDate: 1 } }));
        if (SERIES.test(url)) asked.push(url);
        return break_(url) ?? base(url, init);
      };
      const s = await runGauges({ fetch, feed, priv, now: new Date(Date.parse(rec.now) + hoursLater * 3_600_000),
                                  roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), sleep: async () => {}, ...extra });
      const index = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, { floodLate?: true; changeUnknown?: true; change?: unknown; ahead?: Record<string, { model?: string; discharge?: number }>; aheadDays?: { from: string } }> };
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
  /** whose forecast the index gives for tomorrow's flow (nobody's where CLEVER's is not held: ELF never stands in for a flood model, T1932) */
  const tomorrowFrom = (r: { index: Record<string, { ahead?: Record<string, { model?: string }> }> }, st: string) => r.index[st]?.ahead?.["1"]?.model;

  it("is asked for again on the next run, though the Centre issued nothing new, and said to be missing till then", async () => {
    const { st, url } = await lone();
    const run = bed();
    const down = (u: string) => (u === url ? new Response("", { status: 503 }) : null);
    const first = await run(0, down);
    expect(tomorrowFrom(first, st)).toBeUndefined();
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
    // (T1952) the page says why there is no change, on the run that reuses its forecasts too, and only till it is in
    expect([first, second, third].map((r) => r.index[st]!.floodLate)).toEqual([true, true, undefined]);
    expect((await run(0.75)).asked).toEqual([]);         // and never again
  });

  it("(T1952) a gauge that stops answering keeps the late mark only while the flood forecast is late", async () => {
    const { st, url } = await lone();
    const silent = (u: string) => (u.includes(`BC_${st}_hourly`) ? new Response("", { status: 503 }) : null);
    const lost = (u: string) => (u === url ? new Response("", { status: 503 }) : null);
    const run = bed();
    expect((await run(0, lost)).index[st]).toMatchObject({ floodLate: true });
    const still = await run(0.25, (u) => silent(u) ?? lost(u));
    expect(still.index[st]).toMatchObject({ stale: true, floodLate: true });
    // the Centre issues again, with the file: every forecast is read afresh
    const got = await run(0.5, (u) => silent(u) ?? (/FeatureServer\/0\?f=json$/.test(u) ? new Response(JSON.stringify({ editingInfo: { dataLastEditDate: 2 } })) : null));
    expect(got.s.forecastReused).toBe(false);
    expect(got.index[st]).toMatchObject({ stale: true });
    expect(got.index[st]).not.toHaveProperty("floodLate");
  });

  it("(T2082) a gauge whose forecast can't tell the way is marked so, in the index and in its file, on a run that reuses its forecasts and in silence too", async () => {
    const { st, url } = await lone();
    // CLEVER's own number for now, then nothing but 0: no day of it can be true (T1864), and the run is there
    const text = await (await fixtureFetch(rec).fetch(url)).text(), lines = text.split(/\r?\n/);
    const top = lines.findIndex((l) => l.includes("FORECAST_DISCHARGE")), rows = lines.slice(top + 1).filter(Boolean);
    const cols = lines[top]!.split(","), day = cols.indexOf("DATE"), hour = cols.indexOf("HOUR"), flow = cols.indexOf("FORECAST_DISCHARGE");
    expect([day, hour, flow].every((i) => i >= 0)).toBe(true);
    const soon = Date.parse(rec.now) + 2 * 3_600_000;
    const csv = [...lines.slice(0, top + 1), ...rows.map((r) => r.split(",")).map((c) => (Date.parse(`${c[day]!.trim()}T${c[hour]!.trim().padStart(2, "0")}:00:00-08:00`) > soon ? c.map((v, i) => (i === flow ? "0" : v)) : c).join(","))].join("\n");
    const zeros = (u: string) => (u === url ? new Response(csv) : null);
    const silent = (u: string) => (u.includes(`BC_${st}_hourly`) ? new Response("", { status: 503 }) : null);
    const run = bed(), got = [];
    for (const [h, no] of [[0, zeros], [0.25, zeros], [0.5, (u: string) => silent(u) ?? zeros(u)]] as const) {
      const r = await run(h, no), file = await r.file(st);
      got.push([r.index[st], file].map((x) => [x.changeUnknown, x.change, x.floodLate]));
    }
    expect(got).toEqual(Array(3).fill(Array(2).fill([true, undefined, undefined])));
    // and not where the change is told
    const told = await bed()(0);
    expect([told.index[st]!.changeUnknown, (await told.file(st)).changeUnknown]).toEqual([undefined, undefined]);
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
  async function runWith(st: string, edit: (rows: string[][], now: number) => void, rating?: number[][], years = 30, extra?: Record<string, unknown>, ice = false) {
    const rec = loadRecording(FIX), dir = mkdtempSync(join(tmpdir(), "gauges-t1685-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), base = fixtureFetch(rec).fetch;
    if (extra) await feed.put("clim.json", JSON.stringify({ ...JSON.parse((await feed.get("clim.json"))!) as Record<string, unknown>, ...extra }));
    if (rating) {
      const clim = JSON.parse((await feed.get("clim.json"))!) as Record<string, unknown>;
      await feed.put("clim.json", JSON.stringify({ ...clim, ratings: { [st]: rating }, ratingPadM: 0.5,
        stats: { [st]: { level: { years } } } }));
    }
    const fetch: Fetch = async (url, init) => {
      // the recording's water is at the freezing point: only the ice test reads it (T1845)
      if (!ice && url.includes("wateroffice")) return new Response("");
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
    return { obs: JSON.parse((await feed.get("obs.json"))!) as { ice: string[] }, entry: index.stations[st]!, now: JSON.parse((await readStation(feed, st))!).now as Record<string, unknown> };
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

  it("a high level in ice water has no rank in the index, the station file and the rows the alerts read (T1845)", async () => {
    const high = (rows: string[][]) => { for (const r of rows) r[LEVEL] = String(Number(r[LEVEL]) + 5); };
    const { entry, now, obs } = await runWith("07EA004", high, undefined, 30, undefined, true);
    expect(entry).toMatchObject({ percentile: null, ice: true, reports: ["discharge", "level"] });
    expect(entry).not.toHaveProperty("level");
    expect(now).toMatchObject({ percentile: null, ice: true });
    expect(obs.ice).toContain("07EA004");
    expect((await runWith("07EA004", high)).entry).not.toHaveProperty("ice");
  });

  it("ranks nothing by level from the day its zero moved by an unsettled amount", async () => {
    const ranked = async (day: string) => (await runWith("07EA004", () => {}, undefined, 30, { unsettledLevels: { "07EA004": day } })).entry;
    expect((await ranked("2999-01-01")).reports).toEqual(["discharge", "level"]);
    const moved = await ranked("2000-01-01");
    expect(moved.reports).toEqual(["discharge"]);
    expect(moved).not.toHaveProperty("level");
  });

  it("ranks a tidal gauge by its last tidal day, and not at all once its level has stopped", async () => {
    const tidal = { tidal: ["07EA004"] };
    const high = (rows: string[][], t: number) => { for (const r of rows) if (age(r, t) < 4) r[LEVEL] = String(Number(r[LEVEL]) + 1.5); };
    const plain = (await runWith("07EA004", () => {})).entry.level as number, still = (await runWith("07EA004", high)).entry.level as number;
    const got = (await runWith("07EA004", high, undefined, 30, tidal)).entry;
    expect(still).toBeGreaterThan(plain);
    expect(Math.abs((got.level as number) - plain)).toBeLessThan(still - plain);
    const dead = (await runWith("07EA004", (rows, t) => { for (const r of rows) if (age(r, t) < 10) r[LEVEL] = ""; }, undefined, 30, tidal)).entry;
    expect(dead.reports).toEqual(["discharge"]);
    expect(dead).not.toHaveProperty("level");
  });

  it("ranks a flood's level only where the record has years enough to have shown a moved zero", async () => {
    const plain = (await runWith("07EA004", () => {})).now as { discharge: number; level: number };
    const { discharge: q, level: l } = plain;
    const rating = [[q * 0.1, l - 2, l], [q * 0.9, l - 0.2, l + 0.2], [q * 3, l - 0.2, l + 0.2]];
    const flood = (rows: string[][], t: number) => {
      for (const r of rows) { const up = age(r, t) < 6; r[FLOW] = String(up ? q * 2.7 : q); r[LEVEL] = String(up ? l + 1.2 : l); }
    };
    expect((await runWith("07EA004", flood, rating, 5)).entry.reports).toEqual(["discharge", "level"]);
    expect((await runWith("07EA004", flood, rating, 4)).entry.reports).toEqual(["discharge"]);
  });
});
