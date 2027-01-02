// T487: the gauge share cards — drawn in the gauge run (never per request), only when what they show can have changed;
// their words are core's; a run that cannot draw, a card that failed and a card the site found missing reach the digest.
import { GAUGE_SHARDS, shardKey, shardKeyOfStation, STATION_ID } from "../../../packages/core/src/gaugeShards";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { PNG } from "pngjs";
import { changeShort, CONDITIONS_WORDS, figure as coreFigure, localStamp, standing, standingLong, type SourceChange } from "../../../packages/core/src/index";
import { bigOf, CARD_COLOURS, CARD_H, CARD_W, CARD_STATE, cardEvents, cardFacts, cardModel, cardSig, drawCard, figure, nameParts, niceTicks, normalRange, rangeOf, runCards, scaleOf, weekRuns,
         type CardBucket, type CardStation } from "../src/gauges/card/card";
import { FACES, FONT_SHA256 } from "../src/gauges/card/glyphs.generated";
import { bandFor, percentileOf } from "../src/gauges/publish";
import * as raster from "../src/gauges/card/raster";
import { Canvas, measure, text, wrap } from "../src/gauges/card/raster";

const HERE = dirname(fileURLToPath(import.meta.url));
const FONTS = join(HERE, "../../../node_modules/@expo-google-fonts");
const meta = JSON.parse(readFileSync(join(HERE, "../../../packages/map/style/style.meta.json"), "utf8"));
const NOW = Date.parse("2026-11-08T12:00:00Z");
const H = 3600_000;
const iso = (t: number) => new Date(t).toISOString();
/** the publisher's change for the fixture: a rise to 1.8x by Tuesday (NOW is Sunday 8 Nov) */
const RISE: SourceChange = { models: ["CLEVER"], lowWater: false, reach: { CLEVER: "2026-11-17" }, dir: "rise", base: 20,
  peak: { day: "2026-11-10", ratio: 1.8, value: 40, back: null }, trough: { day: "2026-11-08", ratio: 1, value: 22, back: null },
  days: [["2026-11-08", 22, 22], ["2026-11-10", 40, 40]] };
const station = (o: Partial<CardStation> = {}): CardStation => ({
  station: "08MH001",
  fetchedAt: iso(NOW - 10 * 60_000),
  now: { discharge: 22.2, level: 1.647, at: iso(NOW - H), percentile: 0.05, parameter: "discharge" },
  recent: Array.from({ length: 60 }, (_, i) => [iso(NOW - (60 - i) * H), 1.6, 20 + i / 30] as [string, number, number]),
  daily: Array.from({ length: 10 }, (_, i) => [new Date(NOW - (10 - i) * 86_400_000).toISOString().slice(0, 10), 1.5, 18 + i] as [string, number, number]),
  forecasts: { CLEVER: { model: "CLEVER", issuedAt: "2026-11-08T02:30:00", series: { at: [iso(NOW), iso(NOW + 48 * H)], mid: [23, 40] } } },
  change: RISE,
  ...o,
});

class Bucket implements CardBucket {
  m = new Map<string, string | Uint8Array>();
  async get(k: string) { const v = this.m.get(k); return v === undefined ? null : { text: async () => String(v) }; }
  async put(k: string, b: string | Uint8Array) { this.m.set(k, b); }
  async delete(k: string | string[]) { for (const x of [k].flat()) this.m.delete(x); }
  async list(o: { prefix: string }) { return { objects: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key })), truncated: false }; }
}
// (T1337) the station files are held in the feed's 16 shards (`<station>.json` keys here are laid into them)
const feedOf = (all: Record<string, unknown>) => {
  const files: Record<string, unknown> = {};
  const shards: Record<string, Record<string, string>> = {};
  for (let n = 0; n < GAUGE_SHARDS; n++) shards[shardKey(n)] = {};
  for (const [k, v] of Object.entries(all)) {
    const st = k.replace(/\.json$/, "");
    if (STATION_ID.test(st)) shards[shardKeyOfStation(st)]![st] = JSON.stringify(v); else files[k] = v;
  }
  for (const [k, v] of Object.entries(shards)) files[k] = v;
  return feedOver(files);
};
const feedOver = (files: Record<string, unknown>) => ({
  get: async (k: string) => (k in files ? JSON.stringify(files[k]) : null),
  put: async () => { throw new Error("the card run never writes the feed"); },
});
const siteList = (stations: { station: string; name: string }[]) => (async (url: string) => {
  if (url !== "https://staging.example/gauge/stations.json") return new Response("no", { status: 404 });
  return new Response(JSON.stringify({ format: "gauge-stations/1", release: "r-1", stations: stations.map((s) => ({ ...s, path: `/gauge/${s.station}/x` })) }));
});

describe("the card's letters and colours are the app's", () => {
  it("the generated faces were drawn from the app's own Archivo TTFs (rerun tools/card_glyphs.py when they change)", () => {
    for (const [rel, sha] of Object.entries(FONT_SHA256)) {
      const ttf = readFileSync(join(FONTS, rel));
      expect(createHash("sha256").update(ttf).digest("hex"), rel).toBe(sha);
    }
    for (const f of Object.values(FACES)) expect(f.adv.length).toBe([...f.chars].length);
  });
  it("the picture's colours are the app's light theme", () => {
    expect(CARD_COLOURS).toEqual(Object.fromEntries(Object.keys(CARD_COLOURS).map((k) => [k, meta.themes.light[k]])));
  });
  it("figures are core's figure; standing words are core's, whole: the app's own line, in days out of 10 (T583, T622)", () => {
    expect(figure).toBe(coreFigure);
    for (const v of [0, 0.123, 4.567, 22.24, 99.95, 100.4, 1060.4, -3.2]) expect(figure(v)).toBe(coreFigure(v));
    const st = cardModel("08MH001", "X", station(), NOW).standing;
    expect(st).toBe(standingLong(0.05, standing(0.05)));
    expect(st).toBe("Far lower than normal · less water than on almost every day on record for this time of year");
    expect(cardModel("08MH001", "X", station({ now: { discharge: 22.2, level: null, at: iso(NOW - H), percentile: 0.2, parameter: "discharge" } }), NOW).standing)
      .toBe(standingLong(0.2, standing(0.2)));
    expect(standingLong(0.2, standing(0.2))).toBe("Lower than normal · less water than on 8 of 10 days at this time of year");
    expect(st).not.toMatch(/percentile/i);
    // G28: no record to rank by is the app's sentence, not a second wording
    expect(cardModel("08MH001", "X", station({ now: { discharge: 22.2, level: null, at: iso(NOW - H), percentile: null, parameter: "discharge" } }), NOW).standing)
      .toBe(standingLong(null));
  });
  it("a reading's time is said the app's way (G24), and a copy past its time is judged by the app's rule (G7)", () => {
    expect(cardModel("08MH001", "X", station(), NOW).at).toBe(localStamp(NOW - H));
    expect(cardModel("08MH001", "X", station(), NOW).at).toBe("2026-11-08 at 04:00 PT");
    // the reading is 5 hours old but our copy was written 10 minutes ago: not stale (the app prints "checked 10 min ago", no warning)
    const old = { discharge: 22.2, level: 1.6, at: iso(NOW - 5 * H), percentile: 0.5, parameter: "discharge" as const };
    expect(cardModel("x", "X", station({ now: old }), NOW).stale).toBe(false);
    // our copy 3 hours old, or no age at all: stale / unknown, both marked
    expect(cardModel("x", "X", station({ fetchedAt: iso(NOW - 3 * H) }), NOW).stale).toBe(true);
    expect(cardModel("x", "X", station({ fetchedAt: null }), NOW).stale).toBe(true);
  });
  it("a long name wraps to two lines and is cut with an ellipsis, each within the width", () => {
    const l = wrap("title", "Nowhere Creek near Somewhere With A Very Very Long Name And A Very Long Name That Never Ends At All", 1072, 2);
    expect(l.length).toBe(2);
    expect(l[1]!.endsWith("…")).toBe(true);
    for (const x of l) expect(measure("title", x)).toBeLessThanOrEqual(1072);
  });
});

describe("what a card shows (cardModel)", () => {
  it("a fresh reading with a current forecast", () => {
    const m = cardModel("08MH001", "Chilliwack River at Vedder Crossing", station(), NOW);
    expect([m.value, m.stale, m.forecast?.model, m.forecastOld]).toEqual(["22.2 m³/s", false, "CLEVER", null]);
    expect(m.week.length).toBeGreaterThan(60);
    expect(m.week.every(([t]) => t >= NOW - 7 * 86_400_000 && t <= NOW)).toBe(true);
  });
  it("a stale copy is marked stale; a level gauge reads in metres with no flow forecast", () => {
    expect(cardModel("x", "X", station({ fetchedAt: iso(NOW - 5 * H) }), NOW).stale).toBe(true);
    const lv = cardModel("x", "X", station({ now: { discharge: null, level: 1.647, at: iso(NOW - H), percentile: 0.5, parameter: "level" } }), NOW);
    expect([lv.value, lv.forecast]).toEqual(["1.65 m", null]);
    // (T830) a level to two decimals on the public card too ("1.00 m", never "1 m")
    const one = cardModel("x", "X", station({ now: { discharge: null, level: 0.998, at: iso(NOW - H), percentile: 0.5, parameter: "level" } }), NOW);
    expect(one.value).toBe("1.00 m");
  });
  it("a run past its working-day line is said, not drawn; no file at all is no reading", () => {
    const old = cardModel("x", "X", station({ forecasts: { CLEVER: { issuedAt: "2026-11-02T10:00:00", series: { at: [iso(NOW)], mid: [3] } } } }), NOW);
    expect([old.forecast, old.forecastOld?.model]).toEqual([null, "CLEVER"]);
    const none = cardModel("x", "X", null, NOW);
    expect([none.value, none.stale, none.week]).toEqual([null, true, []]);
  });
  // (T1039, owner 2026-11-23) the page's runs are the ones the app offers (core `runOffered`): old ones too, whole
  const D = 86_400_000;
  const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => new Date(NOW + (from + i) * D).toISOString().slice(0, 10));
  /** a weekly ELF run issued four days before NOW (past its working-day line), 30 days ahead, flow and level */
  const ELF = { model: "ELF", issuedAt: "2026-11-04T11:22:00", horizonDays: 30,
                series: { at: days(-20, 50), mid: Array.from({ length: 50 }, (_, i) => 30 + i), level_mid: Array.from({ length: 50 }, (_, i) => 1 + i / 100) } };
  it("a weekly ELF run inside the app's window stays in the facts, whole; the picture says nothing of it, as the page does", () => {
    const m = cardModel("x", "X", station({ forecasts: { ELF }, change: null }), NOW);
    expect(m.forecasts.map((r) => [r.model, r.horizonDays])).toEqual([["ELF", 30]]);
    const pts = m.forecasts[0]!.points;
    expect(pts[pts.length - 1]![0]).toBe(Date.parse(`${days(29, 1)[0]}T12:00:00-08:00`));      // 29 days ahead: no 10-day cut
    expect(pts.every(([t]) => t >= m.week[m.week.length - 1]![0])).toBe(true);                  // from the last measured point on
    expect(m.forecasts[0]!.dueBy).toBeLessThan(NOW);                                              // the page says it is "likely out of date"
    expect([m.forecast, m.forecastOld]).toEqual([null, null]);
    expect((cardFacts(m, new Date(NOW)).forecasts as { model: string }[]).map((r) => r.model)).toEqual(["ELF"]);
  });
  it("every model the app offers, in the station's order; the picture keeps its first current flow run, cut at 10 days", () => {
    const CLEVER = { model: "CLEVER", issuedAt: "2026-11-08T02:30:00", series: { at: [iso(NOW), iso(NOW + 5 * D), iso(NOW + 12 * D)], mid: [23, 30, 40] } };
    const m = cardModel("x", "X", station({ forecasts: { ELF, CLEVER } }), NOW);
    expect(m.forecasts.map((r) => r.model)).toEqual(["CLEVER", "ELF"]);
    expect(m.forecasts[0]!.points.map((p) => p[1])).toEqual([23, 30, 40]);
    expect(m.forecasts[0]!.horizonDays).toBe(12);                                                  // no horizon in the file: the days to its last point
    expect(m.forecast?.model).toBe("CLEVER");
    expect(m.forecast?.points.map((p) => p[1])).toEqual([23, 30]);
  });
  it("a level card offers the runs with a level series (ELF), never a flow-only one (CLEVER) — the app's rule", () => {
    const lv = cardModel("x", "X", station({ now: { discharge: null, level: 1.6, at: iso(NOW - H), percentile: 0.5, parameter: "level" },
                                             forecasts: { ELF, CLEVER: station().forecasts!.CLEVER! } }), NOW);
    expect(lv.forecasts.map((r) => r.model)).toEqual(["ELF"]);
    expect(lv.forecasts[0]!.points[0]![1]).toBeLessThan(2);                                        // metres, from level_mid
    expect(lv.forecast).toBeNull();                                                                // the picture draws flow runs only
  });
  it("a model the station file names outside CLEVER / COFFEE / ELF is offered too, after them", () => {
    const NEW = { ...ELF, model: "NEWMODEL", issuedAt: "2026-11-08T02:30:00" };
    expect(cardModel("x", "X", station({ forecasts: { NEWMODEL: NEW, ELF }, change: null }), NOW).forecasts.map((r) => r.model)).toEqual(["ELF", "NEWMODEL"]);
  });
  it("the facts file carries every word and the instants the page judges staleness by", () => {
    const f = cardFacts(cardModel("08MH001", "N", station(), NOW), new Date(NOW));
    expect(f).toMatchObject({ format: "gauge-card/1", value: "22.2 m³/s", staleAfterMs: 2 * H, at: new Date(NOW - H).toISOString(),
      atText: localStamp(NOW - H), fetchedAt: new Date(NOW - 10 * 60_000).toISOString(), runOld: CONDITIONS_WORDS.runOld, change: changeShort(RISE, "2026-11-08") });
    expect(f).not.toHaveProperty("outlook");
    expect((f.forecast as { dueBy: number }).dueBy).toBeGreaterThan(NOW);
  });
});

// T511: the forecast in words, and the normal range behind the chart
const DAYMS = 86_400_000;
/** a climatology envelope that is the same on every pentad: p10..p90 = 10, 20, 30, 40, 50 (x scale) */
const flat = (scale = 1): Record<string, number[]> => Object.fromEntries(Array.from({ length: 73 }, (_, i) => [String(i), [10, 20, 30, 40, 50].map((v) => v * scale)]));
const rising = (day: number, ...mid: number[]): [number, number][] => mid.map((v, i) => [NOW + (day + i) * DAYMS, v]);

describe("the forecast in words: core's, from the publisher's change (T622 G9)", () => {
  it("the card says what core's changeShort says of the station's change, so the app and the card agree on steady / rise / fall", () => {
    const m = cardModel("08MH001", "X", station(), NOW);
    expect(m.change).toBe("rises to 1.8× (Tue)");
    expect(m.change).toBe(changeShort(RISE, "2026-11-08"));
    const steady = { ...RISE, dir: "steady" as const, peak: { ...RISE.peak, ratio: 1.1 } };
    expect(cardModel("08MH001", "X", station({ change: steady }), NOW).change).toBe("little change");
    const fall = { ...RISE, dir: "fall" as const, trough: { day: "2026-11-11", ratio: 0.6, value: 13, back: null } };
    expect(cardModel("08MH001", "X", station({ change: fall }), NOW).change).toBe("falls to 0.6× (Wed)");
  });
  it("(T2118) where the app is not sure of the forecast, or ELF alone gives a rise, the picture is not sure either", () => {
    const said = (extra: object) => cardModel("08MH001", "X", station({ change: { ...RISE, ...extra } }), NOW).change;
    const fall = { dir: "fall" as const, trough: { day: "2026-11-11", ratio: 0.6, value: 13, back: null } };
    expect([said({ far: true }), said({ apart: true }), said({ lowWater: true }), said({ ...fall, lowWater: true })]).toEqual(["not sure", "not sure", "not sure", "falls to 0.6× (Wed)"]);
  });
  it("a +15 % forecast is the app's 'little change', not the card's own 'rising' (the finding's case)", () => {
    // the publisher says steady for a ratio inside core's STEADY_RATIO (1.25); the card repeats it
    expect(cardModel("x", "X", station({ change: { ...RISE, dir: "steady", peak: { ...RISE.peak, ratio: 1.15 } } }), NOW).change).toBe("little change");
  });
  it("no change published, a level gauge, no run, or a run past its line: nothing is claimed", () => {
    expect(cardModel("x", "X", station({ change: null }), NOW).change).toBeNull();
    expect(cardModel("x", "X", station({ forecasts: null }), NOW).change).toBeNull();
    expect(cardModel("x", "X", station({ now: { discharge: null, level: 1.6, at: iso(NOW - H), percentile: 0.5, parameter: "level" } }), NOW).change).toBeNull();
    expect(cardModel("x", "X", station({ forecasts: { CLEVER: { issuedAt: "2026-11-02T10:00:00", series: { at: [iso(NOW)], mid: [3] } } } }), NOW).change).toBeNull();
  });
  it("it never says open or closed (T487)", () => {
    for (const c of [RISE, { ...RISE, dir: "steady" as const }, { ...RISE, dir: "fall" as const }]) expect(changeShort(c, "2026-11-08")).not.toMatch(/open|clos/i);
  });
});

describe("the normal range behind the chart (climatology)", () => {
  it("is the climatology's own bands, interpolated by core's bandFor — the very bands that word the standing", () => {
    const env = { 0: [5, 10, 15, 20, 25], 1: [6, 12, 18, 24, 30] } as unknown as Record<string, number[]>;
    const full = { ...flat(), ...env };
    const n = normalRange(full, NOW - 7 * DAYMS, NOW + 3 * DAYMS)!;
    expect(n.length).toBe(11);
    for (const [t, p10, p25, p50, p75, p90] of n) expect([p10, p25, p50, p75, p90]).toEqual(bandFor(full, t));
    // the reading is ranked on the same band, so the median is where the standing reads 0.5
    expect(percentileOf(n[7]![3], bandFor(full, n[7]![0]))).toBeCloseTo(0.5);
  });
  it("cardModel carries it over the chart's window (7 days back to the forecast's end); none for a gauge with no envelope", () => {
    const m = cardModel("08MH001", "X", station(), NOW, { discharge: flat(), level: flat(0.1) });
    expect(m.normal![0]![0]).toBe(NOW - 7 * DAYMS);
    expect(m.normal![m.normal!.length - 1]![0]).toBe(m.forecast!.points[m.forecast!.points.length - 1]![0]);
    expect(m.normal![3]!.slice(1)).toEqual([10, 20, 30, 40, 50]);
    expect(cardModel("x", "X", station(), NOW, null).normal).toBeNull();
    expect(cardModel("x", "X", station(), NOW, {}).normal).toBeNull();
    expect(cardModel("x", "X", station(), NOW).normal).toBeNull();
    // a level gauge reads the level envelope
    const lv = cardModel("x", "X", station({ now: { discharge: null, level: 1.647, at: iso(NOW - H), percentile: 0.5, parameter: "level" } }), NOW, { discharge: flat(), level: flat(0.1) });
    expect(lv.normal![0]!.slice(1)).toEqual([1, 2, 3, 4, 5]);
  });
  it("a card with the band is drawn, and differs from the same card without it", async () => {
    const withBand = await drawCard(cardModel("08MH001", "X", station(), NOW, { discharge: flat(1.5) }));
    const without = await drawCard(cardModel("08MH001", "X", station(), NOW));
    expect(Buffer.from(withBand.png).equals(Buffer.from(without.png))).toBe(false);
    expect(PNG.sync.read(Buffer.from(withBand.png)).width).toBe(1200);
  });
  it("niceTicks: two or three round figures, never more", () => {
    expect(niceTicks(0, 100, 3)).toEqual([0, 50, 100].slice(0, 3));
    expect(niceTicks(11, 96, 3).length).toBeGreaterThanOrEqual(2);
    for (const [lo, hi] of [[0.2, 2.6], [14, 52], [0.01, 0.07], [300, 1900]] as const) {
      const t = niceTicks(lo, hi, 3);
      expect(t.length).toBeGreaterThanOrEqual(2);
      expect(t.length).toBeLessThanOrEqual(3);
      for (const v of t) expect([v >= lo, v <= hi]).toEqual([true, true]);
    }
  });
});

describe("drawCard", () => {
  it("a 1200 x 630 indexed PNG that decodes, in milliseconds, small", async () => {
    const t0 = performance.now();
    const c = await drawCard(cardModel("08MH001", "Chilliwack River at Vedder Crossing", station(), NOW));
    const ms = performance.now() - t0;
    const img = PNG.sync.read(Buffer.from(c.png));
    expect([img.width, img.height, CARD_W, CARD_H]).toEqual([1200, 630, 1200, 630]);
    expect(c.png.length).toBeLessThan(60_000);
    expect(c.missing).toEqual([]);
    expect(ms).toBeLessThan(500);
    expect([...img.data.subarray(0, 3)]).toEqual([255, 255, 255]);
  });
  it("(T2003) hours that nobody measured are left empty, and every reading stays: one alone between two holes is a dot", async () => {
    // hourly readings; none for 33 hours but one, 15 hours into them
    const all = Array.from({ length: 60 }, (_, i) => [iso(NOW - (60 - i) * H), 1.6, 20 + i / 30] as [string, number, number]);
    const recent = all.filter((_, i) => i < 10 || i === 25 || i >= 43);
    const m = cardModel("08MH001", "Chilliwack River", station({ recent, daily: [], forecasts: {}, change: undefined }), NOW);
    expect(weekRuns(m).map((r) => [r[0], r.length])).toEqual([[0, 10], [10, 1], [11, 17]]);
    // where the line is, looked for in the picture: a column is empty in a hole, and has ink at each reading
    const { png } = await drawCard(m), picture = PNG.sync.read(Buffer.from(png));
    const xs = Array.from({ length: 1146 - 184 }, (_, k) => 184 + k).filter((x) => Array.from({ length: 340 }, (_, k) => 165 + k).some((y) => picture.data[(y * CARD_W + x) * 4] === 0x15));
    const pieces = xs.filter((x, i) => i === 0 || x - xs[i - 1]! > 3).length;
    expect(pieces).toBe(3);
  });

  // MUTATION: the scale written by `figure` -> "0.003 0.004 0.004"; `d` never raised -> "0 0 0"
  it("(T2051) each line of the scale has its own number, and they are short", () => {
    const said = ([[0.003, 0.004], [2.001, 2.009], [0.6, 0.61], [0.0005, 0.0006], [1.5, 2.5], [12_000, 25_000], [0.000004, 0.000008]] as const).map(([a, b]) => scaleOf(a, b, 3).map(([, w]) => w).join(" "));
    expect(said).toEqual(["0.003 0.0035 0.004", "2.0025 2.005 2.0075", "0.6 0.605 0.61", "0.0005 0.0006", "1.5 2 2.5", "15000 20000 25000", "0.000005 0.0000075"]);
  });
  // MUTATION: the old metre each way for a flow -> "-0.5 0 0.5"; the floor at 0 taken away -> a line below 0
  it("(T2080) a flow's scale never goes below 0 and stays close to a flow that did not change", () => {
    const said = (vals: number[], p: "discharge" | "level") => scaleOf(...rangeOf(vals, p), 3).map(([, w]) => w).join(" ");
    expect([[0, 0], [0.02, 0.02], [0.5, 0.5], [500, 500], [0, 0.002, 0.03]].map((v) => said(v, "discharge")))
      .toEqual(["0 0.05 0.1", "0.018 0.02 0.022", "0.45 0.5 0.55", "450 500 550", "0 0.02"]);
    expect(rangeOf([0, 0], "discharge")[0]).toBe(0);
    // a level may stand below its own zero, and so may the flow of a river that the tide turns
    expect([said([0.2, 0.2], "level"), said([-3, 4], "discharge")]).toEqual(["0 1", "-2.5 0 2.5"]);
  });
  const ROW = { percentile: 0.3, ahead: { 1: { discharge: 0.32, move: 1.05 }, 2: { discharge: 0.97, move: 2.4 } }, change: { ratio: 2.5, day: "2026-11-10", percentile: 0.97 } };
  const BANDS = { discharge: Object.fromEntries(Array.from({ length: 73 }, (_, k) => [String(k), [10, 18, 24, 30, 36]])) };
  /** every line of words on the picture, in the order drawn */
  const words = async (m: ReturnType<typeof cardModel>) => {
    const drawn: { face: string; s: string; x: number; y: number }[] = [];
    const spy = vi.spyOn(raster, "text").mockImplementation(async (_cv, face, s, x, y) => { drawn.push({ face, s, x, y }); return measure(face, s); });
    await drawCard(m);
    spy.mockRestore();
    return drawn;
  };
  it("(T2196) says the river, the word and the number now, what is coming, the five ranges, the peak and the days", async () => {
    const d = await words(cardModel("08MH001", "Chilliwack River at Vedder Crossing", station({ now: { ...station().now!, percentile: 0.3 } }), NOW, BANDS, ROW));
    expect(d.map((x) => x.s)).toEqual(["Normal, 22.2 m³/s", "Rising fast: very high Tue", "Chilliwack River", "Gauge at Vedder Crossing", "canifishthis.ca", "Measured Nov 8, 2026, 4:00 a.m. PT. Dashed line: forecast.", "Very high", "High", "Normal", "Low", "Very low", "40 m³/s",
      "Measured", "Forecast", "Now", "Mon"]);
  });
  // MUTATION PIN (T2213): no forecast and no warning on the picture of a gauge below a dam, whose page says "Rising fast: very high Tue"
  it("below a dam: what its page says. The forecast and its rise, or our own warning, and that flow can jump; nothing ahead where a dam can't be told", async () => {
    const dam = async (o: object) => (await words(cardModel("08GA031", "Capilano River at Canyon", station(), NOW, BANDS, { ...ROW, ...o }))).map((x) => x.s).filter((s) => /rise|Rising|Forecast|dam|weir|Dashed|warning|control/.test(s)).join(" ");
    const at = "Measured Nov 8, 2026, 4:00 a.m. PT.";
    expect(await dam({ dam: { kind: "dam", warns: "well" }, warning: { by: "2026-11-10" } })).toBe(`Big rise likely by Tue ${at} Below a dam. Flow can jump without warning. Forecast`);
    expect(await dam({ dam: { kind: "weir", warns: "roughly" } })).toBe(`Rising fast: very high Tue ${at} Below a lake weir. Flow is partly controlled. Forecast`);
    expect(await dam({ dam: { kind: "dam", warns: "no" } })).toBe(`${at} Below a dam. Flow can jump without warning.`);
  });
  // MUTATION PIN (T2213, audit): Capilano's picture drew the low-water forecast to 41.6 m³/s where its page says "No forecast for this gauge"
  it("never draws a forecast that a reader has to ask for: the low-water one, or our own", () => {
    const run = { issuedAt: "2026-11-08T02:30:00", series: { at: [iso(NOW), iso(NOW + DAYMS)], mid: [23, 30] } }, drawn = (forecasts: object) => cardModel("x", "X", station({ forecasts: forecasts as never }), NOW).forecast?.model ?? null;
    expect([drawn({ ELF: run }), drawn({ RIFFLE: run }), drawn({ ELF: run, RIFFLE: run }), drawn({ ELF: run, CLEVER: run })]).toEqual([null, null, null, "CLEVER"]);
  });
  // MUTATION PIN (T2213, audit): Mission said "Normal, 1.48 m" with its dot in "High", and Deadman's line lay in "Very high"
  it("a level the tide moves, or one that can't be told high or low, has no five steps; the tide's average stands by the word", async () => {
    const level = { discharge: null, level: 1.6, at: iso(NOW), percentile: 0.5, parameter: "level" as const }, bands = { level: Object.fromEntries(Array.from({ length: 73 }, (_, k) => [String(k), [1, 1.2, 1.4, 1.6, 1.8]])) };
    const recent = Array.from({ length: 31 }, (_, k) => [iso(NOW - (30 - k) * H), k % 2 ? 1 : 1.4, null] as [string, number, null]);
    const said = async (now: object, row: object, model = cardModel("08MH024", "Fraser River at Mission", station({ now: { ...level, ...now }, recent, daily: [], forecasts: null, change: null }), NOW, bands, { percentile: 0.5, ...row })) => (await words(model)).map((x) => x.s);
    const tide = await said({}, { tidal: true });
    expect(tide[0]).toBe("Normal, 1.21 m");
    expect(tide.join(" ")).toContain("The average of the last 25 hours, high and low tides together, is 1.21 m.");
    const unsure = await said({ percentile: null }, { percentile: null });
    expect(unsure[0]).toBe("1.60 m");
    for (const w of [tide, unsure]) expect(w).not.toContain("Very high");
    expect(await said({}, {})).toContain("Very high");
    // no whole day of readings: no rank, no average
    expect(cardModel("x", "X", station({ now: { ...level, percentile: null }, recent, daily: [] }), NOW, bands, { tidal: true }).average).toBeNull();
    // the same gauge by its flow keeps its steps
    expect(cardModel("x", "X", station(), NOW, BANDS, { ...ROW, tidal: true })).toMatchObject({ average: null, normal: expect.any(Array) });
  });
  it("(T2196) a big change is the app's own: its day within the week, or none", () => {
    expect(bigOf(ROW, NOW)).toEqual({ up: true, to: "much-above", day: "2026-11-10" });
    expect([bigOf({ ...ROW, change: null }, NOW), bigOf({ ...ROW, change: { ratio: 1.1, day: "2026-11-10", percentile: 0.35 }, ahead: {} }, NOW), bigOf(null, NOW), bigOf({ ...ROW, change: { ...ROW.change, lowWater: true } }, NOW)]).toEqual([null, null, null, null]);
  });
  it("(T2196) the river's name and the gauge's place on it; a name without one stays whole", () => {
    expect(["Cheakamus River Near Brackendale", "Similkameen River Above Goodfellow Creek", "Nicola Lake"].map(nameParts)).toEqual([
      { river: "Cheakamus River", where: "Gauge near Brackendale" }, { river: "Similkameen River", where: "Gauge above Goodfellow Creek" }, { river: "Nicola Lake", where: null }]);
  });
  // MUTATION: the number cut to its room -> "0.0006…"; `fit` for the foot -> "The live feed has no reading…"
  it("(T2028, T2080) a long number and a gauge with no reading are said whole, and every line stays on the picture", async () => {
    const long = "Similkameen River Above Goodfellow Creek Near Princeton Bridge";
    for (const v of [0.0006, 12345, 0.000004]) {
      const d = await words(cardModel("08MH001", long, station({ now: { ...station().now!, discharge: v } }), NOW, BANDS, ROW));
      expect(d[0]!.s).toBe(`Very low, ${figure(v)} m³/s`);
      expect(d.filter((x) => x.x < 54 || x.x + measure(x.face as "small", x.s) > 1146.5 || x.y > 630).map((x) => x.s)).toEqual([]);
    }
    expect((await words(cardModel("08XX001", "No Feed Creek", null, NOW))).map((x) => x.s)).toEqual(["No current reading", "No Feed Creek", "canifishthis.ca",
      "The live feed has no reading for this gauge.", "No readings in the last 7 days"]);
  });

  it("a letter no face holds is drawn as ? and reported", async () => {
    expect((await drawCard(cardModel("x", "Rivière Ŝtrange", null, NOW))).missing).toEqual(["Ŝ"]);
  });
});

describe("runCards", () => {
  const files = { "index.json": { forecastIssuedAt: "2026-11-08T02:30:00", stations: { "08MH001": { observedAt: iso(NOW - H), percentile: 0.05, parameter: "discharge" } } },
                  "08MH001.json": station() };
  const list = [{ station: "08MH001", name: "Chilliwack River at Vedder Crossing" }, { station: "08XX001", name: "No Feed Creek" }];

  it("draws a card (PNG + facts) for every station on the site's list; a second run draws none; a new reading redraws one", async () => {
    const b = new Bucket();
    const run = (f = files, now = NOW) => runCards({ fetch: siteList(list) as never, feed: feedOf(f), bucket: b, siteOrigin: "https://staging.example", now: new Date(now) });
    const r1 = await run();
    expect([r1.ok, r1.listed, r1.drawn, r1.unchanged, r1.failed]).toEqual([true, 2, 2, 0, []]);
    expect(b.m.get("feeds/cards/08MH001.png")).toBeInstanceOf(Uint8Array);
    expect(JSON.parse(String(b.m.get("feeds/cards/08XX001.json")))).toMatchObject({ value: null, station: "08XX001" });
    const r2 = await run();
    expect([r2.drawn, r2.unchanged]).toEqual([0, 2]);
    const moved = { ...files, "index.json": { ...files["index.json"], stations: { "08MH001": { observedAt: iso(NOW), percentile: 0.06, parameter: "discharge" } } } };
    expect((await run(moved)).drawn).toBe(1);
    expect(JSON.parse(String(b.m.get(CARD_STATE)))["08MH001"].s).toBe(cardSig("Chilliwack River at Vedder Crossing", moved["index.json"].stations["08MH001"], "2026-11-08T02:30:00", NOW));
  });

  it("reads clim.json once per run for the listed stations, draws the band; without it the cards still draw and the digest says so", async () => {
    const withClim = { ...files, "clim.json": { release: "r", stations: { "08MH001": { discharge: flat() }, "07ZZZ99": { discharge: flat() } } } };
    const b = new Bucket();
    let reads = 0;
    const inner = feedOf(withClim);
    const feed = { get: async (k: string) => { if (k === "clim.json") reads++; return inner.get(k); }, put: inner.put };
    const r = await runCards({ fetch: siteList(list) as never, feed, bucket: b, siteOrigin: "https://staging.example", now: new Date(NOW) });
    expect([r.drawn, reads, r.climate]).toEqual([2, 1, undefined]);
    expect(JSON.parse(String(b.m.get("feeds/cards/08MH001.json"))).normal.length).toBeGreaterThan(8);
    expect(JSON.parse(String(b.m.get("feeds/cards/08XX001.json"))).normal).toBeNull();
    expect((await runCards({ fetch: siteList(list) as never, feed, bucket: b, siteOrigin: "https://staging.example", now: new Date(NOW) })).drawn).toBe(0);
    expect(reads).toBe(1);   // nothing to draw: clim.json is not even read
    const b2 = new Bucket();
    const r2 = await runCards({ fetch: siteList(list) as never, feed: feedOf(files), bucket: b2, siteOrigin: "https://staging.example", now: new Date(NOW) });
    expect([r2.ok, r2.drawn, r2.climate]).toEqual([true, 2, { error: "feeds/live/clim.json is missing" }]);
    expect(JSON.parse(String(b2.m.get("feeds/cards/08MH001.json"))).normal).toBeNull();
    const ev = await cardEvents(b2, r2, () => false, new Date(NOW).toISOString());
    expect(ev.map((e) => e.title)).toEqual(["Gauge share cards drawn without the normal range: feeds/live/clim.json is missing"]);
  });

  it("the site's list unreachable, or no SITE_ORIGIN: nothing drawn, the run says why (and the digest tells it)", async () => {
    const b = new Bucket();
    const r = await runCards({ fetch: siteList(list) as never, feed: feedOf(files), bucket: b, siteOrigin: "https://elsewhere.example", now: new Date(NOW) });
    expect([r.ok, r.drawn, r.error]).toEqual([false, 0, "https://elsewhere.example/gauge/stations.json: HTTP 404"]);
    expect((await runCards({ fetch: siteList(list) as never, feed: feedOf(files), bucket: b, siteOrigin: undefined, now: new Date(NOW) })).error).toMatch(/SITE_ORIGIN/);
    const ev = await cardEvents(b, r, () => false, new Date(NOW).toISOString());
    expect(ev.map((e) => [e.kind, e.title])).toEqual([["card", "Gauge share cards not drawn: https://elsewhere.example/gauge/stations.json: HTTP 404"]]);
  });

  it("a card the site found missing is told once per first-seen; drawn since, its marker is cleared", async () => {
    const b = new Bucket();
    const at = new Date(NOW).toISOString();
    b.m.set("private/cards-missing/08MH001.json", JSON.stringify({ station: "08MH001", first: "2026-11-08T10:00:00Z", last: "2026-11-08T10:30:00Z", count: 3 }));
    const ev = await cardEvents(b, null, () => false, at);
    expect(ev.map((e) => e.key)).toEqual(["card-missing:08MH001:2026-11-08T10:00:00Z"]);
    expect(await cardEvents(b, null, (k) => k === ev[0]!.key, at)).toEqual([]);
    await runCards({ fetch: siteList(list) as never, feed: feedOf(files), bucket: b, siteOrigin: "https://staging.example", now: new Date(NOW) });
    expect(await cardEvents(b, null, () => false, at)).toEqual([]);
    expect(b.m.has("private/cards-missing/08MH001.json")).toBe(false);
  });
});
