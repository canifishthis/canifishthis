// (T1685) Each quantity of a gauge by its own rules, on the cases the Python publisher reads too
// (pipeline/tests/test_t1685_gauge_quantities.py), and a forecast that failed once is asked for again.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { percentileInBand, type Band } from "../../../packages/core/src/flow";
import { ageGate, FORECAST_STATE, levelOnRating, parseHourly, percentileOf, runGauges, temperatureEnvelope, waterTemperature } from "../src/gauges/publish";
import type { Fetch } from "../src/io";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";
import CASES from "./fixtures/gauge-quantity-cases.json";

describe("the cases both publishers answer", () => {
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
  it("impossible temperatures kept from before count for nothing", () => {
    expect(temperatureEnvelope({ "08KH020": { "1": [...Array(9).fill(-96.7), ...Array(9).fill(4)] } })).toEqual({});
    expect(temperatureEnvelope({ "08KH020": { "1": [...Array(9).fill(-96.7), ...Array(10).fill(4)] } })).toEqual({ "08KH020": { "1": [4, 4, 4, 4, 4] } });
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
    const run = async (hoursLater: number, break_: (url: string) => Response | null = () => null) => {
      const base = fixtureFetch(rec).fetch;
      const asked: string[] = [];
      const fetch: Fetch = async (url, init) => {
        if (/FeatureServer\/0\?f=json$/.test(url)) return new Response(JSON.stringify({ editingInfo: { dataLastEditDate: 1 } }));
        if (SERIES.test(url)) asked.push(url);
        return break_(url) ?? base(url, init);
      };
      const s = await runGauges({ fetch, feed, priv, now: new Date(Date.parse(rec.now) + hoursLater * 3_600_000),
                                  roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), sleep: async () => {} });
      const index = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, { ahead?: Record<string, { model?: string }> }> };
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
});
