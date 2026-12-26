// T178: the monthly model score. `runSkill` (src/gauges/score.ts) on two generated months in the worker's archive layout
// (a month file, day files, parts listed in runs/state.json, a torn line, other months that must not be read), against
// the answers the retired Python scorer gave for the same months (T1790, fixtures/gauges-score-saved.json). Same table
// and verdict, numbers to 1e-12 (libm).
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { dirStore, firstDiff } from "../parity/gauges/node";
import { GAUGE_SHARDS, shardKey, shardKeyOfStation } from "../../../packages/core/src/gaugeShards";
import { statusHtml } from "../src/status";
import { band, type Case, cases, dayScores, type DayScores, monthKey, pool, prevMonth, readings, type Rec, runSkill, skillText, verdict } from "../src/gauges/score";

const SAVED = JSON.parse(readFileSync(new URL("./fixtures/gauges-score-saved.json", import.meta.url), "utf-8")).months as Record<string, any>;
const MONTH = "2026-10";
const NOW = new Date("2026-11-01T10:55:00Z"); // the saved answers count the days before November 1
const W = { CLEVER: 1.0, COFFEE: 1.0 };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
const addD = (s: string, n: number) => new Date(Date.parse(s) + n * 86_400_000).toISOString().slice(0, 10);

/** Write the fixture: `n` stations, weekday issue days of October 2026, CLEVER (wide error), COFFEE (tighter, a
 * scale, sometimes none), ELF; some issue days with two runs per model (the later one counts). */
function fixture(dir: string, n: number, issueDays: number) {
  const r = rng(178);
  const stations = Array.from({ length: n }, (_, i) => `08X${String(i).padStart(4, "0")}`);
  const truth = (st: number, d: string) => 20 + st * 7 + 10 * Math.sin(Date.parse(d) / 86_400_000 / 5 + st);
  const feed = join(dir, "feed");
  const runs = join(dir, "priv/runs");
  mkdirSync(feed, { recursive: true });
  mkdirSync(runs, { recursive: true });
  // observed: Sep 20 – Nov 12 (a few null flows, one station without a file)
  stations.forEach((st, i) => {
    if (i === n - 1) return;
    const daily: unknown[][] = [];
    for (let d = "2026-09-20"; d <= "2026-11-12"; d = addD(d, 1)) daily.push([d, 1.2, r() < 0.03 ? null : +(truth(i, d) * (0.95 + 0.1 * r())).toFixed(3)]);
    writeFileSync(join(feed, `${st}.json`), JSON.stringify({ station: st, daily }));
  });
  // clim: a discharge envelope per pentad for all but station 1
  const clim: Record<string, any> = { release: "2025", stations: {} };
  stations.forEach((st, i) => {
    if (i === 1) return;
    const env: Record<string, number[]> = {};
    for (let p = 0; p < 73; p++) {
      const m = 20 + i * 7;
      env[String(p)] = [m * 0.6, m * 0.8, m, m * 1.25, m * 1.6];
    }
    clim.stations[st] = { discharge: env };
  });
  writeFileSync(join(feed, "clim.json"), JSON.stringify(clim));
  // issue days
  const days: string[] = [];
  for (let d = 1; d <= 31 && days.length < issueDays; d++) {
    const s = day(2026, 10, d);
    const wd = new Date(s).getUTCDay();
    if (wd !== 0 && wd !== 6) days.push(s);
  }
  const lines: Array<[string, string]> = []; // [issue day, line]
  for (const d0 of days) {
    stations.forEach((st, i) => {
      for (const [model, hh, spread, bias] of [["CLEVER", "10", 0.5, 0.15], ["COFFEE", "11", 0.2, 0.0], ["ELF", "09", 0.6, -0.2]] as const) {
        if (model === "COFFEE" && r() < 0.15) continue; // COFFEE only when rain is on
        const reps = r() < 0.2 ? 2 : 1;
        for (let k = 0; k < reps; k++) {
          const ds: Record<string, number> = {};
          for (let lead = 0; lead <= 10; lead++) {
            const dd = addD(d0, lead);
            ds[dd] = +(truth(i, dd) * 2 ** (bias + spread * (r() * 2 - 1) * (1 + lead / 10))).toFixed(4);
          }
          if (r() < 0.02) ds[addD(d0, 3)] = 0; // a zero day is never scored
          const scale = model === "COFFEE" ? (r() < 0.1 ? null : +(0.8 + 0.4 * r()).toFixed(6)) : 1.0;
          const issuedAt = `${d0}T${k ? String(Number(hh) + 3) : hh}:30:00-08:00`;
          lines.push([d0, JSON.stringify({ at: `${d0}T20:05:00Z`, days: ds, issuedAt, model, observed: 10, scale, station: st })]);
        }
      }
    });
  }
  // the layout: first third in the month file, next third as day files, the rest as parts (+ a torn line)
  const third = Math.ceil(days.length / 3);
  const state = { v: 1, last: {}, days: [] as string[], parts: [] as string[] };
  const put = (key: string, body: string) => {
    mkdirSync(dirname(join(dir, "priv", key)), { recursive: true });
    writeFileSync(join(dir, "priv", key), body);
  };
  put(`runs/${MONTH}.jsonl`, lines.filter(([d]) => days.indexOf(d) < third).map(([, l]) => l + "\n").join(""));
  for (const d of days.slice(third, 2 * third)) {
    const k = `runs/${MONTH}/${d}.jsonl`;
    put(k, lines.filter(([x]) => x === d).map(([, l]) => l + "\n").join(""));
    state.days.push(k);
  }
  for (const d of days.slice(2 * third)) {
    const ls = lines.filter(([x]) => x === d).map(([, l]) => l);
    const half = Math.ceil(ls.length / 2);
    for (const [j, chunk] of [ls.slice(0, half), ls.slice(half)].entries()) {
      const k = `runs/${MONTH}/${d}/${j ? "203500" : "200500"}.jsonl`;
      put(k, chunk.join("\n") + "\n" + (j ? '{"torn\n' : ""));
      state.parts.push(k);
    }
  }
  // other months: never read
  put("runs/2026-09.jsonl", lines.slice(0, 50).map(([, l]) => l + "\n").join(""));
  put("runs/2026-11/2026-11-01/080500.jsonl", lines.slice(0, 50).map(([, l]) => l + "\n").join(""));
  state.parts.push("runs/2026-11/2026-11-01/080500.jsonl");
  put("runs/state.json", JSON.stringify(state));
}

/** the station files as the feed keeps them now: inside their shards (T1337), and nowhere else */
function shard(dir: string) {
  const feed = join(dir, "feed"), shards: Record<string, Record<string, string>> = Object.fromEntries(Array.from({ length: GAUGE_SHARDS }, (_, n) => [shardKey(n), {}]));
  for (const f of readdirSync(feed)) {
    const st = /^([0-9A-Z]{7})\.json$/.exec(f)?.[1];
    if (!st) continue;
    shards[shardKeyOfStation(st)]![st] = readFileSync(join(feed, f), "utf-8");
    rmSync(join(feed, f));
  }
  mkdirSync(join(feed, "shards"), { recursive: true });
  for (const [k, v] of Object.entries(shards)) writeFileSync(join(feed, k), JSON.stringify(v));
}

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "skill-"));
  dirs.push(d);
  return d;
};

describe("the model score gives the saved answers (T1790)", () => {
  it.each([
    ["a month with enough cases (verdicts move)", 14, 22],
    ["a thin month (too few)", 4, 3],
  ])("%s", async (name, n, issueDays) => {
    const dir = tmp();
    fixture(dir, n, issueDays);
    const saved = SAVED[name];
    shard(dir);
    const ts = await runSkill({ feed: dirStore(join(dir, "feed")), priv: dirStore(join(dir, "priv")), now: NOW, weights: W });
    expect(ts.month).toBe(MONTH);
    expect(ts.before).toBe("2026-11-01");
    const verdicts = Object.fromEntries(Object.entries(ts.table).map(([lead, row]) => [lead, verdict(row)]));
    const got = { runs: ts.runs, cases: ts.cases, table: ts.table, verdict: verdicts };
    expect(firstDiff(saved, got)).toBeNull();
    expect(saved.cases).toBeGreaterThan(0);
    if (issueDays >= 20) {
      // the fixture's COFFEE is tighter: at least one lead says so, and the report says nothing is applied
      expect(Object.values<any>(saved.verdict).some((v) => /^COFFEE better/.test(v.why))).toBe(true);
      expect(ts.differs).toBe(true);
      expect(skillText(ts)).toContain("Nothing changes by itself");
    } else {
      expect(Object.values<any>(saved.verdict).every((v) => /^too few/.test(v.why))).toBe(true);
      expect(ts.differs).toBe(false);
    }
  });
});

describe("(T1699) nothing to compare with", () => {
  it("is a failed job, never \"every verdict matches\"", async () => {
    const dir = tmp();
    fixture(dir, 4, 3);
    shard(dir);
    const feed = join(dir, "feed", "shards");
    for (const f of readdirSync(feed))
      writeFileSync(join(feed, f), JSON.stringify(Object.fromEntries(Object.keys(JSON.parse(readFileSync(join(feed, f), "utf-8"))).map((st) => [st, "{}"]))));
    await expect(runSkill({ feed: dirStore(join(dir, "feed")), priv: dirStore(join(dir, "priv")), now: NOW, weights: W }))
      .rejects.toThrow(/^the 2026-10 score has \d+ archived runs at \d+ stations and not one observed day to compare them with$/);
  });
});

/** one forecast run as the archive keeps it: `flow` on every day of `ahead` */
const run = (station: string, model: string, d0: string, flow: number, observed: number | null, o: Rec = {}): Rec => ({
  station, model, issuedAt: `${d0}T10:00:00-08:00`, at: `${d0}T19:00:00Z`, observed, scale: 1, days: { [addD(d0, 1)]: flow }, ...o,
});
const NO_RANK = () => null;
const ALWAYS = (st: string) => (st ? (v: number) => (v < 5 ? 0.1 : v < 20 ? 0.5 : 0.9) : null);

describe("each issue day counts once (T178, owner 2026-12-23)", () => {
  it("a storm over 100 gauges weighs what a day with one gauge weighs", () => {
    const at = (station: string, issued: string, clever: number, coffee: number): Case => ({ station, issued, lead: 1, day: addD(issued, 1), obs: 10, by: { CLEVER: clever, COFFEE: coffee } });
    const found = [...Array.from({ length: 100 }, (_, i) => at(`08X${i}`, "2026-11-02", 20, 10)), at("08X0", "2026-11-03", 10, 40)];
    const row = pool([dayScores(found, readings([]), NO_RANK)])["1"]!;
    // day 1: CLEVER off by 1, COFFEE by 0; day 2: CLEVER 0, COFFEE 2. Over cases CLEVER would lose by 0.97.
    expect(row.models).toEqual({ issueDays: 2, paired: { CLEVER: { mae: 0.5 }, COFFEE: { mae: 1 }, combined: { mae: 0.75 }, difference: { n: 101, mean: -0.5, se: 1.5 } } });
    expect(row.same).toBeUndefined();
  });

  it("the verdict asks for 20 days both models forecast, whatever else was issued", () => {
    const days: DayScores = { "1": Object.fromEntries(Array.from({ length: 25 }, (_, i) => [day(2026, 11, i + 1),
      { ...(i < 19 ? { models: { n: 100, err: { CLEVER: 0.4, COFFEE: 0.8, combined: 0.5 }, diff: i % 2 ? -0.41 : -0.39 } } : {}), same: { n: 100, forecast: 0.4, noChange: 0.4, diff: 0, forecastHit: null, noChangeHit: null } }])) };
    expect(verdict(pool([days])["1"]!.models!).why).toBe("too few: 1900 paired cases over 19 issue day(s) (needs 200 over 20)");
  });
});

describe("no change, the forecast to beat", () => {
  it("is the reading beside the day's last run, never one from a later day", () => {
    const d = "2026-11-02";
    const got = readings([run("A", "ELF", d, 10, 7), run("A", "CLEVER", d, 10, 8, { at: `${d}T21:00:00Z` }), run("B", "CLEVER", d, 10, 9, { at: "2026-11-03T20:00:00Z" }), run("C", "CLEVER", d, 10, null)]);
    expect([...got.read]).toEqual([[`A\u0000${d}`, 8]]);
    expect([...got.late]).toEqual([`B\u0000${d}\u0000CLEVER`]);
  });

  it("is measured on the same cases as the forecast the feed joins", () => {
    const d = "2026-11-02", recs = [run("A", "CLEVER", d, 5, 10), run("A", "COFFEE", d, 20, 10), run("B", "ELF", d, 40, 10)];
    const observed = { A: { "2026-11-03": 10 }, B: { "2026-11-03": 40 } };
    const got = dayScores(cases(recs, observed, "2026-12-01"), readings(recs), ALWAYS);
    // A: both models joined give 10, right; no change right. B: ELF right, no change off by 2 and in the wrong band.
    expect(got["1"]![d]!.same).toEqual({ n: 2, forecast: 0, noChange: 1, diff: -1, forecastHit: 1, noChangeHit: 0.5 });
  });

  it("a run first seen on a later day is in neither comparison", () => {
    const d = "2026-11-02", recs = [run("A", "CLEVER", d, 20, 10), run("A", "COFFEE", d, 40, 40, { at: "2026-11-03T20:00:00Z" })];
    const got = dayScores(cases(recs, { A: { "2026-11-03": 40 } }, "2026-12-01"), readings(recs), NO_RANK);
    expect(got["1"]![d]).toEqual({ same: { n: 1, forecast: 1, noChange: 2, diff: -1, forecastHit: null, noChangeHit: null } });
  });

  it("many days at too few gauges is said as that", () => {
    const days: DayScores = { "1": Object.fromEntries(Array.from({ length: 30 }, (_, i) => [day(2026, 11, i + 1), { same: { n: 2, forecast: 0.5, noChange: 0.5, diff: 0, forecastHit: null, noChangeHit: null } }])) };
    expect(pool([days])["1"]!.same!.why).toBe("too few forecasts to say (60, needs 200)");
  });

  it("leaves out ELF alone where the flood models' last run still stood", () => {
    const recs = [run("A", "CLEVER", "2026-11-06", 10, 10), run("A", "ELF", "2026-11-07", 99, 10)];
    const observed = { A: { "2026-11-07": 10, "2026-11-08": 10 } };
    expect(Object.keys(dayScores(cases(recs, observed, "2026-12-01"), readings(recs), NO_RANK)["1"]!)).toEqual(["2026-11-06"]);
  });

  it.each([[-0.2, "the forecast is better"], [0.2, "no change is better"], [0, "no clear difference"]])("a mean difference of %s says: %s", (diff, why) => {
    const days: DayScores = { "3": Object.fromEntries(Array.from({ length: 20 }, (_, i) => [day(2026, 11, i + 1),
      { same: { n: 50, forecast: 0.5, noChange: 0.5, diff: diff + (i % 2 ? 0.05 : -0.05), forecastHit: 0.8, noChangeHit: 0.7 } }])) };
    expect(pool([days])["3"]!.same!.why).toBe(why);
    days["3"] = Object.fromEntries(Object.entries(days["3"]!).slice(0, 19));
    expect(pool([days])["3"]!.same!.why).toBe("too few days to say (19, needs 20)");
  });
});

describe("the months are added together", () => {
  const stores = (dir: string) => ({ feed: dirStore(join(dir, "feed")), priv: dirStore(join(dir, "priv")), weights: W });
  const made = () => { const dir = tmp(); fixture(dir, 4, 12); shard(dir); return dir; };
  const kept = (dir: string, month: string) => JSON.parse(readFileSync(join(dir, "priv", monthKey(month)), "utf-8"));

  it("a kept month counts beside the new one, and scoring a month twice counts it once", async () => {
    const dir = made(), now = new Date("2026-11-12T10:55:00Z");
    const one = await runSkill({ ...stores(dir), now });
    expect(one.months).toEqual(["2026-10"]);
    expect(one.pooled["1"]!.same!.issueDays).toBe(12);
    const oct = kept(dir, "2026-10");
    // September: October's days, a month back
    const back = Object.fromEntries(Object.entries<any>(oct.days).map(([lead, ds]) => [lead, Object.fromEntries(Object.entries(ds).map(([d, x]) => [addD(d, -30), x]))]));
    writeFileSync(join(dir, "priv", monthKey("2026-09")), JSON.stringify({ ...oct, month: "2026-09", days: back }));
    await runSkill({ ...stores(dir), now });
    const two = await runSkill({ ...stores(dir), now });
    expect(two.months).toEqual(["2026-09", "2026-10"]);
    expect(two.pooled["1"]!.same!.issueDays).toBe(24);
    expect(two.pooled["1"]!.models!.paired.difference.n).toBe(2 * one.pooled["1"]!.models!.paired.difference.n);
    expect(two.table).toEqual(one.table);
    expect(kept(dir, "2026-10")).toEqual(oct);
  });

  it("an issue day split over two months' archives is one day, weighed by its gauges", () => {
    const part = (n: number, e: number, hit: number | null): DayScores => ({ "1": { "2026-10-31": { models: { n, err: { CLEVER: e, COFFEE: e, combined: e }, diff: e }, same: { n, forecast: e, noChange: 0, diff: e, forecastHit: hit, noChangeHit: hit } } } });
    const row = pool([part(3, 1, 0.5), part(1, 5, null)])["1"]!;
    expect(row.models).toEqual({ issueDays: 1, paired: { CLEVER: { mae: 2 }, COFFEE: { mae: 2 }, combined: { mae: 2 } } });
    expect(row.same).toEqual({ issueDays: 1, n: 4, forecast: 2, noChange: 0, forecastHit: 0.5, noChangeHit: 0.5, difference: null, why: "too few days to say (1, needs 20)" });
  });

  it("a month with nothing archived, or no record to rank against, is a failed job", async () => {
    const dir = made(), now = new Date("2026-11-12T10:55:00Z");
    await expect(runSkill({ ...stores(dir), now, month: "2026-08" })).rejects.toThrow(/^the 2026-08 score has 0 archived runs and not one forecast day to compare with the river$/);
    rmSync(join(dir, "feed/clim.json"));
    await expect(runSkill({ ...stores(dir), now })).rejects.toThrow(/^the 2026-10 score has no clim.json to rank flows against$/);
    expect(() => kept(dir, "2026-10")).toThrow(/ENOENT/);
  });

  it("on the 12th the last run's tenth day is over, on the 1st it is not", async () => {
    const dir = tmp();
    fixture(dir, 4, 22); // every weekday of October
    shard(dir);
    const issued = async (now: Date) => (await runSkill({ ...stores(dir), now })).pooled["10"]!.same!.issueDays;
    expect(await issued(NOW)).toBe(15);
    expect(await issued(new Date("2026-11-12T10:55:00Z"))).toBe(22);
  });

  it("a kept month that does not parse fails the job", async () => {
    const dir = made();
    mkdirSync(join(dir, "priv/skill"), { recursive: true });
    writeFileSync(join(dir, "priv", monthKey("2026-09")), "{torn");
    await expect(runSkill({ ...stores(dir), now: new Date("2026-11-12T10:55:00Z") })).rejects.toThrow(SyntaxError);
  });

  it("a month the river record no longer covers is refused, never kept in part", async () => {
    const dir = made();
    await expect(runSkill({ ...stores(dir), now: new Date("2027-01-12T10:55:00Z"), month: "2026-11" }))
      .rejects.toThrow(/^the feed holds river readings from 2026-12-01 on: 2026-11 can no longer be scored$/);
    expect(() => kept(dir, "2026-11")).toThrow(/ENOENT/);
  });
});

describe("the report", () => {
  const same = { issueDays: 24, n: 2700, forecast: 0.49, noChange: 0.6, forecastHit: 0.8, noChangeHit: 0.756, difference: { mean: -0.11, se: 0.02 }, why: "the forecast is better" };
  const models = { issueDays: 24, paired: { CLEVER: { mae: 0.5 }, COFFEE: { mae: 1 }, combined: { mae: 0.45 }, difference: { n: 2700, mean: -0.5, se: 0.1 } } };
  const s = {
    at: "2026-12-12T10:55:00.000Z", month: "2026-11", before: "2026-12-12", runs: 13000, objects: 1, stations: 383, cases: 69460, table: {}, months: ["2026-10", "2026-11"],
    pooled: { "1": { models, same }, "10": { same: { ...same, why: "no clear difference" } } }, verdict: { "1": verdict(models) }, current: W, differs: true,
  };

  it("says both answers in plain words", () => {
    expect(skillText(s)).toBe(`Forecast scores for 2026-11: 69460 forecasts compared with the river, at 383 gauges.
Below, every month kept so far counts (2026-10, 2026-11), and each day a forecast was issued counts once.

Is the forecast better than saying the river stays as it is? (right = the right one of low, normal and high)
1 day ahead: the forecast is better. Forecast right 80 %, no change right 76 %, over 24 days.
10 days ahead: no clear difference. Forecast right 80 %, no change right 76 %, over 24 days.

CLEVER or COFFEE?
1 day ahead: CLEVER better: difference -0.5, se 0.1 → CLEVER 1, COFFEE 0.5

The feed ships CLEVER 1, COFFEE 1.
A verdict differs from the shipped weights. Nothing changes by itself: to apply, edit FLOOD_WEIGHTS in pipeline/gauges/feed/policy.py and run python -m pipeline.tools.emit.gauge_policy (T178, T557), with this table in decisions.md, then deploy the worker.

The full table: GET /status.json (skill).`);
  });

  it("the status page shows the months and both answers", () => {
    const html = statusHtml({ format: "feeds-status/1", updated: "", feeds: {} }, new Date("2026-12-12T11:00:00Z"), { ok: true, ...s });
    expect(html).toContain("<h2>Forecast model scores (2026-10, 2026-11)</h2>");
    expect(html).toContain("<tr><td>1</td><td>0.49 / 0.6 · <small>the forecast is better, 24 days</small></td><td>1 / 0.5</td><td>2700 · -0.5 ± 0.1</td><td><small>CLEVER better: difference -0.5, se 0.1</small></td></tr>");
    expect(html).toContain("<tr><td>10</td><td>0.49 / 0.6 · <small>no clear difference, 24 days</small></td><td>–</td><td>–</td><td><small>no day both forecast</small></td></tr>");
  });
});

describe("a score made before the months were added", () => {
  it("is named as that on the status page, never shown as an empty table", () => {
    const html = statusHtml({ format: "feeds-status/1", updated: "", feeds: {} }, new Date("2026-12-23T12:00:00Z"), { ok: true, at: "2026-12-23T07:58:00Z", month: "2026-11", cases: 69460, table: {}, verdict: {}, differs: true });
    expect(html).toContain("the old way, one month alone: the next one, on the 12th, is shown here</small></p>");
    expect(html).not.toContain("no scored cases");
  });
});

describe("score pieces", () => {
  it("band edges", () => {
    expect([band(0.2499), band(0.25), band(0.7499), band(0.75)]).toEqual(["low", "normal", "normal", "high"]);
  });
  it("verdict wording spells floats as Python does", () => {
    const row = { issueDays: 25, paired: { difference: { n: 300, mean: 0.0, se: 0.01 }, CLEVER: { mae: 1 }, COFFEE: { mae: 0.5 } } };
    expect(verdict(row).why).toBe("neither better: difference 0.0 within 2 x 0.01");
    expect(verdict({ ...row, paired: { ...row.paired, difference: { n: 300, mean: 0.2, se: 0.01 } } })).toEqual({ weights: { CLEVER: 0.5, COFFEE: 1 }, why: "COFFEE better: difference 0.2, se 0.01" });
  });
  it("the month before", () => {
    expect([prevMonth("2026-01"), prevMonth("2026-11")]).toEqual(["2025-12", "2026-10"]);
  });
});
