// T550 item 1: a reading's age gates its rank. An entry whose last reading is older than core's READING_MAX_AGE_MS when
// the index is written is unranked (percentile null, no per-quantity rank), whether it was fresh, unchanged (304) or
// carried (`stale`); the run counts them (`oldReadings`) and the share card shows no standing for it.
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { READING_MAX_AGE_MS } from "../../../packages/core/src/freshness";
import { GAUGE_FEED_FORMAT, gaugeFeedRefusal } from "../../../packages/core/src/gaugeFeed";
import { cardModel } from "../src/gauges/card/card";
import { ageGate, levelAloneOnRating, levelOnRating, offRecordStations, runGauges, withDamAbove } from "../src/gauges/publish";
import { DAM_GAUGES } from "../src/gauges/policy.generated";
import { STATION_LIST } from "../src/gauges/liveness";
import { iceToldHeld, temperatureHeld } from "../src/index";
import { dirStore, fixtureFetch, loadRecording, readStation } from "../parity/gauges/node";

const FIX = join(__dirname, "fixtures/gauges");
const HOUR = 3_600_000;

describe("(T2153) a run with no water temperature at all", () => {
  it("is said on /status; one that read some, or whose gauges never sent one, is not", () => {
    const held = temperatureHeld({ read: 0, kept: 290, known: 297 });
    expect(held).toEqual([{ where: "water temperature", why: expect.stringContaining("290 gauge(s) keep their last one, for up to 6 h") }]);
    expect(temperatureHeld({ read: 0, kept: 0, known: 297 })).toHaveLength(1);
    expect([temperatureHeld({ read: 80, kept: 217, known: 297 }), temperatureHeld({ read: 0, kept: 0, known: 0 })]).toEqual([[], []]);
  });
  it("(T2201) nor are Water Survey's marks for ice lost in silence", () => {
    expect([iceToldHeld({ marked: 43, unread: true }).map((h) => h.where), iceToldHeld({ marked: 0, unread: false })]).toEqual([["ice marks"], []]);
  });
});

describe("ageGate", () => {
  const entry = { percentile: 0.4, parameter: "discharge", discharge: 0.4, level: 0.6, observedAt: "2026-11-08T04:40:00-08:00", forecast: false };
  const at = Date.parse("2026-11-08T04:40:00-08:00");

  it("keeps a reading within the line, the line itself included", () => {
    expect(ageGate(entry, at + READING_MAX_AGE_MS)).toBe(entry);
  });

  it("a reading past the line (08HB022, 37 h on 2026-11-10) is written unranked, its time kept, key order kept", () => {
    const got = ageGate(entry, at + 37 * HOUR);
    expect(got).toEqual({ percentile: null, parameter: "discharge", observedAt: entry.observedAt, forecast: false });
    expect(Object.keys(got)).toEqual(["percentile", "parameter", "observedAt", "forecast"]);
  });

  it("(T1853) the days worked out from the old reading go with it, and the days of a forecast that stands alone stay", () => {
    const ahead = { 1: { discharge: 0.9, model: "CLEVER+COFFEE" }, 2: { discharge: 0.4, model: "CLEVER" } };
    const change = { discharge: 1.8, ratio: 1.3, models: ["CLEVER"], percentile: 0.9 };
    const got = ageGate({ ...entry, ahead, change }, at + 7 * HOUR);
    expect([got.ahead, got.change]).toEqual([{ 2: { discharge: 0.4, model: "CLEVER" } }, { discharge: 1.8, ratio: 1.3, models: ["CLEVER"] }]);
    // the flow alone is old: judged by its own stamp
    const level = ageGate({ ...entry, reports: ["discharge", "level"], ahead, dischargeAt: "2026-11-08T04:40:00-08:00", observedAt: "2026-11-08T11:00:00-08:00" }, at + 7 * HOUR);
    expect([level.ahead, level.parameter]).toEqual([{ 2: { discharge: 0.4, model: "CLEVER" } }, "level"]);
  });

  it("a naive stamp is not judged (ECCC zones every stamp; Python leaves it too)", () => {
    const naive = { ...entry, observedAt: "2026-11-08T04:40:00" };
    expect(ageGate(naive, at + 72 * HOUR)).toBe(naive);
  });
});

describe("a run three days after the recording", () => {
  it("ranks none of its readings, counts them all old, and the station files say no rank either", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-age-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed"));
    const s = await runGauges({
      fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), changeAware: false,
      now: new Date(Date.parse(rec.now) + 3 * 24 * HOUR), sleep: async () => {},
      roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")),
    });
    expect(s.answered).toBeGreaterThan(10);
    expect(s.withPercentile).toBe(0);
    expect(s.oldReadings).toBe(s.answered);
    const idx = JSON.parse((await feed.get("index.json"))!);
    for (const [st, e] of Object.entries<any>(idx.stations)) {
      expect(e.percentile, st).toBeNull();
      expect("discharge" in e || "level" in e, st).toBe(false);
      expect(typeof e.observedAt).toBe("string");
      const file = JSON.parse((await readStation(feed, st))!);
      expect(file.now.percentile, st).toBeNull();
    }
  });

  it("the run at the recording's own time still ranks (the gate is not everything)", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-age-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const s = await runGauges({
      fetch: fixtureFetch(rec).fetch, feed: dirStore(join(dir, "feed")), priv: dirStore(join(dir, "priv")), changeAware: false,
      now: new Date(rec.now), sleep: async () => {}, roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")),
    });
    expect(s.withPercentile).toBeGreaterThan(5);
    expect(s.oldReadings).toBeLessThan(s.answered);
  });
});

describe("the share card", () => {
  it("shows no standing for a reading past the line, and one for a fresh reading", () => {
    const at = "2026-11-08T04:40:00-08:00";
    const f = { fetchedAt: "2026-11-08T13:00:00Z", now: { discharge: 12, level: null, at, percentile: 0.4, parameter: "discharge" as const }, recent: [], daily: [], forecasts: {} };
    const t = Date.parse(at);
    expect(cardModel("08HB022", "Nile Creek", f as any, t + HOUR).standing).not.toBeNull();
    expect(cardModel("08HB022", "Nile Creek", f as any, t + 37 * HOUR).standing).toBeNull();
  });
});

// T550 item 2: a live level off the record's rating (another datum) is not ranked.
// How the rating is cut from HYDAT: pipeline/tests/test_level_datum.py.
describe("levelOnRating", () => {
  const rating = [[2.36, 6.296, 6.409], [6.16, 6.388, 6.561], [14.7, 6.533, 6.686], [23.1, 6.631, 6.783],
    [32.04, 6.729, 6.896], [42.4, 6.816, 7.0], [54.46, 6.933, 7.143], [72.92, 7.053, 7.292],
    [97.06, 7.231, 7.562], [141.4, 7.502, 9.435], [958.0, 7.502, 9.435]]; // 08HD006 since 2016
  it("refuses 08HD006's live pair (2.338 m at 118 m³/s, staging 2026-11-10) and keeps one on the rating", () => {
    expect(levelOnRating(rating, 118, 2.338, 0.5)).toBe(false);
    expect(levelOnRating(rating, 118, 7.4, 0.5)).toBe(true);
  });
  it("has nothing to say with no pair or no rating, and refuses ratings without a pad", () => {
    expect(levelOnRating(rating, null, 2.338, 0.5)).toBe(true);
    expect(levelOnRating(undefined, 118, 2.338, undefined)).toBe(true);
    expect(() => levelOnRating(rating, 118, 2.338, undefined)).toThrow(/ratingPadM/);
  });
});

// T2213: a gauge that sends its level and no flow passed the check above for want of a pair
describe("levelAloneOnRating", () => {
  const rating = [[0.3, 5.9, 6.1], [1, 6.1, 6.4], [10, 6.5, 6.9], [60, 7.0, 7.6]];
  const moved = [["2026-10-06", 6.0, 0.55], ["2026-10-08", 2.2455, 0.5483], ["2026-10-09", 2.25, null]];
  it("08LF027 (Deadman): the last day it sent both was off the rating and the level now still is", () => {
    expect(levelAloneOnRating(rating, 2.3, 0.5, moved, false)).toBe(false);
  });
  // MUTATION PIN: the last pair alone. A gauge whose zero was put right since would lose its level for good
  it("back inside what the rating holds: nothing against it", () => {
    expect(levelAloneOnRating(rating, 6.2, 0.5, moved, false)).toBe(true);
  });
  it("a last pair on the rating, no pair at all, no rating or no level: nothing against it", () => {
    expect([levelAloneOnRating(rating, 2.3, 0.5, [["2026-10-06", 6.0, 0.55]], false), levelAloneOnRating(rating, 2.3, 0.5, [["2026-10-09", 2.25, null]], false), levelAloneOnRating(rating, 2.3, 0.5, [], false),
      levelAloneOnRating(undefined, 2.3, undefined, moved, false), levelAloneOnRating(rating, null, 0.5, moved, false)]).toEqual([true, true, true, true, true]);
  });
});

// T2213: a dam is a fact of the gauge, told whether or not our own forecast is shown
describe("withDamAbove", () => {
  const row = { percentile: 0.5 }, by = { warning: { by: "2027-01-06" } };
  it("names what stands above it, with our forecast's warning only where it is shown and can tell", () => {
    expect(withDamAbove("08GA031", row, undefined)).toEqual({ percentile: 0.5, dam: DAM_GAUGES["08GA031"] });
    expect(withDamAbove("08GA031", row, by)).toMatchObject({ dam: { kind: "dam" }, warning: by.warning });
    const no = Object.keys(DAM_GAUGES).find((s) => DAM_GAUGES[s]!.warns === "no")!;
    expect(withDamAbove(no, row, by)).toEqual({ percentile: 0.5, dam: DAM_GAUGES[no] });
  });
  // MUTATION PIN: yesterday's warning carried along with a row that is kept from the run before
  it("an earlier run's words do not stay, and a gauge below no dam has none", () => {
    expect(withDamAbove("08GA031", { ...row, dam: { kind: "weir", warns: "no" }, warning: { by: "2026-12-30" } }, undefined)).toEqual({ percentile: 0.5, dam: DAM_GAUGES["08GA031"] });
    expect(withDamAbove("08MH001", { ...row, dam: { kind: "dam", warns: "well" }, warning: by.warning }, by)).toEqual(row);
  });
});

// T550 item 3: a run with a broken climatology or a shrunken ECCC list is not a healthy run.
describe("run health guards (change-aware runs)", () => {
  async function twoRuns(second: { clim?: (c: any) => any; list?: (t: string) => string }) {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-health-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed"));
    const priv = dirStore(join(dir, "priv"));
    const roster = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8"));
    const base = fixtureFetch(rec).fetch;
    const run = (fetch = base) => runGauges({ fetch, feed, priv, now: new Date(rec.now), sleep: async () => {}, roster, noForecast: true });
    const first = await run();
    const before = await feed.get("index.json");
    if (second.clim) await feed.put("clim.json", JSON.stringify(second.clim(JSON.parse((await feed.get("clim.json"))!))));
    const fetch2: typeof base = second.list
      ? async (u, i) => (u === STATION_LIST ? new Response(second.list!(await (await base(u, i)).text()), { status: 200 }) : base(u, i))
      : base;
    const s = await run(fetch2);
    return { first, s, before, after: await feed.get("index.json") };
  }

  it("ranks lost with current readings (a clim.json with no envelopes) fail the run and keep the last index", async () => {
    const { first, s, before, after } = await twoRuns({ clim: (c) => ({ ...c, stations: {} }) });
    expect(first.withPercentile).toBeGreaterThan(5);
    expect(s.rankDrop!.had).toBeGreaterThanOrEqual(20);
    expect(s.rankDrop!.lost).toBe(s.rankDrop!.had);
    expect(s.indexKept).toBe(true);
    expect(after).toBe(before);
  });

  it("a station list that shrank by more than a fifth is not believed: the roster is asked, no `listed` written", async () => {
    const { first, s, after } = await twoRuns({ list: (t) => t.split("\n").filter((l, i) => i === 0 || !/,BC,/.test(l) || /^07EA004,/.test(l)).join("\n") });
    expect(first.listSource).toBe("eccc");
    expect(s.listShrunk?.now).toBe(1);
    expect(s.listShrunk!.was).toBeGreaterThan(5);
    expect(s.listSource).toBe("roster");
    expect(s.asked).toBeGreaterThan(1);
    expect(JSON.parse(after!).listed).toBeUndefined();
  });
});

describe("(T1699) a list that stays short", () => {
  it("is refused run after run against the last good one, also after a failed fetch, and believed after two days", async () => {
    const rec = loadRecording(FIX), dir = mkdtempSync(join(tmpdir(), "gauges-list-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), priv = dirStore(join(dir, "priv"));
    const roster = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), base = fixtureFetch(rec).fetch, t0 = new Date(rec.now).getTime();
    const cut = (t: string) => t.split("\n").filter((l, i) => i === 0 || !/,BC,/.test(l) || /^07EA004,/.test(l)).join("\n");
    const run = async (h: number, list: "whole" | "cut" | "down") => {
      const fetch: typeof base = async (u, i) => (u !== STATION_LIST || list === "whole" ? base(u, i)
        : list === "down" ? new Response("no", { status: 503 }) : new Response(cut(await (await base(u, i)).text()), { status: 200 }));
      const s = await runGauges({ fetch, feed, priv, now: new Date(t0 + h * 3_600_000), sleep: async () => {}, roster, noForecast: true });
      return [s.listSource, s.listShrunk?.now ?? null, s.listShrunk?.since ?? null];
    };
    const since = new Date(t0 + 3_600_000).toISOString();
    expect(await run(0, "whole")).toEqual(["eccc", null, null]);
    expect(await run(1, "cut")).toEqual(["roster", 1, since]);
    expect(await run(2, "cut")).toEqual(["roster", 1, since]);
    expect(await run(3, "down")).toEqual(["roster", null, null]);
    expect(await run(4, "cut")).toEqual(["roster", 1, since]);
    expect(await run(49, "cut")).toEqual(["eccc", null, null]);
    expect(await run(50, "whole")).toEqual(["eccc", null, null]);
    expect(await run(51, "cut")).toEqual(["roster", 1, new Date(t0 + 51 * 3_600_000).toISOString()]);
  });
});

describe("(T2113) a run without ECCC's list, or with one that is too short", () => {
  it("still asks every gauge of the last good list: one that began to report since the roster was made stays in the app", async () => {
    const rec = loadRecording(FIX), dir = mkdtempSync(join(tmpdir(), "gauges-last-list-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), priv = dirStore(join(dir, "priv"));
    const all = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")), base = fixtureFetch(rec).fetch, t0 = new Date(rec.now).getTime();
    // 08MH002 reports and is on ECCC's list; our roster still calls it silent, as it did 08KE018, the Fraser at Prince George
    const roster = all.map((r: any) => (r.station === "08MH002" ? { ...r, realtime: false } : r));
    const run = async (h: number, list: Response | null) => {
      const s = await runGauges({ fetch: async (u, i) => (u === STATION_LIST && list ? list.clone() : base(u, i)), feed, priv, now: new Date(t0 + h * 3_600_000), sleep: async () => {}, roster, noForecast: true });
      return [s.listSource, Object.keys(JSON.parse((await feed.get("index.json"))!).stations).sort()] as const;
    };
    const [, whole] = await run(0, null);
    expect(whole).toContain("08MH002");
    expect(await run(1, new Response("no", { status: 503 }))).toEqual(["roster", whole]);
    expect(await run(2, new Response("ID,Name,Lat,Lon,Prov/Terr,Timezone\n07EA004,A,1,1,BC,x\n"))).toEqual(["roster", whole]);
  });
});

// T557 items 3-4: every gauge feed file the worker writes names its format first (core GAUGE_FEED_FORMAT), and each
// passes the app's own check (`gaugeFeedRefusal`).
describe("the gauge feed's format", () => {
  it("index.json, obs.json and every station file carry it first and read in the app", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-format-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed"));
    await runGauges({ fetch: fixtureFetch(rec).fetch, feed, priv: dirStore(join(dir, "priv")), now: new Date(rec.now),
                      sleep: async () => {}, roster: JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8")) });
    const idx = JSON.parse((await feed.get("index.json"))!);
    const obs = JSON.parse((await feed.get("obs.json"))!);
    expect(Object.keys(idx)[0]).toBe("format");
    expect([idx.format, obs.format]).toEqual([GAUGE_FEED_FORMAT, GAUGE_FEED_FORMAT]);
    expect([gaugeFeedRefusal(idx, "index"), gaugeFeedRefusal(obs, "obs")]).toEqual([null, null]);
    for (const st of Object.keys(idx.stations)) {
      const f = JSON.parse((await readStation(feed, st))!);
      expect(Object.keys(f)[0], st).toBe("format");
      expect(gaugeFeedRefusal(f, "station"), st).toBeNull();
    }
  });
});

// T597 item 3: a run where every station CSV is unchanged (304) wrote an obs.json with 0 stations (staging 03:35Z).
describe("obs.json on an unchanged run", () => {
  it("(T1694) names the stations whose level is on another zero than their record, as the index's reports say; kept by an unchanged run", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-off-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed")), priv = dirStore(join(dir, "priv"));
    const roster = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8"));
    const base = fixtureFetch(rec).fetch;
    const run = async (fetch = base) => {
      await runGauges({ fetch, feed, priv, now: new Date(rec.now), sleep: async () => {}, roster, noForecast: true });
      const [obs, idx] = await Promise.all(["obs.json", "index.json"].map(async (f) => JSON.parse((await feed.get(f))!)));
      return { off: obs.offRecord as string[], obs, idx };
    };
    const clim = JSON.parse((await feed.get("clim.json"))!);
    const one = Object.entries((await run()).obs.stations as Record<string, [string, number | null, number | null][]>)
      .find(([st, rows]) => rows.at(-1)![1] !== null && rows.at(-1)![2] !== null && clim.stations[st]?.level)!;
    // its record's level is 100 m away from what it reads now, at every flow
    clim.ratings = { ...clim.ratings, [one[0]]: [[0, one[1].at(-1)![1]! + 100, one[1].at(-1)![1]! + 101], [1e6, one[1].at(-1)![1]! + 100, one[1].at(-1)![1]! + 101]] };
    clim.ratingPadM ??= 0.5;
    await feed.put("clim.json", JSON.stringify(clim));
    const moved = await run();
    expect(moved.off).toContain(one[0]);
    expect(moved.off.filter((st) => moved.idx.stations[st].reports.includes("level"))).toEqual([]);
    expect((await run(async (u, i) => (u.includes("/hourly/") ? new Response(null, { status: 304 }) : base(u, i)))).off).toEqual(moved.off);
  });

  it("(T1766) a level off its record is named also when the newest row has a flow only; an old level, or an older worker's entry, is not", () => {
    const now = Date.parse("2026-12-23T12:00:00Z"), ago = (h: number) => new Date(now - h * HOUR).toISOString();
    const flowOnly = (h: number) => [[ago(h), 2.3, 100], [ago(0), null, 101]];
    const obs = { newest: [[ago(0), 2.3, 100]], behind: flowOnly(1), old: flowOnly(READING_MAX_AGE_MS / HOUR + 1), older: flowOnly(1),
                  good: flowOnly(1), flow: [[ago(0), null, 100]] };
    const off = { reports: ["discharge"], observedAt: ago(0) };
    const index = { newest: off, behind: { ...off, levelAt: ago(1) }, old: off, older: off,
                    good: { ...off, reports: ["discharge", "level"], levelAt: ago(1) }, flow: off };
    expect(offRecordStations(obs, index, now)).toEqual(["behind", "newest"]);
  });

  it("keeps the last obs.json's rows of the stations not rewritten, inside the window", async () => {
    const rec = loadRecording(FIX);
    const dir = mkdtempSync(join(tmpdir(), "gauges-obs-"));
    cpSync(join(FIX, "seed"), dir, { recursive: true });
    const feed = dirStore(join(dir, "feed"));
    const priv = dirStore(join(dir, "priv"));
    const roster = JSON.parse(readFileSync(join(FIX, "roster.json"), "utf-8"));
    const base = fixtureFetch(rec).fetch;
    const run = (fetch = base) => runGauges({ fetch, feed, priv, now: new Date(rec.now), sleep: async () => {}, roster, noForecast: true });
    await run();
    const first = JSON.parse((await feed.get("obs.json"))!);
    expect(Object.keys(first.stations).length).toBeGreaterThan(5);
    const s = await run(async (u, i) => (u.includes("/hourly/") ? new Response(null, { status: 304 }) : base(u, i)));
    expect(s.answered).toBeGreaterThan(5);
    const second = JSON.parse((await feed.get("obs.json"))!);
    expect(second.stations).toEqual(first.stations);
  });
});
