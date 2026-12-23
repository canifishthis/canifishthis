// T1790: the parts of a gauge run that talk to a source or carry the last run forward, one at a time. These cases were
// the Python publisher's (test_feed_temperature, test_forecast_series_carry, test_feed_gaps, test_forecast_change); the
// whole run is gauges.golden.test.ts. Nothing here reaches the network.
import { describe, expect, it } from "vitest";
import { withSeries, type Runs, type Summary } from "../src/gauges/forecast";
import { accumulateTemperatures, fetchTemperatures, runGauges, TEMP_SAMPLES_PER_PENTAD } from "../src/gauges/publish";
import type { Fetch } from "../src/io";
import { appendRuns } from "../src/gauges/skill";
import { memStore, readStation } from "../parity/gauges/node";

const NOW = Date.parse("2026-10-21T21:00:00Z");
/** a Fetch that answers by address and keeps what it was asked */
const answering = (body: (url: string) => string | null) => {
  const asked: string[] = [];
  const fetch: Fetch = async (url) => {
    asked.push(url);
    const b = body(url);
    return b === null ? new Response("", { status: 422 }) : new Response(b);
  };
  return { fetch, asked };
};

describe("water temperatures", () => {
  // The Water Office answers bursts with a bare 422 that succeeds on the next try: on 2026-10-21 three of six batches
  // failed that way and the map lost 146 of 270 water temperatures.
  it("a batch that fails is asked again, waiting longer each time", async () => {
    const answers = [null, null, "08MH001,2026-10-21T16:00:00Z,5,9.5,,,Provisional,,\n"];
    const slept: number[] = [];
    const got = await fetchTemperatures(answering(() => answers.shift()!).fetch, ["08MH001"], NOW, async (ms) => void slept.push(ms));
    expect([...got]).toEqual([["08MH001", ["2026-10-21T16:00:00Z", 9.5]]]);
    expect(slept).toEqual([5000, 10000]);
  });
  it("a batch that never answers is given up after four tries, and is no reading", async () => {
    const { fetch, asked } = answering(() => null);
    expect((await fetchTemperatures(fetch, ["08MH001"], NOW, async () => {})).size).toBe(0);
    expect(asked.length).toBe(4);
  });
  it("the history grows a run at a time, pentads apart; a station with no sensor is absent, never zero", () => {
    const add = (t: string | null, v: number, pent: number) => JSON.stringify(accumulateTemperatures(t, new Map([["A", ["t", v]]]), pent));
    expect(JSON.parse(add(add(add(null, 10, 1), 11, 1), 20, 2))).toEqual({ A: { "1": [10, 11], "2": [20] } });
    expect(accumulateTemperatures(null, new Map(), 5)).toEqual({});
  });
  it("one pentad keeps its newest samples and no more", () => {
    const full = JSON.stringify({ A: { "3": Array.from({ length: TEMP_SAMPLES_PER_PENTAD }, (_, i) => i) } });
    const vals = accumulateTemperatures(full, new Map([["A", ["t", 999]]]), 3).A!["3"]!;
    expect([vals.length, vals[0], vals.at(-1)]).toEqual([TEMP_SAMPLES_PER_PENTAD, 1, 999]);
  });
});

describe("a forecast series already on file is carried, not asked for again", () => {
  // The bug: the carry decided on the issue time but had no series to write, so the station files lost it (897 of 925
  // runs "already current", one file with a series left).
  const SERIES = { at: ["2026-09-04T00:00:00-08:00"], mid: [11], level_mid: [null] };
  const carry = async (now: Record<string, unknown>, was: Record<string, unknown> | null) => {
    const { fetch, asked } = answering(() => null);
    const out = await withSeries(fetch, { "08MH001": now } as Summary, new Set(["08MH001"]), (was ? { "08MH001": was } : {}) as Record<string, Runs>, null, () => {});
    const series = Object.fromEntries(Object.entries(out["08MH001"]!).map(([m, r]) => [m, r.series ?? null]));
    return { series, asked: asked.length };
  };
  it("the same issue keeps its series and makes no request", async () => {
    expect(await carry({ CLEVER: { issuedAt: "T1" } }, { CLEVER: { issuedAt: "T1", series: SERIES } })).toEqual({ series: { CLEVER: SERIES }, asked: 0 });
  });
  it("a new issue never shows the old series: it is asked for", async () => {
    expect(await carry({ CLEVER: { issuedAt: "T2" } }, { CLEVER: { issuedAt: "T1", series: SERIES } })).toEqual({ series: { CLEVER: null }, asked: 1 });
  });
  it("nothing on file, or a file with no series: asked for", async () => {
    expect(await carry({ CLEVER: { issuedAt: "T1" } }, null)).toEqual({ series: { CLEVER: null }, asked: 1 });
    expect(await carry({ CLEVER: { issuedAt: "T1" } }, { CLEVER: { issuedAt: "T1" } })).toEqual({ series: { CLEVER: null }, asked: 1 });
  });
  it("each model on its own clock", async () => {
    expect(await carry({ CLEVER: { issuedAt: "T1" }, ELF: { issuedAt: "T2" }, COFFEE: { issuedAt: "T9" } },
                       { CLEVER: { issuedAt: "T1", series: SERIES }, ELF: { issuedAt: "T2", series: SERIES }, COFFEE: { issuedAt: "T3", series: SERIES } }))
      .toEqual({ series: { CLEVER: SERIES, ELF: SERIES, COFFEE: null }, asked: 1 });
  });
  it("a stamp from an older file is zoned as it is carried", async () => {
    const old = { at: ["2026-09-04T00:00:00", "2026-09-05"], mid: [11, 12], level_mid: [null, null] };
    expect((await carry({ ELF: { model: "ELF", issuedAt: "2026-09-04T09:51:00" } }, { ELF: { issuedAt: "2026-09-04T09:51:00", series: old } })).series)
      .toEqual({ ELF: { at: ["2026-09-04T00:00:00-08:00", "2026-09-05"], mid: [11, 12], level_mid: [null, null] } });
  });
  it("only a moved, current run of a published station is asked for, and the log says so", async () => {
    const { fetch, asked } = answering(() => null);
    const lines: string[] = [];
    await withSeries(fetch, {
      "08A": { CLEVER: { issuedAt: "2026-10-22T09:43:00" }, ELF: { issuedAt: "2026-10-22T12:53:00" } },   // moved; carried
      "08B": { ELF: { issuedAt: "2026-09-24T09:27:00" } },                                                // stale
      "08C": { COFFEE: { issuedAt: "2026-10-22T09:05:00" } },                                             // not published
    } as Summary, new Set(["08A", "08B"]), { "08A": { CLEVER: { issuedAt: "2026-10-21T09:40:00", series: SERIES }, ELF: { issuedAt: "2026-10-22T12:53:00", series: SERIES } } } as Record<string, Runs>,
      Date.parse("2026-10-22T22:00:00Z"), (s) => lines.push(s));
    expect(asked.length).toBe(1);
    expect(asked[0]).toContain("08A");
    expect(lines[0]).toMatch(/^  series   1 requests, \d fetched, 1 carried forward, 1 stale skipped \(4 runs\)$/);
  });
});

describe("a station's daily record and the archive", () => {
  const ST = "08ZZ001";
  const HOURLY = "ID,Date,Water Level / Niveau d'eau (m),Grade,Symbol / Symbole,QA/QC,Discharge / Débit (cms),Grade,Symbol / Symbole,QA/QC\n"
    + ["2026-10-20", "2026-10-21"].map((d) => `${ST},${d}T12:00:00-08:00,9,,,,9,,,\n`).join("");
  const days = (a: string, b: string) => {
    const out: string[] = [];
    for (let t = Date.parse(a); t <= Date.parse(b); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
    return out;
  };
  /** ECCC's 30-day daily file: every value the day of the month, so a filled row is told from a seeded 1 */
  const ARCHIVE = `ID,Date,Water Level / Niveau d'eau (m),Grade,Symbol / Symbole,QA/QC,Discharge / Débit (cms),Grade,Symbol / Symbole,QA/QC\n`
    + days("2026-09-22", "2026-10-21").map((d) => `${ST},${d}T00:00:00-08:00,2,,,,${+d.slice(8)},,,\n`).join("");
  const run = async (have: string[] | null) => {
    const { fetch, asked } = answering((u) => (/_hourly_hydrometric\.csv$/.test(u) ? HOURLY : /_daily_hydrometric\.csv$/.test(u) ? ARCHIVE : null));
    // no shard yet: the one-off migration reads the station's own object
    const feed = memStore(new Map([["clim.json", JSON.stringify({ release: "20260717", stations: {} })],
      ...(have ? [[`${ST}.json`, JSON.stringify({ station: ST, daily: have.map((d) => [d, 1, 1]) })] as [string, string]] : [])]));
    const s = await runGauges({ fetch, feed, priv: memStore(), now: new Date(NOW + 6 * 3_600_000), roster: [{ station: ST, realtime: true, active: true }],
                                sleep: async () => {}, noForecast: true, noReleaseCheck: true, changeAware: false });
    const daily = JSON.parse((await readStation(feed, ST))!).daily as Array<[string, number, number]>;
    const index = JSON.parse((await feed.get("index.json"))!) as Record<string, unknown>;
    return { daily, s, index, archive: asked.filter((u) => /_daily_hydrometric/.test(u)).length };
  };
  it("a gap inside the window is filled from the archive, which rewrites its window and nothing older", async () => {
    const r = await run(days("2026-01-01", "2026-10-19").filter((d) => !["2026-10-05", "2026-10-06"].includes(d)));
    const row = Object.fromEntries(r.daily.map((d) => [d[0], d]));
    expect([row["2026-10-05"], row["2026-10-06"], row["2026-10-09"], row["2026-09-01"]]).toEqual([
      ["2026-10-05", 2, 5], ["2026-10-06", 2, 6], ["2026-10-09", 2, 9], ["2026-09-01", 1, 1]]);
    expect([r.archive, r.s.archive, r.s.gapsBeyondWindow]).toEqual([1, { asked: 1, filled: 1 }, {}]);
  });
  it("a complete record asks for no archive, nor does one missing only the day the hourly file holds", async () => {
    expect((await run(days("2026-01-01", "2026-10-20"))).archive).toBe(0);
    expect((await run(days("2026-01-01", "2026-10-19"))).archive).toBe(0);
  });
  it("a gap older than the window is reported, never invented", async () => {
    const r = await run(days("2026-01-01", "2026-10-20").filter((d) => !["2026-08-01", "2026-08-02", "2026-08-03", "2026-08-09"].includes(d)));
    expect([r.archive, r.s.gapsBeyondWindow]).toEqual([0, { [ST]: [["2026-08-01", "2026-08-03"], ["2026-08-09", "2026-08-09"]] }]);
    expect(r.daily.map((d) => d[0])).not.toContain("2026-08-02");
  });
  it("a station with no file starts with the archive's month", async () => {
    const r = await run(null);
    expect([r.archive, r.daily[0]![0], r.daily.at(-1)![0]]).toEqual([1, "2026-09-22", "2026-10-21"]);
    expect(r.s.gapsBeyondWindow).toEqual({ [ST]: [["2026-01-01", "2026-09-21"]] });
  });
  it("a run that holds no forecast names no forecast source and draws no change", async () => {
    const { index } = await run(days("2026-01-01", "2026-10-20"));
    const entry = (index.stations as Record<string, object>)[ST]!;
    expect([Object.keys(index).includes("forecastAttribution"), Object.keys(entry).includes("change")]).toEqual([false, false]);
  });
});

describe("the archive of forecast runs", () => {
  it("keeps fourteen months: the month that just fell out is deleted, the ones inside stay", async () => {
    const kept = ["2025-09", "2026-09", "2026-10"].map((m) => `runs/${m}.jsonl`);
    const priv = memStore(new Map([...kept, "runs/2025-08.jsonl"].map((k) => [k, ""] as [string, string])));
    await appendRuns(priv, null, NOW, new Map());
    expect(await Promise.all(["runs/2025-08.jsonl", ...kept].map((k) => priv.get(k)))).toEqual([null, "", "", ""]);
  });
});
