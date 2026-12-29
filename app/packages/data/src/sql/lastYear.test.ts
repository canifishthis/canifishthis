// (T2111) the days of last year that the archive lacks (the feed's `lastYear`) are on last year's line, and are said to be the feed's own.
import { describe, expect, it } from "vitest";
import { GAUGE_FEED_FORMAT } from "@app/core";
import { httpFeed, type Observations } from "../feed/http";
import { flowOnDay } from "../spots/dayFlow";
import type { StationId, WaterSource } from "../index";
import { seriesOf } from "./shared";

const BAND = Array.from({ length: 73 }, () => [10, 20, 30, 40, 50]) as never;
const obs = (priorYears: Record<string, unknown>) => ({ fetchedAt: Date.parse("2027-03-01T20:00:00Z"), at: ["2027-03-01T10:00:00-08:00"], level: [1], discharge: [50],
  daily: [["2026-01-02", 1, 21], ["2026-11-20", 1, 25], ["2027-02-01", 1, 30]], priorYears, forecasts: {}, change: null }) as unknown as Observations;
const source = (o: Observations) => ({ gaugeParameters: async () => ["discharge"], gaugeSeries: async () => seriesOf(BAND, o, "year", "discharge") }) as unknown as WaterSource;

describe("(T2111) last year's days from the feed", () => {
  it("are last year's line, beside the archive's years and not in this year's", () => {
    const v = seriesOf(BAND, obs({ discharge: { 2025: [7, 8] } }), "year", "discharge")!.value;
    expect(v.priorYears.map((p) => [p.year, p.values[1]])).toEqual([[2026, 21], [2025, 8]]);
    expect(v.values.filter((x) => x !== null)).toEqual([30]);
  });
  it("a visit's day is ECCC's provisional mean while the feed has it, HYDAT's when the archive does", async () => {
    expect(await flowOnDay("08MH001", "2026-11-20", { source: source(obs({})) })).toMatchObject({ kind: "flow", discharge: 25, source: "feed" });
    const had = Array.from({ length: 366 }, () => 26);
    expect(await flowOnDay("08MH001", "2026-11-20", { source: source(obs({ discharge: { 2026: had } })) })).toMatchObject({ kind: "flow", discharge: 26, source: "hydat" });
  });
  it("come out of the gauge's file before this year's; a file without them is as before", async () => {
    const read = async (extra: object) => {
      const files: Record<string, object> = { "index.json": { stations: { "08MH001": {} } }, "08MH001.json": { station: "08MH001", recent: [["2027-03-01T10:00:00-08:00", 1, 50]], daily: [["2027-02-01", 1, 30]], ...extra } };
      const fetchFn = (async (url: string) => ({ ok: true, status: 200, json: async () => ({ format: GAUGE_FEED_FORMAT, fetchedAt: "2027-03-01T20:00:00Z", ...files[url.split("/").pop()!] }) })) as unknown as typeof fetch;
      return (await httpFeed("https://x/feeds", fetchFn).observations("08MH001" as StationId))!.daily;
    };
    expect(await read({ lastYear: [["2026-11-20", 1, 25]] })).toEqual([["2026-11-20", 1, 25], ["2027-02-01", 1, 30]]);
    expect(await read({})).toEqual([["2027-02-01", 1, 30]]);
  });
});
