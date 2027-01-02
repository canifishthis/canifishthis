/** (T2169) One forecast model's days in place of the blend's: what moves, what stays, and what stands when the file is not here. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAUGE_FEED_FORMAT, setFailureSink } from "@app/core";
import { modelChange, ownRuns } from "./modelChecks";
import { ageIndex, httpFeed, type IndexFile } from "./http";
import { forecastModels, withModel, type ModelsFile } from "./models";
import { answerFrom, panelStanding } from "../panel";
import type { Panel, StationId } from "../types";

const NOW = Date.parse("2027-01-01T20:00:00Z");
const days = (p: number, model: string) => ({ ahead: { 1: { discharge: p, model, move: 1 } }, aheadDays: { from: "2027-01-02", discharge: [p], model: [model] } });
const change = { discharge: 0.8, ratio: 4, dir: "rise", day: "2027-01-02", models: ["CLEVER"] };
const INDEX = { format: GAUGE_FEED_FORMAT, fetchedAt: "2027-01-01T19:50:00Z", forecastAttribution: "the Province", models: ["RIFFLE", "CLEVER"],
  stations: Object.fromEntries(["A", "B"].map((s) => [s, { percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: "2027-01-01T19:45:00Z", forecast: true,
                                                            temperatureC: 4, temperatureAt: "2027-01-01T19:45:00Z", ...days(0.5, "CLEVER+COFFEE"), change, floodLate: true }])) } as unknown as IndexFile;
const FILE = { format: GAUGE_FEED_FORMAT, fetchedAt: INDEX.fetchedAt, models: { RIFFLE: { own: true, stations: { A: days(0.9, "RIFFLE") } }, CLEVER: { stations: { B: days(0.1, "CLEVER") } } } } as unknown as ModelsFile;

const reported = vi.fn();
let undo: () => void;
beforeEach(() => { vi.useFakeTimers({ now: NOW, toFake: ["Date", "setTimeout", "clearTimeout"] }); reported.mockClear(); undo = setFailureSink(reported); });
afterEach(() => { vi.useRealTimers(); undo(); });

const feedOf = (model: string | null, files: Record<string, unknown>, extra: Parameters<typeof httpFeed>[2] = {}) => {
  const asked: string[] = [];
  const get = vi.fn(async (u: RequestInfo | URL) => {
    const name = String(u).split("/").at(-1)!; asked.push(name);
    const f = files[name];
    return f === undefined ? new Response("", { status: 404 }) : new Response(JSON.stringify(await f), { status: 200, headers: { "content-type": "application/json" } });
  });
  return { feed: httpFeed("https://x/feeds/live", get as unknown as typeof fetch, { models: forecastModels(() => model), ...extra }), asked };
};
const files = { "index.json": INDEX, "models.json": FILE };

describe("the overlay", () => {
  const out = withModel(INDEX, FILE, "RIFFLE");
  it("the picked model's days alone; the reading, its rank and the temperature stay", () => {
    expect(out.model).toBe("RIFFLE");
    expect(out.stations.A).toEqual({ percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: "2027-01-01T19:45:00Z", temperatureC: 4, temperatureAt: "2027-01-01T19:45:00Z",
                                     forecast: true, ...days(0.9, "RIFFLE") });
  });
  it("a gauge the model does not forecast has no forecast: never the blend's", () => {
    expect(out.stations.B).toEqual({ percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: "2027-01-01T19:45:00Z", temperatureC: 4, temperatureAt: "2027-01-01T19:45:00Z", forecast: false });
  });
  it("the Province's credit stays on the index: a gauge's chart can still draw its runs (who says a change decides there, `changeView`)", () => {
    for (const m of ["RIFFLE", "CLEVER"]) expect(withModel(INDEX, FILE, m)).toHaveProperty("forecastAttribution", "the Province");
  });
  it("one object while the files stay; the index itself for a model the file has not", () => {
    expect(withModel(INDEX, FILE, "RIFFLE")).toBe(out);
    expect(withModel(INDEX, FILE, "constructor")).toBe(INDEX);
  });
  it("a level's days stay the index's, set by their dates", () => {
    const lv = (from: string) => ({ ...INDEX, stations: { ...INDEX.stations, A: { ...INDEX.stations.A, ahead: { 1: { discharge: 0.5, level: 0.3 }, 2: { level: 0.4 } }, aheadDays: { from, discharge: [0.5], model: ["CLEVER"] } } } }) as unknown as IndexFile;
    expect(withModel(lv("2027-01-02"), FILE, "RIFFLE").stations.A!.ahead).toEqual({ 1: { discharge: 0.9, model: "RIFFLE", move: 1, level: 0.3 }, 2: { level: 0.4 } });
    expect(withModel(lv("2027-01-01"), FILE, "RIFFLE").stations.A!.ahead).toEqual({ 1: { discharge: 0.9, model: "RIFFLE", move: 1, level: 0.4 } });
    expect(withModel(lv("2027-01-02"), FILE, "CLEVER").stations.A!.ahead).toEqual({ 1: { level: 0.3 }, 2: { level: 0.4 } });
  });
  it("a level the model gives itself stands, in place of the index's; one that is no number takes the row's days with it", () => {
    const at = (level: unknown) => withModel({ ...INDEX, stations: { A: { percentile: 0.4, level: 0.4, parameter: "level", observedAt: null, ahead: { 1: { level: 0.3, levelModel: "ELF" }, 2: { level: 0.5 } }, aheadDays: { from: "2027-01-02", discharge: [], model: [] } } } } as unknown as IndexFile,
      { models: { RIFFLE: { stations: { A: { ahead: { 1: { level, model: "RIFFLE" } }, aheadDays: { from: "2027-01-02", discharge: [], model: [] } } } } } } as unknown as ModelsFile, "RIFFLE").stations.A!.ahead;
    expect(at(0.62)).toEqual({ 1: { level: 0.62, model: "RIFFLE" }, 2: { level: 0.5 } });
    for (const bad of ["0.62", null]) expect(at(bad)).toEqual({ 1: { level: 0.3, levelModel: "ELF" }, 2: { level: 0.5 } });
  });
  it("days with no dated list are not taken: nobody knows which day is the first", () => {
    const f = { models: { RIFFLE: { stations: { A: { ahead: { 1: { discharge: 0.9 } } } } } } } as unknown as ModelsFile;
    expect(withModel(INDEX, f, "RIFFLE").stations.A).not.toHaveProperty("ahead");
  });
});

describe("a file that is not whole", () => {
  const A = (row: unknown) => withModel(INDEX, { models: { RIFFLE: { stations: { A: row, B: days(0.7, "RIFFLE") } } } } as unknown as ModelsFile, "RIFFLE");
  const whole = { ...days(0.9, "RIFFLE"), change: { ...change, models: ["RIFFLE"], shape: "open" } };
  it("the whole row is read; each part that is not is left out alone, and nothing throws a day later", () => {
    expect(A(whole).stations.A).toMatchObject(whole);
    const { aheadDays, ahead, change: c } = whole;
    for (const [bad, left] of [[{ ahead, aheadDays: { discharge: [], model: [] }, change: c }, []], [{ ahead, aheadDays: { from: "2027-01-02" }, change: c }, []], [{ ahead, change: c }, []],
      [{ ahead: { 1: null }, aheadDays, change: {} }, ["aheadDays"]], [{ ahead, aheadDays, change: { ...c, day: 3 } }, ["ahead", "aheadDays"]], [7, []], [null, []], [[], []]] as [unknown, string[]][]) {
      const idx = A(bad);
      expect(["ahead", "aheadDays", "change"].filter((k) => k in idx.stations.A!)).toEqual(left);
      for (const d of [0, 1, 30]) expect(ageIndex(idx, NOW + d * 24 * 3_600_000)!.stations.B).toBeDefined();
    }
    expect(reported).toHaveBeenCalled();
  });
  it("a gauge's change that lacks a part is none", () => {
    const e = { day: "2027-01-02", ratio: 1, value: 1, back: null }, ok = { dir: "steady", base: 1, peak: e, trough: e, days: [["2027-01-02", 1, 1]], models: ["RIFFLE"], reach: { RIFFLE: "2027-01-02" } };
    expect(modelChange(ok, "RIFFLE")).toBe(ok);
    for (const k of ["dir", "base", "peak", "trough", "days", "models", "reach"]) expect(modelChange({ ...ok, [k]: undefined }, "RIFFLE")).toBeNull();
    for (const v of [{}, true, [], "x"]) expect(modelChange(v, "RIFFLE")).toBeNull();
    for (const v of [null, [], "x", { RIFFLE: 3 }]) expect(ownRuns(v)).toEqual([]);
  });
});

describe("a stream with no gauge, under the picked forecast", () => {
  const panel: Panel = { areaKm2: 100, members: [], near: { members: ["A", "B"].map((s) => ({ station: s as StationId, role: "up" as const, areaKm2: 100, years: { discharge: 30, level: 0 }, regulated: false, sameRiver: false, near: 1 })) } };
  const row = (one: number, two: number) => ({ ahead: { 1: { discharge: one }, 2: { discharge: two } }, aheadDays: { from: "2027-01-02", discharge: [one, two], model: ["RIFFLE", "RIFFLE"] }, change });
  const under = (near?: unknown) => withModel(INDEX, { models: { RIFFLE: { own: true, near, stations: { A: row(0.9, 0.8), B: row(0.7, 0.6) } } } } as unknown as ModelsFile, "RIFFLE");
  it("its gauges nearby speak for as many days as the forecast says, at least as far off as it says", () => {
    const idx = under({ days: 1, plusMinus: [33] });
    expect(panelStanding(panel, idx, "discharge", 1)).toBeCloseTo(0.8);
    expect(answerFrom(panel, idx, "discharge", 1).answer).toMatchObject({ ok: true, value: { plusMinus: 33, donors: 2 } });
    expect(answerFrom(panel, under({ days: 1, plusMinus: [1] }), "discharge", 1).answer).toMatchObject({ ok: true, value: { plusMinus: expect.closeTo(11.7, 1) } });
    for (const h of [2, "change"] as const) {
      expect(panelStanding(panel, idx, "discharge", h)).toBeNull();
      expect(answerFrom(panel, idx, "discharge", h).answer).toEqual({ ok: false, why: "forecast-elsewhere" });
    }
  });
  it("today stays as it was", () => {
    expect(answerFrom(panel, under({ days: 1, plusMinus: [33] }), "discharge", 0)).toEqual(answerFrom(panel, INDEX, "discharge", 0));
  });
  it("days counted from the day the forecast was made: an older one speaks for fewer, and is as far off as its own day", () => {
    const at = (d: number) => ageIndex(under({ days: 2, plusMinus: [15, 25] }), NOW + d * 24 * 3_600_000)!;
    const off = (i: ReturnType<typeof at>) => { const a = answerFrom(panel, i, "discharge", 1).answer; return a.ok ? a.value.plusMinus : a.why; };
    expect([off(at(0)), off(at(1))]).toEqual([15, 25]);
    const old = withModel(INDEX, { models: { RIFFLE: { near: { days: 1, plusMinus: [15] }, stations: { A: row(0.9, 0.8), B: row(0.7, 0.6) } } } } as unknown as ModelsFile, "RIFFLE");
    expect(panelStanding(panel, ageIndex(old, NOW + 24 * 3_600_000)!, "discharge", 1)).toBeNull();
  });
  it("a list of the feed's own asks the forecast too, and its points still count today", () => {
    const estimate = { pool: true, days: 3, change: true, least: 0, plusMinus: [12, 18, 20, 22], note: "", credits: [] };
    const list = (points: boolean): Panel => ({ ...panel, near: { ...panel.near!, estimate, ...(points ? { points: [{ id: "m1", areaKm2: 100, near: 2 }] } : {}) } });
    const point = { points: { m1: { percentile: null, discharge: 0.8, ahead: { 1: { discharge: 0.9 }, 2: { discharge: 0.9 }, 3: { discharge: 0.9 } } } } };
    for (const h of [1, "change"] as const) expect(panelStanding(list(false), under(), "discharge", h)).toBeNull();
    const yes = under({ days: 1, plusMinus: [33] });
    expect(answerFrom(list(false), yes, "discharge", 1).answer).toMatchObject({ ok: true, value: { plusMinus: 33 } });
    expect(panelStanding(list(false), yes, "discharge", 2)).toBeNull();
    const today = panelStanding(list(true), { ...INDEX, ...point }, "discharge", 0);
    expect(today).toBeCloseTo(0.65);
    expect(panelStanding(list(true), { ...yes, ...point }, "discharge", 0)).toBe(today);
    expect(panelStanding(list(true), { ...yes, ...point }, "discharge", 1)).toBeNull();
  });
  it("not under the blend, nor where the file says nothing whole of it", () => {
    for (const idx of [INDEX, under(), under({ days: 2, plusMinus: [20] }), under({ days: 1.5, plusMinus: [20, 20] }), under({ days: 1, plusMinus: [null] })])
      expect(panelStanding(panel, idx, "discharge", 1)).toBeNull();
  });
});

describe("the feed", () => {
  it("nothing picked, or a pick the feed does not offer: the blend, and no second file asked for", async () => {
    for (const [m, f] of [[null, files], ["ELF", files], ["RIFFLE", { ...files, "index.json": { ...INDEX, models: undefined } }]] as const) {
      const { feed, asked } = feedOf(m, f);
      const idx = await feed.index();
      expect([idx?.model, idx?.stations.A?.ahead?.["1"]?.discharge]).toEqual([undefined, 0.5]);
      expect(asked).toEqual(["index.json"]);
    }
  });
  it("picked: its days, counted from today like the blend's", async () => {
    const { feed } = feedOf("RIFFLE", files);
    expect((await feed.index())?.stations.A?.ahead).toEqual({ 1: { discharge: 0.9, model: "RIFFLE", move: 1 } });
    vi.setSystemTime(NOW + 24 * 3_600_000);
    expect((await feed.index())?.stations.A?.ahead).toEqual({});
  });
  it("its file is not there: the blend under its own name, and the fault reported", async () => {
    const { feed } = feedOf("RIFFLE", { "index.json": INDEX });
    const idx = await feed.index();
    expect([idx?.model, idx?.stations.A?.ahead?.["1"]?.discharge]).toEqual([undefined, 0.5]);
    expect(reported).toHaveBeenCalledTimes(1);
  });
  it("a file on its way for 3 seconds holds nothing back: the blend, then the readers are told once it is in", async () => {
    let arrive!: (v: unknown) => void;
    const onLate = vi.fn();
    const { feed } = feedOf("RIFFLE", { ...files, "models.json": new Promise((r) => { arrive = r; }) }, { onLate });
    const first = feed.index();
    await vi.advanceTimersByTimeAsync(3_100);
    expect((await first)?.model).toBeUndefined();
    arrive(FILE);
    await vi.advanceTimersByTimeAsync(0);
    await vi.waitFor(() => expect(onLate).toHaveBeenCalledTimes(1));
    expect((await feed.index())?.model).toBe("RIFFLE");
  });
  it("the list: every model the file has, in the index's order, each as its own index; null where the feed offers none", async () => {
    const { feed } = feedOf(null, files);
    const got = await feed.choices!();
    expect(got?.models).toEqual(["RIFFLE", "CLEVER"]);
    expect([null, "RIFFLE", "CLEVER"].map((m) => [got!.by(m)?.stations.A?.ahead?.["1"]?.discharge, got!.by(m)?.stations.B?.ahead?.["1"]?.discharge])).toEqual([[0.5, 0.5], [0.9, undefined], [undefined, 0.1]]);
    expect(await feedOf(null, { "index.json": { ...INDEX, models: undefined } }).feed.choices!()).toBeNull();
    await expect(feedOf(null, { "index.json": INDEX }).feed.choices!()).rejects.toThrow("models file is not here");
  });
  it("a gauge's own change is the picked model's or none, never the blend's, and an unknown list in a forecast is left alone", async () => {
    const e = { day: "2027-01-02", ratio: 1, value: 1, back: null }, told = { dir: "steady", base: 1, peak: e, trough: e, days: [["2027-01-02", 1, 1]], models: ["RIFFLE"], reach: { RIFFLE: "2027-01-02" } };
    const station = { format: GAUGE_FEED_FORMAT, station: "A", fetchedAt: INDEX.fetchedAt, now: { discharge: 1, level: null, at: "2027-01-01T19:45:00Z", percentile: 0.5 }, recent: [["2027-01-01T19:45:00Z", null, 1]],
                      change: { ratio: 4 }, changeBy: { RIFFLE: told, CLEVER: { ratio: 1 } }, forecasts: { RIFFLE: { model: "RIFFLE", series: { step: "1d", at: [], mid: [], peak: [] } } } };
    const read = async (m: string | null) => (await feedOf(m, { ...files, "A.json": station }).feed.observations("A" as never))?.change;
    expect([await read("RIFFLE"), await read("CLEVER"), await read(null)]).toEqual([told, null, { ratio: 4 }]);
  });
  it("the app's own run comes from a list of its own, while the index offers it; under a pick another model's run tells no change", async () => {
    const e = { day: "2027-01-02", ratio: 1, value: 1, back: null }, told = { dir: "steady", base: 1, peak: e, trough: e, days: [["2027-01-02", 1, 1]] };
    const run = (m: string) => ({ model: m, change: told, series: { step: "1d", at: [], mid: [] } });
    const station = { format: GAUGE_FEED_FORMAT, station: "A", fetchedAt: INDEX.fetchedAt, now: { discharge: 1, level: null, at: "2027-01-01T19:45:00Z", percentile: 0.5 }, recent: [["2027-01-01T19:45:00Z", null, 1]],
                      forecasts: { CLEVER: run("CLEVER") }, ownForecasts: { RIFFLE: run("RIFFLE") } };
    const read = async (m: string | null, index: unknown = INDEX) => Object.values((await feedOf(m, { ...files, "index.json": index, "A.json": station }).feed.observations("A" as never))!.forecasts).map((r) => [r.model, !!r.change && !r.aside]);
    expect(await read(null)).toEqual([["CLEVER", true], ["RIFFLE", false]]);
    expect(await read("RIFFLE")).toEqual([["CLEVER", false], ["RIFFLE", true]]);
    expect(await read("RIFFLE", { ...INDEX, models: undefined })).toEqual([["CLEVER", true]]);
  });
  // MUTATION PIN (T2213, clogic-7): the map coloured the days ahead of the Peace, whose page says "The dam controls the flow"
  it("(T2213) the index's own word on a dam holds under every forecast: none where it can't be told, and the words stay where another is picked", () => {
    const no = { kind: "dam", warns: "no" }, well = { kind: "dam", warns: "well" }, A0 = { ...INDEX.stations.A!, change: { discharge: 0.9, models: ["CLEVER"], dir: "rise", ratio: 4, day: "2027-01-02" } };
    const idx = (x: object) => ({ ...INDEX, stations: { ...INDEX.stations, A: { ...A0, ...x } } }) as unknown as IndexFile;
    const file = { models: { RIFFLE: { stations: { A: days(0.9, "RIFFLE") } } } } as unknown as ModelsFile;
    for (const i of [idx({ dam: no, warning: { by: "2027-01-02" } }), withModel(idx({ dam: no }), file, "RIFFLE")]) {
      const A = ageIndex(i, NOW)!.stations.A!;
      expect([A.dam, A.forecast, A.ahead, A.percentile]).toEqual([no, false, {}, INDEX.stations.A!.percentile]);
      for (const k of ["aheadDays", "change", "warning"]) expect(A).not.toHaveProperty(k);
    }
    expect(ageIndex(idx({ dam: well, warning: { by: "2027-01-02" } }), NOW)!.stations.A).toMatchObject({ dam: well, warning: { by: "2027-01-02" }, change: { ratio: 4 } });
    expect(withModel(idx({ dam: well }), file, "RIFFLE").stations.A).toMatchObject({ dam: well, ahead: { 1: { discharge: 0.9 } } });
  });
  it("below a dam: its words stay beside the days, no forecast where none holds, and a warning only until its day", async () => {
    const dam = { kind: "dam", warns: "roughly" }, no = { kind: "weir", warns: "no" }, row = (x: object) => ({ ...days(0.9, "RIFFLE"), ...x });
    const A = (x: object) => withModel(INDEX, { models: { RIFFLE: { stations: { A: row(x) } } } } as unknown as ModelsFile, "RIFFLE");
    const warned = A({ dam, warning: { by: "2027-01-02" } });
    expect(warned.stations.A).toMatchObject({ dam, warning: { by: "2027-01-02" }, ahead: { 1: { discharge: 0.9 } } });
    expect([0, 1, 2].map((d) => ageIndex(warned, NOW + d * 86_400_000)!.stations.A!.warning?.by)).toEqual(["2027-01-02", "2027-01-02", undefined]);
    expect(ageIndex(warned, NOW + 2 * 86_400_000)!.stations.A!.dam).toEqual(dam);
    expect(A({ dam: no, warning: { by: "2027-01-02" } }).stations.A).toMatchObject({ dam: no, forecast: false });
    for (const x of [{ dam: no }, { dam: { kind: "dam", warns: "often" } }]) expect(A(x).stations.A).not.toHaveProperty("ahead");
    expect(A({ dam, warning: { by: "Wed" } }).stations.A).not.toHaveProperty("warning");
    const station = (x: object) => ({ format: GAUGE_FEED_FORMAT, station: "A", fetchedAt: INDEX.fetchedAt, now: { discharge: 1, level: null, at: "2027-01-01T19:45:00Z", percentile: 0.5 }, recent: [["2027-01-01T19:45:00Z", null, 1]], ownForecasts: { RIFFLE: { model: "RIFFLE", series: null, ...x } } });
    const run = async (x: object) => (await feedOf(null, { ...files, "A.json": station(x) }).feed.observations("A" as never))!.forecasts.RIFFLE;
    expect(await run({ dam, warning: { by: "2027-01-01" } })).toMatchObject({ dam, warning: { by: "2027-01-01" } });
    expect(await run({ dam, warning: { by: "2026-12-31" } })).not.toHaveProperty("warning");
    expect([await run({ dam: no }), await run({ dam: 7 })]).toEqual([undefined, undefined]);
  });
});
