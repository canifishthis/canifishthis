// T225 follow-up (owner 2026-10-28): the gauge feed's fixes over the Python, and the change-aware skip.
//   (c) index.json `forecastIssuedAt` written once, the newest run feed-wide
//   (d) the runs archive is append-only (per-run parts, day + month compaction), never a whole-month rewrite
//   (e) temp_history.json is private state (a legacy public copy is migrated, then removed)
//   change-aware: a station whose CSV answers 304 keeps its last answers (no parse / merge / station-file write)
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contentHash, newMeter, type Fetch } from "../src/io";
import { FORECAST_STATE, newestForecastIssue, oldestForecastIssue, OBS_FILE, OBS_WINDOW_MS, runGauges, STATION_CACHE } from "../src/gauges/publish";
import { appendRuns, RUNS_STATE } from "../src/gauges/skill";
import { dirStore, fixtureFetch, loadRecording, memStore, readStation } from "../parity/gauges/node";

const FIX = join(__dirname, "fixtures/gauges");

async function runOn(dir: string, fetch: Fetch, extra: Partial<Parameters<typeof runGauges>[0]> = {}) {
  const rec = loadRecording(FIX);
  const feed = dirStore(join(dir, "feed"));
  const priv = dirStore(join(dir, "priv"));
  const puts: string[] = [];
  const watched = { ...feed, put: async (k: string, b: string) => (puts.push(k), feed.put(k, b)) };
  const s = await runGauges({
    fetch, feed: watched, priv, now: new Date(rec.now), roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")),
    sleep: async () => {}, ...extra,
  });
  // (T1337) the station files are made into shards: `puts` names the shards written, and `<station>.json` for each file made
  return { s, feed, priv, puts: [...puts, ...s.stationFiles.map((st) => `${st}.json`)] };
}
function seeded(): string {
  const dir = mkdtempSync(join(tmpdir(), "gauges-robust-"));
  cpSync(join(FIX, "seed"), dir, { recursive: true });
  return dir;
}

describe("gauge feed fixes", () => {
  it("(c) forecastIssuedAt appears once and is the newest run feed-wide; (e) temp_history.json is private", async () => {
    const dir = seeded();
    const legacy = readFileSync(join(dir, "feed/temp_history.json"), "utf-8");
    const { feed, priv } = await runOn(dir, fixtureFetch(loadRecording(FIX)).fetch, { changeAware: false });
    const text = (await feed.get("index.json"))!;
    expect(text.match(/"forecastIssuedAt"/g)).toHaveLength(1);
    // the newest issue across every station file's forecast runs
    const idx = JSON.parse(text);
    const summary: Record<string, any> = {};
    for (const st of Object.keys(idx.stations)) summary[st] = JSON.parse((await readStation(feed, st))!).forecasts;
    expect(idx.forecastIssuedAt).toBe(newestForecastIssue(summary));
    // (T2106) and the oldest of the models in use, each by its own newest run
    expect(idx.forecastOldestAt).toBe(oldestForecastIssue(summary, Date.parse(idx.fetchedAt)));
    expect(Date.parse(idx.forecastOldestAt)).toBeLessThan(Date.parse(idx.forecastIssuedAt));
    expect(await feed.get("temp_history.json")).toBeNull();
    const hist = JSON.parse((await priv.get("temp_history.json"))!);
    const old = JSON.parse(legacy);
    for (const st of Object.keys(old)) for (const p of Object.keys(old[st])) expect(hist[st][p].slice(0, old[st][p].length)).toEqual(old[st][p].slice(-hist[st][p].length));
  });
});

describe("(T2106) the age of the forecasts is that of the oldest model in use", () => {
  const now = Date.parse("2026-12-29T01:00:00Z");
  const run = (issuedAt: string | null) => ({ issuedAt });
  const CLEVER = "2026-12-28T07:00:00-08:00", COFFEE = "2026-12-24T09:02:00-07:00", ELF = "2026-12-24T09:28:00-07:00";
  it("each model by its newest run, then the oldest of them; a model with no run is not asked", () => {
    expect(oldestForecastIssue({ a: { CLEVER: run(CLEVER), COFFEE: run(COFFEE) }, b: { ELF: run(ELF) } }, now)).toBe(COFFEE);
    // one gauge's old row does not make its model old
    expect(oldestForecastIssue({ a: { CLEVER: run("2026-12-20T07:00:00-08:00") }, b: { CLEVER: run(CLEVER) } }, now)).toBe(CLEVER);
    expect(oldestForecastIssue({ a: { CLEVER: run(CLEVER) } }, now)).toBe(CLEVER);
  });
  it("a flood model with no new run for over 14 days is out of season; the low-water model counts while it has a run", () => {
    const old = "2026-12-10T09:00:00-08:00";
    expect(oldestForecastIssue({ a: { CLEVER: run(old), COFFEE: run(COFFEE) } }, now)).toBe(COFFEE);
    expect(oldestForecastIssue({ a: { ELF: run(old), COFFEE: run(COFFEE) } }, now)).toBe(old);
    // nothing in season: the newest run there is, as `forecastIssuedAt`, never null beside a run
    expect(oldestForecastIssue({ a: { CLEVER: run(old), COFFEE: run("2026-12-01T09:00:00-08:00") } }, now)).toBe(old);
  });
  it("no run, or none with a time: null", () => {
    expect([oldestForecastIssue(null, now), oldestForecastIssue({}, now), oldestForecastIssue({ a: { ELF: run(null) } }, now)]).toEqual([null, null, null]);
  });
});

describe("(T315) obs.json: the run's newest rows, feed-wide", () => {
  it("every station written carries its station file's rows of the last OBS_WINDOW_MS, and no other", async () => {
    const dir = seeded();
    const rec = loadRecording(FIX);
    const { feed } = await runOn(dir, fixtureFetch(rec).fetch, { changeAware: false });
    const obs = JSON.parse((await feed.get(OBS_FILE))!);
    const idx = JSON.parse((await feed.get("index.json"))!);
    expect(obs.fetchedAt).toBe(idx.fetchedAt);
    const now = Date.parse(rec.now);
    const ids = Object.keys(obs.stations);
    expect(ids.length).toBeGreaterThan(0);
    for (const st of Object.keys(idx.stations)) {
      const file = JSON.parse((await readStation(feed, st))!);
      const want = (file.recent ?? []).filter((r: [string]) => now - Date.parse(r[0]) <= OBS_WINDOW_MS);
      expect(obs.stations[st] ?? []).toEqual(want);
    }
    // the delta is small: a few hundred bytes a station at most
    expect((await feed.get(OBS_FILE))!.length / Math.max(1, ids.length)).toBeLessThan(1_500);
  });
});

describe("(d) the runs archive is append-only", () => {
  const DAY = 86_400_000;
  const summaryAt = (now: number, issued: string): Record<string, any> => {
    const days = [0, 1, 2, 3].map((k) => new Date(now + k * DAY - 8 * 3600_000).toISOString().slice(0, 10));
    return { "08MF005": { CLEVER: { issuedAt: issued, series: { step: "1d", at: days, mid: [1, 2, 3, 4] } } } };
  };

  it("one small part per run, the dedupe from state, closed days and months compacted, Python's month bytes kept", async () => {
    const priv = memStore();
    const legacyLine = '{"at":"2026-10-01T00:00:00Z","days":{},"issuedAt":"2026-10-01T00:00:00Z","model":"X","observed":null,"scale":null,"station":"OLD"}\n';
    priv.data.set("runs/2026-10.jsonl", legacyLine); // the month file Python (or the port before) left behind
    const t1 = Date.parse("2026-10-30T20:00:00Z");
    const a = await appendRuns(priv, summaryAt(t1, "2026-10-30T19:00:00Z"), t1, new Map());
    expect(a.added).toBe(1);
    expect(a.file).toMatch(/^runs\/2026-10\/2026-10-30\/\d{6}\.jsonl$/);
    expect(priv.data.get("runs/2026-10.jsonl")).toBe(legacyLine); // never rewritten
    // the same run an hour later: nothing new, nothing written but the small state
    const b = await appendRuns(priv, summaryAt(t1 + 3600_000, "2026-10-30T19:00:00Z"), t1 + 3600_000, new Map());
    expect(b.added).toBe(0);
    expect([...priv.data.keys()].filter((k) => k.startsWith("runs/2026-10/"))).toHaveLength(1);
    // next day: yesterday's parts fold into a day object
    const t2 = t1 + DAY;
    const c = await appendRuns(priv, summaryAt(t2, "2026-10-31T19:00:00Z"), t2, new Map());
    expect(c.compactedDays).toBe(1);
    expect(priv.data.has("runs/2026-10/2026-10-30.jsonl")).toBe(true);
    // into November: October's days fold into runs/2026-10.jsonl after the legacy head, parts in key order
    const t3 = Date.parse("2026-11-02T20:00:00Z");
    const before = [...priv.data.keys()].filter((k) => k.startsWith("runs/2026-10/")).sort();
    const want = legacyLine + before.map((k) => priv.data.get(k)).join("");
    await appendRuns(priv, summaryAt(t3, "2026-11-02T19:00:00Z"), t3, new Map()); // closes Oct 31 (day) …
    const t4 = t3 + DAY;
    const d = await appendRuns(priv, summaryAt(t4, "2026-11-03T19:00:00Z"), t4, new Map()); // … and October
    expect(d.compactedMonths + (d.compactedDays ?? 0)).toBeGreaterThan(0);
    expect([...priv.data.keys()].filter((k) => k.startsWith("runs/2026-10/"))).toEqual([]);
    expect(priv.data.get("runs/2026-10.jsonl")).toBe(want);
    const state = JSON.parse(priv.data.get(RUNS_STATE)!);
    expect(state.last["OLD\u0000X"]).toEqual(["2026-10-01T00:00:00Z"]); // seeded from the legacy month once
  });
});

/** the recording with validators: ETag = content hash; If-None-Match on the same body → 304 */
function etagFetch(): { fetch: Fetch; conditional: () => number } {
  const base = fixtureFetch(loadRecording(FIX)).fetch;
  let cond = 0;
  const fetch: Fetch = async (url, init) => {
    const r = await base(url, init);
    if (!url.includes("_hourly_hydrometric.csv")) return r;
    const body = await r.text();
    const etag = `"${contentHash(body)}"`;
    const inm = new Headers(init?.headers).get("If-None-Match");
    if (inm) cond++;
    if (inm === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
    return new Response(body, { status: r.status, headers: { ETag: etag } });
  };
  return { fetch, conditional: () => cond };
}

describe("change-aware gauge runs", () => {
  const withEtags = etagFetch;

  it("a second run on the same CSVs keeps every answer, writes no station file for a 304 station", async () => {
    const dir = seeded();
    const f = withEtags();
    const first = await runOn(dir, f.fetch);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const m = newMeter();
    const second = await runOn(dir, f.fetch, { meter: m });
    const idx2 = JSON.parse((await second.feed.get("index.json"))!);
    expect(f.conditional()).toBeGreaterThan(0);
    expect(m.sourcesUnchanged).toBeGreaterThan(0);
    // the same clock: every station answered 304 and was skipped (a station with forecast runs is skipped only at the
    // same instant — its `ahead` is read at the minute — so on a real cadence it is always recomputed)
    const skipped = Object.keys(idx2.stations).filter((st) => !second.puts.includes(`${st}.json`));
    expect(skipped.length).toBe(m.sourcesUnchanged);
    expect(skipped.length).toBe(Object.keys(idx2.stations).length);
    // and the published answers are the same as a full recompute
    expect(idx2.stations).toEqual(idx1.stations);
    const full = await runOn(seeded(), fixtureFetch(loadRecording(FIX)).fetch, { changeAware: false });
    expect(JSON.parse((await full.feed.get("index.json"))!).stations).toEqual(idx2.stations);
  });

  it("an hour later the forecast stations are recomputed, the rest still skipped", async () => {
    const dir = seeded();
    const f = withEtags();
    const first = await runOn(dir, f.fetch);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const later = new Date(Date.parse(loadRecording(FIX).now) + 3600_000);
    const m = newMeter();
    const second = await runOn(dir, f.fetch, { meter: m, now: later });
    const withRuns = Object.keys(idx1.stations).filter((st) => idx1.stations[st].forecast);
    expect(withRuns.length).toBeGreaterThan(0);
    for (const st of withRuns) expect(second.puts).toContain(`${st}.json`);
    expect(m.sourcesUnchanged).toBe(Object.keys(idx1.stations).length - second.puts.filter((k) => /^\w+\.json$/.test(k) && k !== "index.json" && k !== OBS_FILE).length);
  });
});

// T633 item 7: the reuse key named clim.json by its `release`, so a clim rebuilt on the SAME HYDAT (the datum-shift cut of
// 2026-11-11) was not re-ranked for a station whose CSV answered 304 until the UTC day turned
describe("(T633 item 7) a station's reuse key names its envelope and rating by content", () => {
  it("clim.json rebuilt on the same release: the changed station is recomputed on a 304, the others still skipped", async () => {
    const dir = seeded();
    const f = etagFetch();
    const first = await runOn(dir, f.fetch);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const climPath = join(dir, "feed/clim.json");
    const clim = JSON.parse(readFileSync(climPath, "utf-8"));
    const noRuns = Object.keys(idx1.stations).filter((x) => !idx1.stations[x].forecast);
    const st = noRuns.find((x) => clim.stations[x] && idx1.stations[x].percentile !== null)!;
    expect(st).toBeTruthy();
    // the same HYDAT release, another envelope for ONE station: every number of its bands doubled
    const twice = (v: unknown): unknown => (typeof v === "number" ? v * 2 : Array.isArray(v) ? v.map(twice) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, twice(x)])) : v);
    const next = { ...clim, stations: { ...clim.stations, [st]: twice(clim.stations[st]) } };
    expect(next.release).toBe(clim.release);
    writeFileSync(climPath, JSON.stringify(next));
    const m = newMeter();
    const second = await runOn(dir, f.fetch, { meter: m });
    const idx2 = JSON.parse((await second.feed.get("index.json"))!);
    const rewritten = Object.keys(idx2.stations).filter((x) => second.puts.includes(`${x}.json`));
    expect(rewritten).toEqual([st]);                                       // asked without validators, recomputed
    expect(m.sourcesUnchanged).toBe(Object.keys(idx2.stations).length - 1);
    expect(idx2.stations[st].percentile).not.toBe(idx1.stations[st].percentile);
    for (const x of Object.keys(idx2.stations)) if (x !== st) expect(idx2.stations[x]).toEqual(idx1.stations[x]);
    // and it is what a full recompute on the new clim gives
    const fullDir = seeded();
    writeFileSync(join(fullDir, "feed/clim.json"), JSON.stringify(next));
    const full = await runOn(fullDir, fixtureFetch(loadRecording(FIX)).fetch, { changeAware: false });
    expect(JSON.parse((await full.feed.get("index.json"))!).stations[st]).toEqual(idx2.stations[st]);
  });
});

// T633 item 8: ECCC writes the day's first daily CSV at about 02:18 UTC; before it every daily file answers 404 and was
// counted as a failed source (8 or 9 a run, every night: "degraded" on /status)
describe("(T633 item 8) the daily refill is not asked before ECCC's daily files exist", () => {
  const at = (iso: string) => {
    const rec = loadRecording(FIX);
    const base = fixtureFetch(rec).fetch;
    const daily: string[] = [];
    const fetch: Fetch = async (url, init) => { if (url.includes("/daily/")) daily.push(url); return base(url, init); };
    return { fetch, daily, now: new Date(iso) };
  };
  it("the recording's hour (22:47 UTC) asks for the stations with a gap", async () => {
    const t = at(loadRecording(FIX).now);
    const { s } = await runOn(seeded(), t.fetch, { now: t.now });
    expect(t.daily.length).toBeGreaterThan(0);
    expect(s.archive).toEqual({ asked: t.daily.length, filled: expect.any(Number) });
  });
  it("01:30 UTC: no daily file is asked for; the gaps are counted as deferred and said in the log", async () => {
    const t = at("2026-10-29T01:30:00Z");
    const logs: string[] = [];
    const { s } = await runOn(seeded(), t.fetch, { now: t.now, log: (x) => logs.push(x) });
    expect(t.daily).toEqual([]);
    expect(s.archive.asked).toBe(0);
    expect(s.archive.deferred).toBeGreaterThan(0);
    expect(logs.filter((l) => l.includes("NOT refilled"))).toEqual([
      `  daily    ${s.archive.deferred} station record(s) with a gap NOT refilled this run: ECCC's daily files are absent until about 02:30 UTC; asked again from 03:00 UTC`]);
  });
  it("03:05 UTC: asked again (the gap was kept, not forgotten)", async () => {
    const dir = seeded();
    const early = at("2026-10-29T01:30:00Z");
    const first = await runOn(dir, early.fetch, { now: early.now, changeAware: false });
    const t = at("2026-10-29T03:05:00Z");
    const { s } = await runOn(dir, t.fetch, { now: t.now, changeAware: false });
    expect(t.daily.length).toBe(first.s.archive.deferred);
    expect(s.archive.deferred).toBeUndefined();
  });
});

describe("forecast reuse: only a new issuance recomputes forecasts", () => {
  /** the recording + the three forecast layers' metadata (`dataLastEditDate`), which the test can move */
  function withLayers(edit: { v: number }): Fetch {
    const base = fixtureFetch(loadRecording(FIX)).fetch;
    return async (url, init) => {
      if (/FeatureServer\/0\?f=json$/.test(url)) return new Response(JSON.stringify({ editingInfo: { dataLastEditDate: edit.v } }));
      return base(url, init);
    };
  }
  /** the river rose to so many times its flow since: every flow of the newest CSVs, times that */
  const risenBy = (layers: Fetch, times: number): Fetch => async (url, init) => {
    const r = await layers(url, init);
    if (!/_hourly_hydrometric\.csv$/.test(url) || r.status !== 200) return r;
    const text = (await r.text()).split("\n").map((l, i) => {
      const c = l.split(",");
      if (i && c[6]) c[6] = String(Number(c[6]) * times);
      return c.join(",");
    }).join("\n");
    return new Response(text);
  };
  const later = (h: number) => new Date(Date.parse(loadRecording(FIX).now) + h * 3600_000);

  it("same layer edit dates, same day: forecast output reused verbatim, observations still published", async () => {
    const dir = seeded();
    const edit = { v: 1 };
    const first = await runOn(dir, withLayers(edit));
    expect(first.s.forecastReused).toBe(false);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const withRuns = Object.keys(idx1.stations).filter((st) => idx1.stations[st].forecast);
    const file1 = Object.fromEntries(await Promise.all(withRuns.map(async (st) => [st, JSON.parse((await readStation(first.feed, st))!)])));
    const second = await runOn(dir, withLayers(edit), { now: later(1) });
    expect(second.s.forecastReused).toBe(true);
    const idx2 = JSON.parse((await second.feed.get("index.json"))!);
    // (T1685) a run scaled by the gauge's own reading (COFFEE) is computed again: its ranks follow the river (the test below)
    const scaled = withRuns.filter((st) => file1[st].forecasts.COFFEE);
    expect(scaled.length).toBeLessThan(withRuns.length);
    for (const st of withRuns.filter((s) => !scaled.includes(s))) {
      for (const k of ["forecast", "ahead", "aheadDays", "change"]) expect(idx2.stations[st][k], `${st}.${k}`).toEqual(idx1.stations[st][k]);
      const f2 = JSON.parse((await readStation(second.feed, st))!);
      expect(f2.forecasts).toEqual(file1[st].forecasts);
      expect(f2.change).toEqual(file1[st].change);
      expect(f2.fetchedAt).not.toBe(file1[st].fetchedAt); // the file itself was republished with this run's observations
    }
    expect(idx2.forecastIssuedAt).toBe(idx1.forecastIssuedAt);
  });

  it("(T1685) a COFFEE run's days follow the gauge's own reading on a reuse run", async () => {
    const dir = seeded();
    const base = withLayers({ v: 1 });
    // no water temperature: some of these rivers are at the freezing point, and risen 4 times they would be in ice, with no days ahead (T1845)
    const layers: Fetch = async (url, init) => (url.includes("wateroffice") ? new Response("") : base(url, init));
    const first = await runOn(dir, layers);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const second = await runOn(dir, risenBy(layers, 4), { now: later(1) });
    expect(second.s.forecastReused).toBe(true);
    const idx2 = JSON.parse((await second.feed.get("index.json"))!);
    const said = (idx: any) => Object.entries<any>(idx.stations).flatMap(([st, s]) =>
      Object.entries<any>(s.ahead ?? {}).filter(([, a]) => String(a.model).includes("COFFEE") && a.discharge < 0.6).map(([n, a]) => [st, n, a.discharge] as const));
    const before = said(idx1);
    expect(before.length).toBeGreaterThan(0);
    for (const [st, n, p] of before) expect(idx2.stations[st].ahead[n].discharge, `${st} day ${n}`).toBeGreaterThan(p);
  });

  it("(T2113) a silent gauge whose file holds the current forecast already is not asked for it again and again", async () => {
    const dir = seeded(), edit = { v: 1 }, st = "08MH002", asked: string[] = [];
    await runOn(dir, withLayers(edit));
    edit.v = 2;   // the Centre touched its layer; this gauge's run is the same one
    const down: Fetch = async (url, init) => {
      if (url.includes(st) && /bcrfc/.test(url)) asked.push(url);
      return url.includes(st) && url.includes("/hourly/") ? new Response("no", { status: 503 }) : withLayers(edit)(url, init);
    };
    const reused = [];
    for (const h of [1, 2, 3]) reused.push((await runOn(dir, down, { now: later(h) })).s.forecastReused);
    expect([reused, asked]).toEqual([[false, true, true], []]);
  });
  it("(T2113) the whole run: where COFFEE's change can't be told, tomorrow is no lower than the river now and has no arrow", async () => {
    let seen = 0;
    for (const low of [0.1, 0.2, 0.3, 0.4, 0.5]) {
      const river = risenBy(withLayers({ v: 1 }), low);
      const { feed } = await runOn(seeded(), async (url, init) => (/clever/i.test(url) ? new Response("no", { status: 404 }) : river(url, init)));   // COFFEE alone
      const idx = JSON.parse((await feed.get("index.json"))!);
      for (const [st, s] of Object.entries<any>(idx.stations)) {
        const next = s.ahead?.["1"];
        if (!s.changeUnknown || next?.model !== "COFFEE") continue;
        seen++;
        expect([st, next.move, next.discharge >= s.discharge - 0.02, s.aheadDays.discharge[0] >= s.discharge - 0.02]).toEqual([st, undefined, true, true]);   // 0.02: the same flow, a day on
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
  it("(T2113) a gauge that had yesterday's forecast and does not answer in the run that reads the new one has the new one at the next run", async () => {
    const dir = seeded(), edit = { v: 1 }, st = "08MH002";
    // yesterday's file: the same forecasts with an older issue time
    const older: Fetch = async (url, init) => {
      const r = await withLayers(edit)(url, init);
      return /FeatureServer\/0\/query/.test(url) && r.ok ? new Response((await r.text()).replace(/("Issued_at": ?"[^"]*2026-10-)28/g, (_m, d) => `${d}27`)) : r;
    };
    const first = await runOn(dir, older);
    const file = async (feed: any) => JSON.parse((await readStation(feed, st))!);
    const was = (await file(first.feed)).forecasts.COFFEE;
    expect(was.series).toBeTruthy();
    edit.v = 2;
    const down: Fetch = async (url, init) => (url.includes(st) && url.includes("/hourly/") ? new Response("no", { status: 503 }) : withLayers(edit)(url, init));
    const second = await runOn(dir, down, { now: later(1) });
    expect([second.s.forecastReused, (await file(second.feed)).forecasts.COFFEE.issuedAt]).toEqual([false, was.issuedAt]);
    const third = await runOn(dir, withLayers(edit), { now: later(2) });
    expect(third.s.forecastReused).toBe(true);
    const entry = JSON.parse((await third.feed.get("index.json"))!).stations[st], now = (await file(third.feed)).forecasts.COFFEE;
    expect([entry.forecast, entry.floodLate, now.issuedAt !== was.issuedAt, !!now.series]).toEqual([true, undefined, true, true]);
  });

  it("(T1853) a gauge silent for over six hours has no days from the forecast put on its reading; the other forecast's days stay, and both are back when it reports", async () => {
    const dir = seeded(), edit = { v: 1 };
    const base = withLayers(edit);
    // the CSV answers 304 while nobody wrote a new row
    const fetch: Fetch = async (url, init) => {
      const r = await base(url, init);
      if (!url.includes("_hourly_hydrometric.csv") || !r.ok) return r;
      const body = await r.text(), etag = `"${contentHash(body)}"`;
      return (init?.headers as Record<string, string> | undefined)?.["If-None-Match"] === etag ? new Response(null, { status: 304, headers: { ETag: etag } }) : new Response(body, { headers: { ETag: etag } });
    };
    const models = async (h: number) => {
      const { feed } = await runOn(dir, fetch, { now: later(h) });
      const idx = JSON.parse((await feed.get("index.json"))!);
      return Object.fromEntries(on.map((st) => [st, [...new Set(Object.values<any>(idx.stations[st].ahead ?? {}).map((d) => String(d.model)))]]));
    };
    let on: string[] = [];
    const first = await runOn(dir, fetch);
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    on = Object.keys(idx1.stations).filter((st) => Object.values<any>(idx1.stations[st].ahead ?? {}).some((d) => d.model === "CLEVER+COFFEE"));
    expect(on.length).toBeGreaterThan(0);
    const silent = await models(8);
    for (const st of on) expect(silent[st], st).toEqual(["CLEVER"]);
    const again = await runOn(dir, risenBy(fetch, 1), { now: later(1) });
    const idx3 = JSON.parse((await again.feed.get("index.json"))!);
    for (const st of on) expect(Object.values<any>(idx3.stations[st].ahead).map((d) => d.model), st).toContain("CLEVER+COFFEE");
  });

  it("(T1841) a river that moved away from its forecast is marked on a reuse run too, in the index and in its file", async () => {
    const dir = seeded();
    const edit = { v: 1 };
    const first = await runOn(dir, withLayers(edit));
    const idx1 = JSON.parse((await first.feed.get("index.json"))!);
    const alone = Object.keys(idx1.stations).filter((st) => { const c = idx1.stations[st].change; return c && !c.models.includes("COFFEE") && !c.far && idx1.stations[st].reports.includes("discharge"); });
    expect(alone.length).toBeGreaterThan(0);
    const run = async (h: number, times: number) => {
      const out = await runOn(dir, risenBy(withLayers(edit), times), { now: later(h) });
      expect(out.s.forecastReused).toBe(true);
      const idx = JSON.parse((await out.feed.get("index.json"))!);
      return Promise.all(alone.map(async (st) => [Object.values(idx.stations[st].ahead ?? {}).filter((d: any) => String(d.model).split("+").every((m) => idx.stations[st].change.models.includes(m))).every((d: any) => (d.far ?? null) === ("discharge" in d ? idx.stations[st].change.far ?? null : null)), idx.stations[st].change.far ?? null, JSON.parse((await readStation(out.feed, st))!).change.far ?? null]));
    };
    expect(await run(1, 4)).toEqual(alone.map(() => [true, true, true]));
    expect(await run(2, 1)).toEqual(alone.map(() => [true, null, null]));   // and back
  });

  /** the layers, where a CSV nobody wrote a row into answers 304; `warm`: no water temperature is served, so nothing is ice.
   *  (The recording holds one answer of the temperature service, under the address of its own hour.) */
  const with304 = (layers: Fetch, warm: () => boolean = () => false): Fetch => {
    const asked = new Map<string, string>();
    return async (url, init) => {
      const key = url.replace(/(start|end)_date=[^&]*/g, "");
      if (!asked.has(key)) asked.set(key, url);
      if (url.includes("wateroffice") && warm()) return new Response("");
      const r = await layers(url.includes("wateroffice") ? asked.get(key)! : url, init);
      if (!url.includes("_hourly_hydrometric.csv") || !r.ok) return r;
      const body = await r.text(), etag = `"${contentHash(body)}"`;
      return new Headers(init?.headers).get("If-None-Match") === etag ? new Response(null, { status: 304, headers: { ETag: etag } }) : new Response(body, { headers: { ETag: etag } });
    };
  };
  /** every station of a run: its index entry, and the change and place its own file says */
  const told = async (feed: Awaited<ReturnType<typeof runOn>>["feed"]) => {
    const { stations } = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, any> };
    return Object.fromEntries(await Promise.all(Object.keys(stations).map(async (st) => {
      const f = JSON.parse((await readStation(feed, st))!);
      return [st, { entry: stations[st], percentile: f.now.percentile, ice: f.now.ice, change: f.change, forecasts: f.forecasts }] as const;
    })));
  };

  /** the change's ranks: which of its days have one, and whether the index's has */
  const ranks = (s: Record<string, any>) => [s.entry.change, s.change?.peak, s.change?.trough].map((e) => e && "percentile" in e);
  it.each([["six times the flow", 1, 6], ["eight hours silent", 8, 1]])(
    "(T1853) a run that reuses says what a run with no memory says: %s", async (_name, hours, times) => {
      const dir = seeded(), fetch = with304(withLayers({ v: 1 }), () => true);
      await runOn(dir, fetch);
      const none = mkdtempSync(join(tmpdir(), "gauges-fresh-"));
      cpSync(dir, none, { recursive: true });
      for (const f of [STATION_CACHE, FORECAST_STATE]) rmSync(join(none, "priv", f));
      const next = times === 1 ? fetch : risenBy(fetch, times), now = later(hours);
      const reused = await runOn(dir, next, { now }), fresh = await runOn(none, next, { now });
      expect([reused.s.forecastReused, fresh.s.forecastReused]).toEqual([true, false]);
      const got = await told(reused.feed), want = await told(fresh.feed);
      expect(Object.keys(want).length).toBeGreaterThan(5);
      // hours later the forecast's own start has moved a little too, so there the ranks that are said are compared, not each number
      for (const st of Object.keys(want)) expect(hours === 1 ? got[st] : ranks(got[st]!), st).toEqual(hours === 1 ? want[st] : ranks(want[st]!));
    });

  it("(T1853) a silent gauge whose one forecast is put on its reading has no days, and is not said to have no past years", async () => {
    const layers = withLayers({ v: 1 });
    const alone: Fetch = async (url, init) => (/(CLM_MapHub_forecast|MapHub_ELF_Forecast)\/.*query/.test(url) ? new Response(JSON.stringify({ features: [] })) : layers(url, init));
    const dir = seeded(), fetch = with304(alone, () => true);
    const before = await told((await runOn(dir, fetch)).feed);
    const only = Object.keys(before).filter((st) => { const d = Object.values<any>(before[st]!.entry.ahead ?? {}); return d.length > 0 && d.every((x) => x.model === "COFFEE"); });
    expect(only.length).toBeGreaterThan(0);
    const after = await told((await runOn(dir, fetch, { now: later(8) })).feed);
    for (const st of only) expect(after[st]!.entry.ahead, st).toEqual({});
  });

  // MUTATION: `withoutFlowOf` or `offReading` not asked for -> the second gauge keeps CLEVER's days, worked out from a flow of long ago
  it("(T1903) a gauge that still sends its level and no flow: its flood forecast stays for some days, and goes when no flow came for long", async () => {
    const layers = withLayers({ v: 1 });
    const noFlow: Fetch = async (url, init) => {
      const r = await layers(url, init);
      if (!url.includes("_hourly_hydrometric.csv") || !r.ok) return r;
      return new Response((await r.text()).split("\n").map((l, i) => (i === 0 || !l ? l : l.split(",").map((c, k) => (k === 6 ? "" : c)).join(","))).join("\n"));
    };
    const dir = seeded();
    const before = await told((await runOn(dir, layers)).feed);
    const on = Object.keys(before).filter((st) => before[st]!.entry.reports.length === 2 && Object.values<any>(before[st]!.entry.ahead ?? {}).some((d) => String(d.model).includes("CLEVER")));
    expect(on.length).toBeGreaterThan(0);
    const models = (s: any) => [...new Set(Object.values<any>(s.entry.ahead ?? {}).filter((d) => "discharge" in d).map((d) => String(d.model)))];
    const soon = await told((await runOn(dir, noFlow, { now: later(1) })).feed);
    for (const st of on) expect(models(soon[st]), st).toContain("CLEVER");
    // MUTATION: `cprev.old` not compared -> the reused answer stands, though the reason for it is gone
    const cache = JSON.parse(readFileSync(join(dir, "priv", STATION_CACHE), "utf-8"));
    for (const st of on) Object.assign(cache.st[st], { old: ["CLEVER"], base: { ...cache.st[st].base, ahead: {} } });
    writeFileSync(join(dir, "priv", STATION_CACHE), JSON.stringify(cache));
    const back = await told((await runOn(dir, risenBy(noFlow, 1), { now: later(2) })).feed);
    for (const st of on) expect(models(back[st]), st).toContain("CLEVER");
    // the same gauges with no record at all of a flow: the feed is new, and knows no last flow
    const none = mkdtempSync(join(tmpdir(), "gauges-no-flow-"));
    cpSync(join(dir, "priv"), join(none, "priv"), { recursive: true });
    cpSync(join(FIX, "seed/feed/clim.json"), join(none, "feed/clim.json"));
    for (const f of [STATION_CACHE, FORECAST_STATE]) rmSync(join(none, "priv", f));
    const late = await told((await runOn(none, noFlow, { now: later(1) })).feed);
    for (const st of on) expect([models(late[st]), late[st]!.entry.aheadDays?.model.filter((m: string | null) => m?.includes("CLEVER")) ?? [], late[st]!.entry.change && "percentile" in late[st]!.entry.change], st).toEqual([[], [], false]);
    // its last file still knows the flow of July, far from the forecast (the Fraser at Mission): no flow ahead from it either (T2117), though the station cache went with a deploy in January
    const files = mkdtempSync(join(tmpdir(), "gauges-july-"));
    for (const f of ["priv/temp_history.json", "feed/clim.json"]) cpSync(join(none, f), join(files, f));
    for (const st of on) writeFileSync(join(files, "feed", `${st}.json`), JSON.stringify({ daily: [], lastFlow: ["2026-07-06", 99999] }));
    const july = await runOn(files, noFlow, { now: later(1) });
    const kept = await told(july.feed);
    for (const st of on) expect([models(kept[st]).includes("CLEVER"), JSON.parse((await readStation(july.feed, st))!).lastFlow], st).toEqual([false, ["2026-07-06", 99999]]);
  });

  // MUTATION: `offStepModels` asked with the rank of an old reading -> a gauge silent since the morning says its forecast is far from a reading nobody sees
  it("(T2117) a reading too old to compare with marks no forecast as unsure", async () => {
    const layers = withLayers({ v: 1 }), marked = async (scale: number, hours: number) => {
      const lower: Fetch = async (url, init) => {
        const r = await layers(url, init);
        if (!url.includes("_hourly_hydrometric.csv") || !r.ok) return r;
        return new Response((await r.text()).split("\n").map((l, i) => (i === 0 || !l ? l : l.split(",").map((c, k) => (k === 6 && c ? String(Number(c) * scale) : c)).join(","))).join("\n"));
      };
      const all = await told((await runOn(seeded(), lower, { now: later(hours) })).feed);
      return Object.keys(all).filter((st) => all[st]!.entry.ahead?.["1"]?.far);
    };
    const fresh = await marked(0.72, 0), old = await marked(0.72, 10);
    expect(fresh.length).toBeGreaterThan(0);
    expect(old).toEqual([]);
  });

  it("(T1904) a gauge with a level record alone has no days ahead by ELF, and is not said to have no past years", async () => {
    const all = await told((await runOn(seeded(), withLayers({ v: 1 }))).feed);
    const { stations } = JSON.parse(readFileSync(join(FIX, "seed/feed/clim.json"), "utf-8")) as { stations: Record<string, object> };
    const only = Object.keys(all).filter((st) => all[st]!.entry.forecast && stations[st] && !("discharge" in stations[st]!));
    expect(only.length).toBeGreaterThan(0);
    for (const st of only) expect(all[st]!.entry.ahead, st).toEqual({});
  });

  it("(T1845) ice that comes or goes while the CSV is the same is in the station's file one run later", async () => {
    let warm = true, thaw = false;
    const base = with304(risenBy(withLayers({ v: 1 }), 20), () => warm), dir = seeded();
    const fetch: Fetch = async (url, init) => {
      const r = await base(url, init);                                  // thaw: the same rows, each at 4 °C
      return thaw && url.includes("wateroffice") ? new Response((await r.text()).split("\n").map((l, i) => (i && l ? l.split(",").map((c, k) => (k === 3 ? "4" : c)).join(",") : l)).join("\n")) : r;
    };
    const at = async (minutes: number) => told((await runOn(dir, fetch, { now: later(minutes / 60) })).feed);
    const first = await at(0);
    await at(5);                                                        // the first run that reuses: from here on a CSV that is the same is a 304
    warm = false;
    const marked = Object.entries(await at(10)).filter(([, s]) => s.entry.ice).map(([st]) => st);
    expect(marked.length).toBeGreaterThan(0);
    const kept = await told(dirStore(join(dir, "feed")) as never);
    expect(marked.filter((st) => kept[st]!.ice)).toEqual([]);           // the index says it at once, the file does not yet
    const iced = await at(20);
    for (const st of marked) expect([first[st]!.ice, iced[st]!.entry.percentile, iced[st]!.percentile, iced[st]!.ice], st).toEqual([undefined, null, null, true]);
    const ends = marked.flatMap((st) => [iced[st]!.change?.peak, iced[st]!.change?.trough]).filter(Boolean);
    expect(ends.filter((e) => "percentile" in e)).toEqual([]);
    // (T2085) with no temperature for longer than a day the mark stays, in the file too: nothing says that the ice is gone
    warm = true;
    const index = JSON.parse(readFileSync(join(dir, "feed/index.json"), "utf-8"));
    for (const st of marked) if (index.stations[st].iceAt) index.stations[st].iceAt = "2026-10-01T00:00:00Z";
    writeFileSync(join(dir, "feed/index.json"), JSON.stringify(index));
    const silent = await at(25);
    for (const st of marked) expect([silent[st]!.entry.ice, silent[st]!.percentile], st).toEqual([true, null]);
    [warm, thaw] = [false, true];                                       // measured warmer: the mark ends
    await at(30);
    const thawed = await at(40);
    for (const st of marked) expect([thawed[st]!.entry.ice, thawed[st]!.percentile, ranks(thawed[st]!)], st).toEqual([undefined, first[st]!.percentile, ranks(first[st]!)]);
  });

  // MUTATION: `nearOf` not handed to `iceGate` -> the Akie, which sends no water temperature, is "Far higher than normal" between two iced rivers
  it("(T2085) a gauge that sends no water temperature is in ice with the gauges around it, in the index, its file and the alerts' rows", async () => {
    const dir = seeded(), layers = risenBy(withLayers({ v: 1 }), 20), warmer: Fetch = async (url, init) => {
      const r = await layers(url, init);
      return url.includes("wateroffice") ? new Response((await r.text()).replace(/,5,-?[\d.]+,/g, ",5,4,")) : r;
    };
    const run = async (fetch: Fetch) => {
      const { feed } = await runOn(dir, fetch), said = await told(feed), obs = JSON.parse((await feed.get(OBS_FILE))!);
      const all = Object.keys(said).filter((st) => said[st]!.entry.ice).sort();
      expect(obs.ice).toEqual(all.filter((st) => st in obs.stations));   // the alert check and the index say the same
      return { said, all, alerts: obs.ice as string[] };
    };
    const cold = await run(layers), akie = cold.said["07EA007"]!;
    expect([akie.entry.temperatureC, akie.entry.ice, akie.entry.percentile, akie.ice, "iceAt" in akie.entry]).toEqual([undefined, true, null, true, false]);
    expect(cold.alerts).toContain("07EA007");
    // no temperature of its own and no iced neighbours: a lake, a mild coast, a creek with nobody near
    const silent = Object.keys(cold.said).filter((st) => cold.said[st]!.entry.temperatureC === undefined);
    expect([silent.length > 5, silent.filter((st) => cold.said[st]!.entry.ice)]).toEqual([true, ["07EA007"]]);
    const warm = await run(warmer);
    expect([warm.said["07EA007"]!.entry.ice, warm.said["07EA007"]!.entry.percentile! > 0.75, warm.all]).toEqual([undefined, true, []]);
  });

  // MUTATION: `told` not handed to `iceGate` -> a gauge that Water Survey marks as iced keeps its rank, and the alerts take its flow for the river's
  it("(T2201) a gauge that Water Survey marks as iced is in ice whatever its rank, in the index, its file and the alerts' rows, also in a run it does not answer", async () => {
    const dir = seeded(), base = withLayers({ v: 1 });
    let mode: "ice" | "down" | "open" | "silent" = "open";
    let temps = "";
    const asked: string[] = [], fetch: Fetch = async (url, init) => {
      if (url.includes("parameters%5B%5D=5&")) return new Response(temps ||= await (await base(url, init)).text()); // the recording has the first run's hours alone
      if (!url.includes("parameters%5B%5D=47")) return base(url, init);
      asked.push(mode);
      if (mode === "down") return new Response("", { status: 503 });
      const at = new Date(Date.parse(JSON.parse(readFileSync(join(dir, "feed/index.json"), "utf-8")).fetchedAt)).toISOString();
      return new Response(`ID,Date,Parameter,Value,Qualifier,Symbol,Approval,Grade,Qualifiers\n${mode === "silent" ? "none" : st},${at},47,5,,,Provisional,${mode === "ice" ? 10 : ""},\n`);
    };
    const run = async (m: typeof mode, minutes: number) => { mode = m; const { feed } = await runOn(dir, fetch, { now: later(minutes / 60) }); return { said: await told(feed), obs: JSON.parse((await feed.get(OBS_FILE))!) }; };
    let st = "none";
    const first = await run("down", 0);
    st = Object.keys(first.said).find((id) => id in first.obs.stations && first.said[id]!.entry.temperatureC === undefined && first.said[id]!.entry.percentile < 0.7 && !first.said[id]!.entry.ice)!;
    for (const [m, minutes] of [["ice", 5], ["down", 10]] as const) {
      const { said, obs } = await run(m, minutes);
      expect([said[st]!.entry.ice, said[st]!.entry.percentile, obs.ice.includes(st)], m).toEqual([true, null, true]);
    }
    expect((await run("down", 15)).said[st]!.ice).toBe(true);
    // MUTATION: the mark forgotten with a gap in the flow, or by a run that writes no index -> the gauge stays in ice when Water Survey has taken it back
    await run("silent", 16);
    mode = "open";
    await runOn(dir, fetch, { now: later(18 / 60), limit: 5 });
    const free = (await run("open", 20)).said[st]!.entry;                 // Water Survey takes it back
    expect([free.ice, free.percentile]).toEqual([undefined, first.said[st]!.entry.percentile]);
    expect(asked).toContain("down");
  });

  // MUTATION: the history's undated samples asked -> last winter's 4 °C speaks for a thermometer that died since, and the ice reads as high water
  it("(T2128) a silent thermometer's own warm water counts for five days, not for a year", async () => {
    const iceWith = async (last: unknown, hist?: number) => {
      const dir = seeded(), at = join(dir, "feed/temp_history.json");
      if (last) writeFileSync(join(dir, "priv/temp_last.json"), JSON.stringify(last));
      if (hist !== undefined) {
        const h = JSON.parse(readFileSync(at, "utf-8")) as Record<string, Record<string, number[]>>;
        h["07EA007"] = Object.fromEntries(Array.from({ length: 73 }, (_, i) => [String(i), [hist]]));
        writeFileSync(at, JSON.stringify(h));
      }
      return (await told((await runOn(dir, risenBy(withLayers({ v: 1 }), 20))).feed))["07EA007"]!.entry.ice;
    };
    const ago = (days: number) => ({ "07EA007": [later(-24 * days).toISOString(), 4] });
    expect([await iceWith(ago(1)), await iceWith(ago(9)), await iceWith(ago(9), 4), await iceWith(null, 4)]).toEqual([undefined, true, true, undefined]);
  });

  // MUTATION: `temps` = what this run read alone -> a run Water Office answers with HTTP 522 takes every temperature out of the index
  it("(T2153) a run Water Office sends no temperature to keeps each gauge's last one, with its own time, for six hours", async () => {
    let answer: (() => Response) | null = null;
    const base = withLayers({ v: 1 }), fetch: Fetch = async (url, init) => (answer && url.includes("wateroffice") ? answer() : base(url, init));
    const dir = seeded();
    const run = async (hours: number) => {
      const { s, feed, priv } = await runOn(dir, fetch, { now: later(hours) });
      const { stations } = JSON.parse((await feed.get("index.json"))!) as { stations: Record<string, any> };
      const said = Object.fromEntries(Object.entries(stations).filter(([, e]) => "temperatureC" in e).map(([st, e]) => [st, [e.temperatureAt, e.temperatureC, e.temperatureBand]]));
      return { said, sent: s.temperatures, hist: await priv.get("temp_history.json") };
    };
    const first = await run(0), n = Object.keys(first.said).length;
    expect(n).toBeGreaterThan(5);
    expect(first.sent).toMatchObject({ read: n, kept: 0 });
    for (const [hours, how] of [[0.5, () => new Response("", { status: 522 })], [1, () => new Response("")], [1.5, () => new Response(" ID,Date,Parameter/Paramètre,Value/Valeur\n")]] as const) {
      answer = how;
      const next = await run(hours);
      expect(next.said, String(hours)).toEqual(first.said);
      expect(next.sent, String(hours)).toEqual({ read: 0, kept: n, known: n });
      expect(next.hist, "a kept temperature is no second sample").toBe(first.hist);
    }
    const old = await run(7);
    expect([old.said, old.sent]).toEqual([{}, { read: 0, kept: 0, known: n }]);
  });
  it("(T2153) the history's undated samples, which stand in on the first run, are never shown as a reading", async () => {
    const dir = seeded(), base = withLayers({ v: 1 });
    for (const hours of [0, 0.5]) {
      const { s, feed } = await runOn(dir, async (url, init) => (url.includes("wateroffice") ? new Response("") : base(url, init)), { now: later(hours) });
      expect(s.temperatures.known).toBeGreaterThan(0);
      expect((await feed.get("index.json"))!).not.toContain("temperatureC");
    }
  });

  it("(T1850) the tide's average stays in obs.json, for the alerts, through a run whose CSVs are the same", async () => {
    const dir = seeded(), clim = join(dir, "feed/clim.json");
    writeFileSync(clim, JSON.stringify({ ...JSON.parse(readFileSync(clim, "utf-8")), tidal: ["07EA004"] }));
    const fetch = with304(withLayers({ v: 1 }), () => true);
    const tidal = async (h: number) => {
      const { feed, s } = await runOn(dir, fetch, { now: later(h) });
      return [JSON.parse((await feed.get(OBS_FILE))!).tidal, s.stationFiles.includes("07EA004")];
    };
    const [first, made] = await tidal(0);
    expect([Object.keys(first), typeof first["07EA004"], made]).toEqual([["07EA004"], "number", true]);
    await tidal(0.1);
    expect(await tidal(0.2)).toEqual([first, false]);
  });

  it("a moved layer edit date recomputes", async () => {
    const dir = seeded();
    const edit = { v: 1 };
    await runOn(dir, withLayers(edit));
    edit.v = 2;
    const second = await runOn(dir, withLayers(edit), { now: later(1) });
    expect(second.s.forecastReused).toBe(false);
  });

  it("an unreadable layer never reuses", async () => {
    const dir = seeded();
    await runOn(dir, withLayers({ v: 1 }));
    const second = await runOn(dir, fixtureFetch(loadRecording(FIX)).fetch, { now: later(1) });
    expect(second.s.forecastReused).toBe(false);
  });
});

describe("HYDAT listing: asked once a day", () => {
  it("a second run within the day reuses the last answer (and its notice stands)", async () => {
    const dir = seeded();
    let asked = 0;
    const base = fixtureFetch(loadRecording(FIX)).fetch;
    const fetch: Fetch = async (url, init) => {
      if (url === "https://collaboration.cmc.ec.gc.ca/cmc/hydrometrics/www/") asked++;
      return base(url, init);
    };
    const a = await runOn(dir, fetch);
    const b = await runOn(dir, fetch, { now: new Date(Date.parse(loadRecording(FIX).now) + 3600_000) });
    expect(asked).toBe(1);
    expect(b.s.latest).toBe(a.s.latest);
    expect(b.s.maintenance.map((n) => n.kind)).toEqual(a.s.maintenance.map((n) => n.kind));
    const c = await runOn(dir, fetch, { now: new Date(Date.parse(loadRecording(FIX).now) + 25 * 3600_000) });
    expect(asked).toBe(2);
    void c;
  });
});

// T609 W15: `POST /run/gauges?limit=5` rewrote the public index with 5 stations until the next cron
it("(T609 W15) a limited run writes its stations' files but never the feed-wide index or obs", async () => {
  const dir = seeded();
  const before = readFileSync(join(dir, "feed/index.json"), "utf-8");
  const { puts, s } = await runOn(dir, fixtureFetch(loadRecording(FIX)).fetch, { limit: 2 });
  expect(s.asked).toBe(2);
  expect(puts).not.toContain("index.json");
  expect(puts).not.toContain(OBS_FILE);
  expect(readFileSync(join(dir, "feed/index.json"), "utf-8")).toBe(before);
});
