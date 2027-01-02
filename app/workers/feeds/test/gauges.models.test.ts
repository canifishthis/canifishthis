// T2175: each forecast by itself (`models.json`), our own (RIFFLE) beside the Centre's, in the gauge run. Switched off nothing of it is written (the saved run,
// gauges.golden.test.ts, holds the rest); switched on the joined forecast stays as it was to the letter, and a broken, late or iced forecast of ours is not offered (but one that knows of the ice, T2195).
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { gaugeFeedContract } from "../../../tools/gauge-feed-contract";
import { FORECAST_DAYS } from "../../../packages/core/src/gauge-policy.generated";
import { FEED_FORMATS } from "../../../packages/core/src/feedFormats.generated";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";
import { contentHash, type Fetch } from "../src/io";
import { alone, aloneInIce, aloneLevel, MODELS_FILE, offer, readRiffle, RIFFLE_LATEST, riffleCurrent, riffleOf, riffleRun, rowsNow, shownRow, withOwnRuns } from "../src/gauges/models";
import { runGauges } from "../src/gauges/publish";
import { addDays, centreWall, dayOf } from "../src/gauges/time";

const FIX = join(__dirname, "fixtures/gauges"), HOUR = 3_600_000;
const rec = loadRecording(FIX), NOW = new Date(rec.now), TODAY = dayOf(centreWall(NOW.getTime()));
const ROSTER = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8"));
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const result = (flows: Record<string, number[]>, over: Record<string, unknown> = {}, day = addDays(TODAY, -1)) => ({
  format: FEED_FORMATS.riffleRun, madeAt: new Date(NOW.getTime() - 2 * HOUR).toISOString(), model: "RIFFLE", version: "v", weather: `${TODAY}T06Z`, day,
  days: Array.from({ length: 9 }, (_, i) => addDays(day, i + 1)), rain: "24f", without: [],
  stations: Object.fromEntries(Object.entries(flows).map(([st, flow]) => [st, { flow, high: null }])), ...over,
});
const nine = (v: number, step = 1) => Array.from({ length: 9 }, (_, i) => v * step ** i);

async function place() {
  const dir = mkdtempSync(join(tmpdir(), "gauges-models-"));
  dirs.push(dir);
  cpSync(join(FIX, "seed"), dir, { recursive: true });
  return { feed: dirStore(join(dir, "feed")), priv: dirStore(join(dir, "priv")) };
}
async function run(at: Awaited<ReturnType<typeof place>>, own?: { doc: unknown; show?: boolean }, now = NOW, fetch = fixtureFetch(rec).fetch) {
  const summary = await runGauges({ fetch, ...at, now, sleep: async () => {}, roster: ROSTER,
    ...(own ? { riffle: { show: own.show ?? true, store: { get: async (k: string) => (k === RIFFLE_LATEST && own.doc !== null ? (typeof own.doc === "string" ? own.doc : JSON.stringify(own.doc)) : null) } } } : {}) });
  const get = async (n: string) => JSON.parse((await at.feed.get(n)) ?? "null");
  const index = await get("index.json"), models = index.models ? await get(MODELS_FILE) : null;   // a file that no index names is not read
  const files: Record<string, any> = {};
  for (const st of Object.keys(index.stations)) files[st] = JSON.parse((await readStation(at.feed, st))!);
  return { summary, index, models, files, obs: await get("obs.json") };
}
/** the recording as the sources answer a worker that remembers: the forecast layers' edit dates, a CSV nobody wrote into 304, and gauges in `silent` not at all */
function remembering(silent = new Set<string>()): Fetch {
  const base = fixtureFetch(rec).fetch, asked = new Map<string, string>();
  return async (url, init) => {
    if (/FeatureServer\/0\?f=json$/.test(url)) return new Response(JSON.stringify({ editingInfo: { dataLastEditDate: 1 } }));
    // the recording holds one answer of the temperature service, under the address of its own hour
    const key = url.replace(/(start|end)_date=[^&]*/g, "");
    if (!asked.has(key)) asked.set(key, url);
    const r = await base(url.includes("wateroffice") ? asked.get(key)! : url, init);
    if (!url.includes("_hourly_hydrometric.csv") || !r.ok) return r;
    if ([...silent].some((st) => url.includes(st))) return new Response("", { status: 500 });
    const body = await r.text(), etag = `"${contentHash(body)}"`;
    return new Headers(init?.headers).get("If-None-Match") === etag ? new Response(null, { status: 304, headers: { ETag: etag } }) : new Response(body, { headers: { ETag: etag } });
  };
}
/** ranks to two decimals and no ratio: both move with the hour, in the joined forecast as here */
const shape = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => (k === "ratio" ? undefined : typeof x === "number" ? Number(x.toFixed(2)) : x)));
const without = (o: Record<string, any>, ...keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

const clim = JSON.parse(readFileSync(join(FIX, "seed/feed/clim.json"), "utf-8")).stations;
const plain = await run(await place());
/** gauges with a flow now, a record and a flow forecast of the Centre's */
const RANKED = Object.keys(plain.index.stations).filter((st) => plain.index.stations[st].discharge !== null && plain.files[st].now.discharge > 0 && plain.index.stations[st].ahead);
const A = RANKED[0]!;
const flows = Object.fromEntries(RANKED.map((st) => [st, nine(plain.files[st].now.discharge, 1.2)]));
const shown = await run(await place(), { doc: result(flows) });

describe("the gauge run with each forecast offered", () => {
  it("leaves the joined forecast, every gauge's file and the readings exactly as they are without it", () => {
    expect(RANKED.length).toBeGreaterThan(3);
    expect(without(shown.index, "models")).toEqual(plain.index);
    expect(plain.index.models).toBeUndefined();
    expect(plain.models).toBeNull();
    for (const st of Object.keys(plain.files)) expect(without(shown.files[st], "changeBy", "ownForecasts"), st).toEqual(plain.files[st]);
  });

  it("names ours first, then the Centre's, in a file that keeps the app's contract", () => {
    expect(shown.index.models).toEqual(["RIFFLE", "CLEVER", "COFFEE", "ELF"]);
    expect(shown.summary.models).toEqual({ names: shown.index.models });
    expect(shown.models.models.RIFFLE.near).toEqual({ days: 3, plusMinus: [12.3, 12.6, 13.1] });
    expect(shown.models.models.CLEVER.near).toBeUndefined();
    const files = { "index.json": shown.index, "obs.json": shown.obs, [MODELS_FILE]: shown.models, ...Object.fromEntries(Object.entries(shown.files).map(([st, f]) => [`${st}.json`, f])) };
    expect(gaugeFeedContract(files)).toEqual([]);
    // the check bites
    expect(gaugeFeedContract({ ...files, "index.json": { ...shown.index, models: ["CLEVER"] } })).toHaveLength(1);
  });

  it("works RIFFLE's row out of its own days alone: a flow up by a fifth a day", () => {
    const row = shown.models.models.RIFFLE.stations[A];
    // ranks of its record, from tomorrow on, never falling for a flow that only rises; its nine days end before the ten that a row has room for
    const told = row.aheadDays.discharge.filter((v: number | null) => v !== null);
    expect(row.aheadDays.from).toBe(addDays(TODAY, 1));
    expect(told).toHaveLength(8);
    expect(told).toEqual([...told].sort((x, y) => x - y));
    expect(row.aheadDays.model.filter(Boolean)).toEqual(told.map(() => "RIFFLE"));
    expect(row.ahead["1"].discharge).toBeCloseTo(told[0], 3);
    expect(Object.keys(row.ahead)).toEqual(FORECAST_DAYS.filter((n) => n <= 8).map(String));
    for (const d of Object.values(row.ahead) as any[]) { expect(d.model).toBe("RIFFLE"); expect(d.level).toBeUndefined(); expect(d.move).toBeGreaterThan(1.1); }
    expect(shown.files[A].changeBy.RIFFLE).toMatchObject({ models: ["RIFFLE"], reach: { RIFFLE: expect.any(String) } });   // the app's Change words read both
    expect(shown.files[A].ownForecasts.RIFFLE.series.mid).toEqual(flows[A]);
    expect(shown.files[A].ownForecasts.RIFFLE.change).toMatchObject({ dir: "rise" });
    // never where the app of today draws it under the Province's credit
    expect(Object.values(shown.files).some((f: any) => "RIFFLE" in f.forecasts)).toBe(false);
  });

  it("gives a forecast that the joined one is made of alone the same row", () => {
    // day by day: where the joined forecast names one model, that model's own row says the same rank
    let same = 0;
    for (const [st, e] of Object.entries<any>(shown.index.stations)) (e.aheadDays?.model ?? []).forEach((m: string | null, i: number) => {
      if (!m || m.includes("+")) return;
      same++;
      expect(shown.models.models[m].stations[st].aheadDays.discharge[i], `${st} ${i}`).toBe(e.aheadDays.discharge[i]);
    });
    expect(same).toBeGreaterThan(5);
  });

  it("keeps each run of ours once for the scores, also while it is not shown", async () => {
    const at = await place(), hidden = await run(at, { doc: result(flows), show: false });
    expect(hidden.index).toEqual(plain.index);
    expect(hidden.models).toBeNull();
    for (const st of Object.keys(plain.files)) expect(hidden.files[st]).toEqual(plain.files[st]);
    expect(hidden.summary.runArchive.added).toBe(plain.summary.runArchive.added + RANKED.length);
    const lines = (await at.priv.get(hidden.summary.runArchive.file))!.trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.model === "RIFFLE");
    expect(lines.find((r) => r.station === A)).toMatchObject({ scale: 1, days: { [addDays(TODAY, 1)]: expect.closeTo(flows[A]![1]!, 3) } });
    expect((await run(at, { doc: result(flows), show: false })).summary.runArchive.added).toBe(0);
  });

  it("only the day's run with the weather of 06 UTC is kept for the scores; a later one is shown all the same", async () => {
    const at = await place(), r = await run(at, { doc: result(flows, { weather: `${TODAY}T12Z` }) });
    expect(r.index.models[0]).toBe("RIFFLE");
    expect(r.summary.runArchive.added).toBe(plain.summary.runArchive.added);
  });

  it("a gauge with a level alone is ranked by it, drawn, and never scored; one the model is unsure of says so", async () => {
    const LV = Object.keys(plain.index.stations).find((st) => plain.index.stations[st].level !== null && plain.index.stations[st].level !== undefined && plain.index.stations[st].percentile !== undefined && clim[st]?.level && !RANKED.includes(st)) ?? RANKED.find((st) => clim[st]?.level)!;
    const doc = result(flows), level = nine(plain.files[LV].now.level, 1.01), B = RANKED.find((st) => st !== LV && st !== A)!;
    const r = await run(await place(), { doc: { ...doc, stations: { ...doc.stations, [LV]: { level }, [B]: { ...doc.stations[B], unsure: true } } } });
    const row = r.models.models.RIFFLE.stations[LV];
    expect(Object.values<any>(row.ahead).every((d) => d.level >= 0 && d.level <= 1 && d.model === "RIFFLE" && d.discharge === undefined)).toBe(true);
    expect(row.aheadDays).toEqual({ from: addDays(TODAY, 1), discharge: [], model: [] });
    expect(r.files[LV].ownForecasts.RIFFLE).toMatchObject({ value: null, max: null, series: { level_mid: level, mid: nine(0).map(() => null) } });
    const b = r.models.models.RIFFLE.stations[B], sure = shown.models.models.RIFFLE.stations[B];
    expect(Object.values<any>(b.ahead).map((d) => d.apart)).toEqual(Object.keys(b.ahead).map(() => true));
    expect([b.change.apart, r.files[B].changeBy.RIFFLE.apart, sure.change.apart]).toEqual([true, true, undefined]);
    expect(r.index.stations).toEqual(plain.index.stations);
    expect(r.summary.runArchive.added).toBe(plain.summary.runArchive.added + RANKED.filter((st) => st !== LV).length);
  });

  it("a later run that finds nothing new keeps the rows; a new run of ours replaces them; one too old takes it away", async () => {
    const at = await place(), later = (h: number) => new Date(NOW.getTime() + h * HOUR);
    await run(at, { doc: result(flows) });
    const again = await run(at, { doc: result(flows) }, later(0.5));
    expect(again.models.models).toEqual(shown.models.models);
    const doubled = Object.fromEntries(Object.entries(flows).map(([st, f]) => [st, f.map((v) => v * 2)]));
    const newer = await run(at, { doc: result(doubled, { madeAt: later(0.4).toISOString() }) }, later(0.6));
    expect(newer.models.models.RIFFLE.stations[A].aheadDays.discharge[0]).toBeGreaterThan(shown.models.models.RIFFLE.stations[A].aheadDays.discharge[0]);
    expect(newer.files[A].ownForecasts.RIFFLE.series.mid).toEqual(doubled[A]);
    expect(newer.models.models.CLEVER).toEqual(shown.models.models.CLEVER);
    const gone = await run(at, { doc: result(flows, { madeAt: new Date(NOW.getTime() - 30 * HOUR).toISOString() }) }, later(0.7));
    expect(gone.index.models).toEqual(["CLEVER", "COFFEE", "ELF"]);
    expect(gone.models.models.RIFFLE).toBeUndefined();
    expect(gone.files[A].ownForecasts).toBeUndefined();
    expect(gone.files[A].changeBy?.RIFFLE).toBeUndefined();
    expect(gone.summary.riffleRefused).toContain("too old");
  });

  it("runs that skip and reuse say what a run with no memory says; a gauge that does not answer keeps its days until the Centre's day turns", async () => {
    const h = (n: number) => new Date(NOW.getTime() + n * HOUR), doc = result(flows), silent = new Set<string>();
    const fetch = remembering(silent), at = await place();
    const first = await run(at, { doc }, NOW, fetch);
    expect(first.models.models).toEqual(shown.models.models);
    const same = await run(at, { doc }, NOW, fetch);
    expect(same.summary.forecastReused).toBe(true);
    const own = (x: typeof first) => Object.fromEntries(Object.entries(x.files).map(([st, f]) => [st, [f.changeBy, f.ownForecasts]]));
    expect([same.models.models, own(same)]).toEqual([first.models.models, own(first)]);
    const reused = await run(at, { doc }, h(1), fetch), fresh = await run(await place(), { doc }, h(1), remembering());
    expect([reused.summary.forecastReused, fresh.summary.forecastReused]).toEqual([true, false]);
    // the ice mark of a gauge hangs on the run before (`iceGate`), so a run with no memory can differ there
    const alike = Object.keys(fresh.files).filter((st) => reused.index.stations[st].ice === fresh.index.stations[st].ice), rows = (x: typeof first) => shape(Object.fromEntries(Object.entries<any>(x.models.models).map(([m, v]) => [m, alike.map((st) => v.stations[st] ?? null)])));
    expect(alike.length).toBeGreaterThan(15);
    expect(rows(reused)).toEqual(rows(fresh));
    for (const st of alike) {
      expect([reused.files[st].changeBy?.RIFFLE, reused.files[st].ownForecasts], st).toEqual([fresh.files[st].changeBy?.RIFFLE, fresh.files[st].ownForecasts]);
      expect(Object.keys(reused.files[st].changeBy ?? {}), st).toEqual(Object.keys(fresh.files[st].changeBy ?? {}));
    }
    // switched on without a new version of the worker: whole at once, not when the next forecast comes
    const late = await place();
    await run(late, undefined, NOW, fetch);
    expect(rows(await run(late, { doc }, h(1), fetch))).toEqual(rows(fresh));
    // a new run of ours reaches a gauge whose own CSV has nothing new, and so does its end
    const renewed = await run(at, { doc: result(Object.fromEntries(Object.entries(flows).map(([st, f]) => [st, f.map((v) => v * 2)])), { madeAt: h(0.5).toISOString() }) }, h(1), fetch);
    expect(renewed.files[A].ownForecasts.RIFFLE.series.mid[0]).toBeCloseTo(flows[A]![0]! * 2, 6);
    // the same where the gauge has a level alone
    const LV = RANKED.find((st) => st !== A && clim[st]?.level && reused.index.stations[st].levelAt === undefined)!, lev = (v: number, made: number) => ({ ...doc, madeAt: h(made).toISOString(), stations: { ...doc.stations, [LV]: { level: nine(v) } } });
    for (const [v, made] of [[1, 0.6], [2, 0.7]] as const) expect((await run(at, { doc: lev(v, made) }, h(1), fetch)).files[LV].ownForecasts.RIFFLE.series.level_mid[0]).toBe(v);
    const ended = await run(at, { doc: null }, h(1), fetch);
    expect(Object.values<any>(ended.files).some((f) => f.ownForecasts || f.changeBy?.RIFFLE)).toBe(false);
    await run(at, { doc }, h(1), fetch);
    // past the UTC midnight it is still the Centre's same day
    silent.add(A);
    const turn = (Date.parse(`${addDays(TODAY, 1)}T08:00:00Z`) - NOW.getTime()) / HOUR, before = await run(at, { doc }, h(turn - 0.5), fetch), after = await run(at, { doc }, h(turn + 0.5), fetch);
    expect([before.summary.carried, after.summary.carried]).toEqual([1, 1]);
    expect(before.models.models.RIFFLE.stations[A].aheadDays).toEqual(reused.models.models.RIFFLE.stations[A].aheadDays);
    expect(after.index.models).toContain("RIFFLE");
    expect(after.models.models.RIFFLE.stations[A]).toBeUndefined();
  });

  it("marks a forecast that starts far from the river, and keeps none that stands on a flow too old", async () => {
    const far = await run(await place(), { doc: result(Object.fromEntries(Object.entries(flows).map(([st, f]) => [st, f.map((v) => v * 30 + 50)]))) });
    const row = far.models.models.RIFFLE.stations[A];
    expect([row.ahead["1"].far, row.change.far, far.files[A].changeBy.RIFFLE.far]).toEqual([true, true, true]);
    expect(Object.values(shown.models.models.RIFFLE.stations[A].ahead).some((d: any) => d.far)).toBe(false);
    expect(far.index.stations).toEqual(plain.index.stations);
    expect(shown.files[A].changeBy.RIFFLE.lowWater).toBe(false);
  });

  it("in ice ours stands where it knows of the ice itself: its own days, nothing put on the reading or told of it", async () => {
    const cold = Object.keys(plain.files).filter((st) => plain.index.stations[st].ice && plain.files[st].now.discharge > 0), doc: any = result(Object.fromEntries([A, ...cold].map((st) => [st, nine(plain.files[st].now.discharge / 4)])));
    for (const st of [A, ...cold]) doc.stations[st].ice = true;
    const r = await run(await place(), { doc });
    for (const st of cold) {
      const row = r.models.models.RIFFLE.stations[st];
      expect(r.index.stations[st].ice, st).toBe(true);
      expect(r.files[st].ownForecasts.RIFFLE.series.mid[0]).toBeCloseTo(plain.files[st].now.discharge / 4);
      expect(row.ahead["1"].discharge).toBeTypeOf("number");
      expect("ice" in row).toBe(false);
      expect(row.change.dir).toBe("steady");   // from a lifted reading it would be a fall to a quarter
    }
    // the gauge that the app does not take to be in ice: the forecast says itself that it stands far from the reading
    expect(r.index.stations[A].ice).toBeUndefined();
    expect([r.models.models.RIFFLE.stations[A].ahead["1"].far, r.models.models.RIFFLE.stations[A].change.far]).toEqual([true, true]);
  });

  it("in ice a forecast keeps the doubts that any has: no rank where no flow came for weeks, a mark where it would jump to another band", () => {
    const at = (v: number) => riffleRun(riffleOf(result({ a: nine(v) })), "a")!, rank = (v: number) => (v < 12 ? 0.9 : 0.5);
    const g = { now: NOW.getTime(), flow: 14, rankNow: 0.5, envelope: clim[A].discharge, rank, high: null, lastFlow: [TODAY, 14] as const, today: TODAY };
    const silent = { ...g, flow: null, rankNow: null, lastFlow: [addDays(TODAY, -60), 14] as const };
    expect([aloneInIce(at(10), silent).row.aheadDays, alone("RIFFLE", at(10), silent).row.aheadDays]).toEqual([undefined, undefined]);
    for (const rankNow of [0, 1]) {   // one of the two is in another band than the forecast, whatever this gauge's record
      const mark = (a: ReturnType<typeof alone>) => a.row.ahead?.["1"]?.far;
      expect(mark(aloneInIce(at(10), { ...g, flow: 10, rankNow }))).toBe(mark(alone("RIFFLE", at(10), { ...g, flow: 10, rankNow })));
    }
    expect([0, 1].some((rankNow) => aloneInIce(at(10), { ...g, flow: 10, rankNow }).row.ahead?.["1"]?.far)).toBe(true);
  });

  it("the archive that the scores read has no day that ours told for a gauge in ice", () => {
    const doc: any = result({ a: nine(1), b: nine(1) });
    doc.stations.a.ice = true;
    expect(Object.keys(withOwnRuns(null, { riffle: riffleOf(doc) })!)).toEqual(["b"]);
  });

  it("in ice our own forecast, where it does not know of it, is nowhere: not in its row, not on its chart", async () => {
    const cold = Object.keys(plain.files).filter((st) => plain.index.stations[st].ice && plain.files[st].now.discharge > 0);
    expect(cold.length).toBeGreaterThan(0);
    const r = await run(await place(), { doc: result(Object.fromEntries([...RANKED, ...cold].map((st) => [st, nine(plain.files[st].now.discharge, 1.2)]))) });
    const iced = result(flows), level = await run(await place(), { doc: { ...iced, stations: { ...iced.stations, ...Object.fromEntries(cold.map((st) => [st, { level: nine(1) }])) } } });
    for (const st of cold) {
      expect(r.models.models.RIFFLE.stations[st], st).toBeUndefined();
      expect(r.files[st].ownForecasts).toBeUndefined();
      expect(r.files[st].changeBy?.RIFFLE).toBeUndefined();
      expect([level.models.models.RIFFLE.stations[st], level.files[st].ownForecasts]).toEqual([undefined, undefined]);
      for (const c of Object.values<any>(r.files[st].changeBy ?? {})) expect("percentile" in (c.peak ?? {})).toBe(false);
    }
  });

  it("a broken or missing file of ours never stops the gauges, and is said", async () => {
    for (const [doc, why] of [[null, "no run has been kept yet"], ["{", "JSON"], [result({ [A]: nine(1).slice(1) }), "is not 9 numbers"]] as const) {
      const r = await run(await place(), { doc });
      expect(r.index.stations).toEqual(plain.index.stations);
      expect(r.index.models).toEqual(["CLEVER", "COFFEE", "ELF"]);
      expect(r.summary.riffleRefused).toContain(why);
    }
  });
});

describe("riffleOf and riffleCurrent", () => {
  const ok = result({ "08AA001": nine(5) });
  it("refuses anything that is not whole", () => {
    expect(riffleOf(ok).flow["08AA001"]).toEqual(nine(5));
    const bad: [unknown, string][] = [[null, "is not"], [{ ...ok, format: "x" }, "is not"], [{ ...ok, madeAt: "soon" }, "madeAt"], [{ ...ok, day: "2026-13-41" }, "no day"],
      [{ ...ok, days: ok.days.slice(1) }, "do not follow"], [{ ...ok, weather: undefined }, "weather run"], [{ ...ok, weather: "2027-01-02T05Z" }, "weather run"],
      [{ ...ok, stations: { a: { level: nine(1).slice(1) } } }, "a's level is not 9"], [{ ...ok, stations: { a: { level: nine(1), flow: null } } }, "a's flow is not 9"],
      [{ ...ok, stations: { a: { flow: nine(1), unsure: "yes" } } }, "unsure"], [{ ...ok, stations: { a: { flow: nine(1), ice: 1 } } }, "a's ice"], [{ ...ok, stations: { a: {} } }, "a's flow is not 9"], [{ ...ok, stations: {} }, "no stations"], [result({ a: [...nine(1).slice(1), -1] }), "9 numbers"],
      [result({ a: [...nine(1).slice(1), null as never] }), "9 numbers"]];
    for (const [doc, why] of bad) expect(() => riffleOf(doc)).toThrow(why);
  });
  it("goes by when it was made and by its day", () => {
    const now = Date.parse("2027-01-05T20:00:00Z"), at = (madeAt: string, day: string) => riffleCurrent({ madeAt, day }, now);
    expect(at("2027-01-05T12:20:00Z", "2027-01-04")).toBe(true);
    expect(at("2027-01-04T14:00:00Z", "2027-01-03")).toBe(true);     // 30 hours
    expect(at("2027-01-04T13:59:00Z", "2027-01-03")).toBe(false);
    expect(at("2027-01-05T12:20:00Z", "2027-01-02")).toBe(false);    // made today by hand, for an old day
    expect(at("2027-01-05T10:20:00Z", "2027-01-03")).toBe(true);     // the night's last run from a day, just before the next day is whole
    expect(at("2027-01-05T21:30:00Z", "2027-01-04")).toBe(false);    // from a clock far ahead
  });
  it("a gauge it has no days for has no run; a name of an object's own is none", async () => {
    const r = riffleOf(ok);
    expect(riffleRun(r, "08ZZ999")).toBeNull();
    expect(riffleRun(r, "constructor")).toBeNull();
    expect(riffleRun(r, "08AA001")).not.toHaveProperty("disclaimer");
    expect(await readRiffle({ get: async () => null }, NOW.getTime(), () => {})).toEqual({ riffle: null, why: "no run has been kept yet" });
  });
});

describe("alone", () => {
  it("a gauge that has sent no flow for weeks: no day and no rank by a forecast that can't be held against the river", () => {
    const run = riffleRun(riffleOf(result({ [A]: flows[A]! })), A)!, rank = (v: number) => Math.min(1, v / 1000);
    const env = JSON.parse(readFileSync(join(FIX, "seed/feed/clim.json"), "utf-8")).stations[A].discharge;
    const at = (last: string) => alone("RIFFLE", run, { now: NOW.getTime(), flow: null, rankNow: null, envelope: env, rank, high: null, lastFlow: [last, 5], today: TODAY });
    const ok = at(addDays(TODAY, -1)), old = at(addDays(TODAY, -90));
    expect([!!ok.row.ahead, !!ok.row.aheadDays]).toEqual([true, true]);
    expect([old.row.ahead, old.row.aheadDays?.discharge.some((v: unknown) => v !== null) ?? false]).toEqual([undefined, false]);
  });
});

describe("the range of each day (T2187)", () => {
  const of = (x: Record<string, unknown>) => riffleOf({ ...result({ b: nine(1) }), stations: { a: x } }), none = nine(0).map(() => null);
  it("is the run's own low and high, in the unit of its forecast", () => {
    expect(riffleRun(of({ flow: nine(5), from: nine(2), to: nine(9) }), "a")!.series).toMatchObject({ mid: nine(5), lo: nine(2), hi: nine(9), level_lo: none, level_hi: none });
    expect(riffleRun(of({ level: nine(-1), from: nine(-2), to: nine(0) }), "a")!.series).toMatchObject({ level_mid: nine(-1), level_lo: nine(-2), level_hi: nine(0), lo: none, hi: none });
    for (const x of [{}, { from: null, to: null }]) expect(riffleRun(of({ flow: nine(5), ...x }), "a")!.series).toMatchObject({ lo: none, hi: none });
  });
  it("is left out below a dam whose own range is missing", () => {
    expect(riffleRun(of({ flow: nine(5), from: nine(2), to: nine(9), dam: { kind: "dam", warns: "well" } }), "a")!.series).toMatchObject({ lo: none, hi: none });
  });
  it("refuses the file where it is half, short, or does not hold the forecast", () => {
    const five = (v: number) => [v, v, v, v, v, null, null, null, null];
    for (const [x, why] of [[{ from: nine(2) }, "half a range"], [{ from: nine(2), to: [9] }, "to is not 9"], [{ from: nine(-1), to: nine(9) }, "from is not 9"], [{ from: nine(6), to: nine(9) }, "leaves out"], [{ from: nine(2), to: nine(4) }, "leaves out"],
      [{ from: nine(2), to: nine(9), dam: { kind: "dam", warns: "well", low: five(1), top: five(9) } }, "two ranges"]] as const) expect(() => of({ flow: nine(5), ...x })).toThrow(why);
  });
});

describe("a gauge below a dam (T2183)", () => {
  const five = (v: number) => [v, v, v, v, v, null, null, null, null], by = addDays(TODAY, 2), today = result(flows);
  const warned = { kind: "dam", warns: "well", warning: true, by, rise: 0.9, low: five(1), top: five(90) };
  const withDams = (dams: Record<string, [Record<string, unknown>, boolean]>) => ({ ...today, stations: { ...today.stations, ...Object.fromEntries(Object.entries(dams).map(([st, [dam, flow]]) => [st, { ...(flow ? { flow: flows[st] } : {}), dam }])) } });
  const [B, C] = [RANKED[1]!, RANKED[2]!];
  it("hands on the warning with its day, the range in the chart's run, and never the chance; where nothing can be told, only that", async () => {
    const at = await place(), r = await run(at, { doc: withDams({ [A]: [warned, true], [B]: [{ kind: "weir", warns: "roughly", warning: false, rise: 0.4 }, true], [C]: [{ kind: "dam", warns: "no" }, false] }) });
    const row = (st: string) => r.models.models.RIFFLE.stations[st], was = (st: string) => shown.models.models.RIFFLE.stations[st];
    expect(row(A)).toEqual({ ...was(A), dam: { kind: "dam", warns: "well" }, warning: { by } });
    expect(row(B)).toEqual({ ...was(B), dam: { kind: "weir", warns: "roughly" } });
    expect(row(C)).toEqual({ dam: { kind: "dam", warns: "no" } });
    expect(r.files[A].ownForecasts.RIFFLE).toMatchObject({ dam: { kind: "dam", warns: "well" }, warning: { by } });
    expect([r.files[B].ownForecasts.RIFFLE.dam, "warning" in r.files[B].ownForecasts.RIFFLE, "dam" in r.files[RANKED[3]!].ownForecasts.RIFFLE]).toEqual([{ kind: "weir", warns: "roughly" }, false, false]);
    const over = { ...warned, by: today.days[0] }, late = await run(await place(), { doc: withDams({ [A]: [over, true] }) }, new Date(NOW.getTime() + 24 * HOUR));
    expect([late.files[A].ownForecasts.RIFFLE.dam, late.files[A].ownForecasts.RIFFLE.warning]).toEqual([{ kind: "dam", warns: "well" }, undefined]);
    expect(r.files[A].ownForecasts.RIFFLE.series).toMatchObject({ lo: five(1), hi: five(90) });
    expect([r.files[C].ownForecasts, r.files[C].changeBy?.RIFFLE]).toEqual([undefined, undefined]);
    expect(JSON.stringify([r.models, r.files])).not.toContain('"rise":0');
    expect(r.index.stations).toEqual(plain.index.stations);
    expect(gaugeFeedContract({ "index.json": r.index, [MODELS_FILE]: r.models })).toEqual([]);
  });
  it("a gauge that does not answer keeps its words", async () => {
    const silent = new Set<string>(), fetch = remembering(silent), at = await place(), doc = withDams({ [C]: [{ kind: "dam", warns: "no" }, false] });
    await run(at, { doc }, NOW, fetch);
    silent.add(C);
    expect((await run(at, { doc }, new Date(NOW.getTime() + HOUR), fetch)).models.models.RIFFLE.stations[C]).toEqual({ dam: { kind: "dam", warns: "no" } });
  });
  it("drops a warning once its day is over, and in ice says only that there is a dam", () => {
    const now = NOW.getTime(), fresh = { observedAt: NOW.toISOString() }, dam = { kind: "dam", warns: "well" } as const;
    const say = (day: string, e: object = fresh) => shownRow("RIFFLE", { dam, warning: { by: day } }, e, now, []);
    expect([say(TODAY), say(addDays(TODAY, -1)), say(TODAY, { ...fresh, ice: true })]).toEqual([{ dam, warning: { by: TODAY } }, { dam }, { dam }]);
  });
  it("takes a run made by hand just before the day turns at 12:10 UTC", () => {
    const at = (madeAt: string) => riffleCurrent({ madeAt, day: "2027-01-03" }, Date.parse("2027-01-05T14:00:00Z"));
    expect([at("2027-01-05T12:09:00Z"), at("2027-01-05T13:01:00Z")]).toEqual([true, false]);
  });
  it("refuses the file where a dam's part is not whole", () => {
    const bad = (dam: unknown, why: string, flow = true) => expect(() => riffleOf({ ...today, stations: { a: { ...(flow ? { flow: nine(1) } : {}), dam } } }), JSON.stringify(dam)).toThrow(why);
    bad({ kind: "lake", warns: "well" }, "no kind"); bad({ kind: "dam", warns: "maybe" }, "no kind"); bad(1, "no kind");
    bad({ ...warned, warning: "yes" }, "not true or false"); bad({ ...warned, by: undefined }, "names no day"); for (const by of ["2020-01-01", "2031-01-01"]) bad({ ...warned, by }, "names no day"); bad({ ...warned, warning: false }, "a day without one");
    bad({ kind: "dam", warns: "no" }, "can't be told"); bad({ kind: "dam", warns: "no", low: five(1), top: five(2) }, "nothing can be told", false); bad({ ...warned, warns: "no" }, "nothing can be told", false);
    bad({ ...warned, top: undefined }, "half a range"); bad({ ...warned, low: [1] }, "not 9 days"); bad({ ...warned, low: five(91) }, "not one"); bad({ ...warned, low: five(-1) }, "not one");
    bad({ ...warned, low: [null, 1, 1, 1, 1, null, null, null, null] }, "not one"); bad({ ...warned }, "range of flow for a gauge without one", false);
    bad({ kind: "dam", warns: "well" }, "flow is not 9", false);
    expect(() => riffleOf({ ...today, stations: { a: { unsure: "yes", dam: { kind: "dam", warns: "no" } } } })).toThrow("unsure without days");
    expect(riffleOf({ ...today, stations: { a: { flow: nine(1), dam: null } } }).dam).toEqual({});
    const none = { kind: "dam", warns: "roughly", warning: null, by: null, low: null, top: null };
    expect(riffleOf({ ...today, stations: { a: { flow: nine(1), dam: none } } }).dam).toEqual({ a: { kind: "dam", warns: "roughly" } });
  });
  it("keeps the words of a gauge whose readings did not change through a new run of ours", async () => {
    const at = await place(), fetch = remembering(), doc = withDams({ [C]: [{ kind: "dam", warns: "no" }, false] });
    const soon = (min: number) => new Date(NOW.getTime() + min * 60_000), newer = { ...doc, madeAt: soon(-60).toISOString() };
    // only a run that reuses the forecasts, after one that did, leaves an unchanged gauge alone
    await run(at, { doc }, NOW, fetch); await run(at, { doc }, soon(5), fetch);
    const later = await run(at, { doc: newer }, soon(10), fetch);
    expect(later.summary.forecastReused).toBe(true);
    expect(later.models.models.RIFFLE.stations[C]).toEqual({ dam: { kind: "dam", warns: "no" } });
  });
  it("is no forecast to choose where it has only words about dams", () => {
    const dam = { kind: "dam", warns: "no" } as const;
    expect(offer({ [A]: { RIFFLE: { dam } } })).toBeNull();
    expect(offer({ [A]: { RIFFLE: { dam } }, [B]: { RIFFLE: { changeUnknown: true } } })?.names).toEqual(["RIFFLE"]);
  });
  it("ends a warning by the Centre's day, not by the clock in England", () => {
    const night = Date.parse(`${addDays(TODAY, 1)}T05:00:00Z`), dam = { kind: "dam", warns: "well" } as const;
    expect(shownRow("RIFFLE", { dam, warning: { by: TODAY } }, { observedAt: new Date(night).toISOString() }, night, [])).toEqual({ dam, warning: { by: TODAY } });
  });
});

describe("aloneLevel", () => {
  // one record for every date: its middle 80 in 100 from 1 m to 2 m
  const envelope = Object.fromEntries(Array.from({ length: 73 }, (_, i) => [String(i), [1, 1.25, 1.5, 1.75, 2]]));
  const days = (v: number, now: number | null, silent = false) => {
    const own = riffleOf({ ...result({}), stations: { a: { level: nine(v) } } });
    return aloneLevel(riffleRun(own, "a")!, { now: NOW.getTime(), flow: null, rankNow: null, envelope: undefined, rank: null, high: null, lastFlow: null, today: TODAY, level: { now, silent, envelope } }).row;
  };
  it("ranks each day, also with no reading of now; its days stay when the reading grows old", () => {
    expect(days(1.5, 1.4).ahead!["1"]).toEqual({ level: 0.5, model: "RIFFLE" });
    const row = days(1.5, null), old = { observedAt: new Date(NOW.getTime() - 9 * HOUR).toISOString() };
    expect(row.ahead!["1"].level).toBe(0.5);
    expect(shownRow("RIFFLE", row, old, NOW.getTime(), [])).toEqual(row);
    expect(shownRow("RIFFLE", row, { ...old, ice: true }, NOW.getTime(), [])).toBeNull();
  });
  it("gives no rank where it starts further from the reading than the record is wide, or the gauge is silent for long", () => {
    expect([days(2.5, 1.5).ahead !== undefined, days(2.51, 1.5), days(1, 9), days(1.5, null, true)]).toEqual([true, {}, {}, {}]);
  });
});

describe("shownRow, rowsNow and offer", () => {
  const now = NOW.getTime(), fresh = { observedAt: new Date(now - HOUR).toISOString(), dischargeAt: new Date(now - HOUR).toISOString() };
  const row = { ahead: { "1": { discharge: 0.5, model: "RIFFLE" } }, aheadDays: { from: TODAY, discharge: [1, 2], model: ["RIFFLE", "RIFFLE"] } };
  it("in ice ours is not shown, and one of the Centre's only while it stands apart from the reading", () => {
    const iced = { ...fresh, ice: true }, c = { ahead: { "1": { discharge: 0.5, model: "CLEVER" } }, aheadDays: { from: TODAY, discharge: [1], model: ["CLEVER"] } };
    expect(shownRow("RIFFLE", row, fresh, now, [])).toEqual(row);
    expect(shownRow("RIFFLE", row, iced, now, ["RIFFLE"])).toBeNull();
    expect(shownRow("CLEVER", c, iced, now, ["CLEVER"])).toEqual(c);
    expect(shownRow("CLEVER", c, iced, now, [])).toBeNull();
  });
  it("a reading too old: what was put on it goes", () => {
    const old = { observedAt: new Date(now - 9 * HOUR).toISOString(), dischargeAt: new Date(now - 9 * HOUR).toISOString() };
    const c = { ahead: { "1": { discharge: 0.5, model: "COFFEE" } }, aheadDays: { from: TODAY, discharge: [1], model: ["COFFEE"] } };
    expect(shownRow("COFFEE", c, fresh, now, [])).toEqual(c);
    expect(shownRow("COFFEE", c, old, now, [])).toBeNull();
    expect(shownRow("RIFFLE", row, old, now, [])).toEqual(row);
  });
  it("rows of another day, or of another run of ours, are not today's", () => {
    const own = { riffle: { madeAt: "m", day: "d", days: [], weather: "w", flow: {}, level: {}, unsure: new Set<string>(), ice: new Set<string>(), dam: {}, range: {} } }, kept = { day: TODAY, madeAt: "m", rows: { RIFFLE: row, ELF: {} } };
    expect(rowsNow(kept, TODAY, own).map(([m]) => m)).toEqual(["RIFFLE", "ELF"]);
    expect(rowsNow({ ...kept, madeAt: "older" }, TODAY, own).map(([m]) => m)).toEqual(["ELF"]);
    expect(rowsNow(kept, TODAY, { riffle: null, why: "" }).map(([m]) => m)).toEqual(["ELF"]);
    expect(rowsNow(kept, addDays(TODAY, 1), own)).toEqual([]);
    expect(rowsNow(undefined, TODAY, own)).toEqual([]);
  });
  it("a forecast with no row is not offered, none at all: no file", () => {
    expect(offer({ a: { ELF: row }, b: {} })).toEqual({ names: ["ELF"], models: { ELF: { stations: { a: row } } } });
    expect(offer({ a: {} })).toBeNull();
  });
});
