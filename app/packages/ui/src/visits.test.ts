/**
 * T294: a star pressed (`nextRating`) and "The next few days" predicted from rated visits — the
 * whole view on fixed inputs: three rated visits, one unrated left out, nothing rated falls back to one visit.
 */
import { describe, expect, it } from "vitest";
import { leadUpDays } from "@app/core";
import { addVisit, rateVisit, spotOf, type LikeFetched, type Visit } from "@app/data/spots";
import { likeVisitView, type LikeVisitView } from "./likeVisit";
import type { CaveatVM, Units } from "@app/core";
import type { SpotRules } from "./spotRules";
import { nextRating } from "./visits";
import { nextDaysState } from "./visitPage";

const NOW = new Date(2026, 9, 22, 10).getTime();
const at = (m: number, d: number) => new Date(2026, m, d, 9, 20).getTime();
const weather = (tempC: number) => ({ tempC, windKph: 8, windDir: 210, rain3h: 0, pressureHpa: 1014, code: 3, at: "x",
  window: { before: null, after: null, at: { at: "x", tempC, cloudPct: 40, pressureHpa: 1014, humidityPct: 70 } } });
/** the week before the visit of `t`: a record of another day is not read as this visit's (T1701) */
const leadUp = (rain: number, t: number) => ({ station: "08MH016", gauge: null,
  weather: leadUpDays(t).map((date) => ({ date, maxC: 20, minC: 9, precipMm: rain / 3, windMaxKph: 10, code: 1 })) });
const reading = (p: number, t: number) => ({ station: "08MH016", discharge: 41.2, level: null, percentile: p, at: new Date(t).toISOString() });

/** The first visit, Sun 30 Aug: flow 42nd, 14°, 3 mm before — the coming days below are the same. Rated 5. */
const FIRST = spotOf({
  id: "s1", visitId: "s1", createdAt: at(7, 30), updatedAt: at(7, 30), visitedAt: at(7, 30), lat: 49.1, lon: -121.96,
  item: null, waterName: "Chilliwack River", title: "Tamihi", about: "", folder: null, notes: "", photos: [], trace: null,
  panel: null, reading: reading(0.42, at(7, 30)), weather: weather(14), leadUp: leadUp(3, at(7, 30)), rating: 5, clarity: null,
});
const visit = (id: string, t: number, p: number, temp: number, rating: number | null): Visit => ({
  id, createdAt: t, visitedAt: t, rating, clarity: null, notes: "", photos: [], trace: null, panel: null,
  reading: reading(p, t), weather: weather(temp), leadUp: leadUp(3, t) });
/** Sat 12 Sep: flow 80th (38 of 100 higher than the coming days), rated 2. Sat 3 Oct: 18°, rated 4. Sat 10 Oct: not rated. */
const SPOT = [visit("v1", at(8, 12), 0.8, 14, 2), visit("v2", at(9, 3), 0.42, 18, 4), visit("v3", at(9, 10), 0.42, 14, null)]
  .reduce((s, v) => addVisit(s, v, NOW), FIRST);

const days = ["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25", "2026-10-26"];
const FETCHED: LikeFetched = {
  weatherAt: NOW - 3_600_000, flowAt: NOW - 3_600_000,
  weather: { days: days.map((date) => ({ date, precipMm: 1 })),
             hours: days.map((date) => ({ at: `${date}T09:00`, tempC: 14, windKph: 8, cloudPct: 40, pressureHpa: 1014 })) },
  flow: { "2026-10-22": 0.42, "2026-10-23": 0.42, "2026-10-24": 0.42, "2026-10-25": 0.42, "2026-10-26": 0.42 },
  flowNow: "2026-10-22",
};

describe("nextRating", () => {
  it("a star pressed rates; the lit rating pressed again clears it", () => {
    expect([nextRating(null, 3), nextRating(3, 4), nextRating(4, 4)]).toEqual([3, 4, null]);
  });
});

describe("likeVisitView — predicted from 3 rated visits", () => {
  it("reads every coming day against every rated visit, weighted by likeness; says which visit, and never fish", () => {
    const v = likeVisitView(SPOT, FETCHED, false, NOW);
    expect([v.mode, v.best, v.hint, v.note]).toEqual(["predict", "Best going by your ratings",
      "1 visit is not rated and is left out.", null]);
    expect(v.intro).toContain("not a promise of fish");
    expect(v.visit).toEqual({ top: "From your ratings", sub: "5★ Sun 30 Aug · 2★ Sat 12 Sep · 4★ Sat 3 Oct",
                              label: "From your ratings: 5★ Sun 30 Aug · 2★ Sat 12 Sep · 4★ Sat 3 Oct." });
    // Sun 30 Aug 100 % alike (w 1), Sat 3 Oct temp 4° apart (1 − 0.1·4/12 = 96.7 → 97 %, w .912), Sat 12 Sep flow 38 of 100 apart
    // (1 − 0.25·0.76 = 81 %, w .531): (5 + .912·4 + .531·2) / 2.443 = 3.99 → 4.0
    const d = v.days![0]!;
    expect([d.date, d.top, d.score, d.read, d.basis, d.best]).toEqual(
      ["2026-10-22", "Today", "4.0★", "Good", "From 3 rated visits", false]);
    expect(d.reasons).toEqual(["Most like your 5★ visit on Sun 30 Aug (100% similar)", "Flow: the same",
      "Rain in the 3 days before: the same", "Cloud: the same", "Pressure: the same", "Air temperature: the same",
      "Wind: the same"]);
    expect(d.label).toBe("Today, Thu 22 Oct: about 4.0 of 5, good, from 3 rated visits.");
  });

  it("(T2032) five equal days: none is the best; one day with more stars than the others is; a best of under 3 stars is not said", () => {
    const marks = (spot: typeof SPOT, f: LikeFetched) => likeVisitView(spot, f, false, NOW).days!.map((d) => [d.score, d.best]);
    expect(marks(SPOT, FETCHED)).toEqual(Array(5).fill(["4.0★", false]));
    // more water on four of the days, as on the 2★ visit: Sat 24 Oct stands out
    const wet: LikeFetched = { ...FETCHED, flow: { "2026-10-22": 0.8, "2026-10-23": 0.8, "2026-10-24": 0.42, "2026-10-25": 0.8, "2026-10-26": 0.8 } };
    const one = marks(SPOT, wet);
    expect(one.map(([, best]) => best)).toEqual([false, false, true, false, false]);
    expect(one[2]![0]).toBe("4.0★");
    // the finding: one visit of 1★ gave every day 1.0 and today the mark
    expect(marks(rateVisit(FIRST, "s1", 1), FETCHED)).toEqual(Array(5).fill(["1.0★", false]));
  });

  it("(T2035) a day the rules close says Closed and is never the best: the best is then an open day, or none", () => {
    // Fri 23 Oct is better than Sat 24, and both than the rest
    const f: LikeFetched = { ...FETCHED, flow: { "2026-10-22": 0.8, "2026-10-23": 0.42, "2026-10-24": 0.5, "2026-10-25": 0.8, "2026-10-26": 0.8 } };
    const on = (rules: SpotRules, spot = SPOT) => likeVisitView(spot, f, false, NOW, undefined, "metric", rules);
    const best = (rules: SpotRules) => on(rules).days!.filter((d) => d.best).map((d) => d.date);
    expect(best("none")).toEqual(["2026-10-23"]);
    const shut = on(new Map([["2026-10-23", "closed"]]));
    expect(shut.days!.map((d) => [d.date, d.read, d.best])).toEqual([["2026-10-22", "OK", false], ["2026-10-23", "Closed", false],
      ["2026-10-24", "Good", true], ["2026-10-25", "OK", false], ["2026-10-26", "OK", false]]);
    expect([shut.days![1]!.closed, shut.days![1]!.label, shut.days![2]!.closed]).toEqual([true, "Tomorrow, Fri 23 Oct: Closed.", undefined]);
    // closed on some of the parts it can be on: not said, and not marked; not known yet: no day is marked
    const partly = on(new Map([["2026-10-23", "partly"]])).days![1]!;
    expect([partly.read, partly.best, partly.closed]).toEqual(["Good", false, undefined]);
    expect(best("unknown")).toEqual([]);
    expect(best(new Map(days.map((d) => [d, "closed" as const])))).toEqual([]);
  });

  it("(T2035) with no rated visit: the day closest to the visit is an open one, and a closed day's tile says Closed, with no colour", () => {
    const none = rateVisit(FIRST, "s1", null, NOW);
    const v = likeVisitView(none, FETCHED, false, NOW, null, "metric", new Map([["2026-10-22", "closed"]]));
    expect([v.mode, v.days!.map((d) => [d.read, d.best])]).toEqual(["like", [["Closed", false], ["Very similar", true],
      ["Very similar", false], ["Very similar", false], ["Very similar", false]]]);
    const row = nextDaysState(v, "Chilliwack River");
    const tiles = row?.state === "ready" ? row.vm.tiles.map((t) => [t.state, t.said, t.percentile, t.on]) : [];
    expect(tiles.slice(0, 2)).toEqual([["missing", "Closed", null, false], ["sure", undefined, 1, true]]);
  });

  it("(T2088) a day closed to this angler is never the best; the Rules page's note stands over the days, and the day's label says it, never \"Closed\"", () => {
    const f: LikeFetched = { ...FETCHED, flow: { ...FETCHED.flow, "2026-10-23": 0.8 } };
    const note = (s: string): CaveatVM => ({ kind: "angler", hot: true, title: "⚠ Closed to some anglers", calm: null, later: null,
      items: [{ what: [{ t: "text", s }], where: null, rule: null, fish: null, book: [] }] });
    const all: SpotRules = new Map(days.map((d) => [d, note("16 and over")]));
    const v = likeVisitView(SPOT, f, false, NOW, undefined, "metric", all);
    expect(v.days!.map((d) => [d.read, d.best, d.closed, d.barred, d.spotDay!.note])).toEqual(
      ["Good", "OK", "Good", "Good", "Good"].map((read) => [read, false, undefined, true, null]));
    expect(v.days![0]!.label).toBe("Today, Thu 22 Oct: about 4.0 of 5, good, from 3 rated visits. Closed to some anglers.");
    expect(v.barred).toEqual(note("16 and over"));
    // no rated visit (Idlewild's "Very similar"): the same note, and no other line over the days when it is so on each
    const like = (rules: SpotRules) => likeVisitView(rateVisit(FIRST, "s1", null, NOW), FETCHED, false, NOW, null, "metric", rules);
    const line = (x: LikeVisitView) => { const n = nextDaysState(x, "Idlewild Lake"); return n?.state === "ready" ? n.vm.sentence : null; };
    expect([like(all).days!.map((d) => [d.read, d.best, d.basis]), like(all).barred, line(like(all))])
      .toEqual([Array(5).fill(["Very similar", false, null]), note("16 and over"), ""]);
    const one = like(new Map<string, "closed" | CaveatVM>([["2026-10-22", note("a")], ["2026-10-24", "closed"]]));
    expect([one.days!.map((d) => [d.best, d.barred]), one.barred, line(one)]).toEqual(
      [[[false, true], [true, undefined], [false, undefined], [false, undefined], [false, undefined]], note("a"), "Fri looks most like your visit: Much the same as your visit."]);
    // MUTATION: `imperialDeep` left out -> kilometres only, where the Rules page says both
    const KM = note("without a licensed guide — 1.5 km upstream of the Zymoetz River confluence");
    const far = (units: Units) => [SPOT, rateVisit(FIRST, "s1", null, NOW)].map((s) =>
      likeVisitView(s, f, false, NOW, null, units, new Map([["2026-10-22", KM]])).barred);
    expect(far("imperial")).toEqual(Array(2).fill(note("without a licensed guide — 1.5 km (0.9 mi) upstream of the Zymoetz River confluence")));
    expect(far("metric")).toEqual([KM, KM]);
    // a day that is not drawn says nothing; nor does a water open to this angler
    expect([like(new Map([["2026-10-19", note("a")]])).barred, like("none").barred, like("unknown").barred]).toEqual([undefined, undefined, undefined]);
  });

  it("(T1989) a day with no flow forecast says at its top that the score is the weather's alone, with its cap; a day with one says nothing", () => {
    const some: LikeFetched = { ...FETCHED, flow: { "2026-10-22": 0.42, "2026-10-23": 0.17, "2026-10-25": 0.17 },
      flowModels: { "2026-10-23": { model: "CLEVER" }, "2026-10-25": { model: "ELF", lowWater: true } } };
    const notes = (spot: typeof SPOT, f: LikeFetched) => likeVisitView(spot, f, false, NOW).days!.map((d) => d.spotDay!.note);
    const WEATHER = "No flow forecast for this day. The score uses weather only, so it gives 4 stars at most.";
    const ELF = "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.";
    expect(notes(SPOT, some)).toEqual([null, null, WEATHER, ELF, WEATHER]);
    // (T2117) the river page's sentence where the forecast starts far from the reading, before the low-water model's
    const UNSURE = "The app is not sure of this forecast. It starts far from today's reading.";
    expect(notes(SPOT, { ...some, flowModels: { "2026-10-23": { model: "CLEVER", far: true }, "2026-10-25": { model: "ELF", lowWater: true, far: true } } }))
      .toEqual([null, UNSURE, WEATHER, `${UNSURE} ${ELF}`, WEATHER]);
    expect(likeVisitView(SPOT, some, false, NOW).days![2]!.spotDay!.factors.some((x) => x.startsWith("Flow"))).toBe(false);
    // no gauge: neither the visit nor the day has a flow
    const dry = { ...FIRST, visits: FIRST.visits.map((v) => ({ ...v, reading: null })) };
    expect(notes(dry, { ...FETCHED, flow: null, flowNow: null })).toEqual(Array(5).fill(WEATHER));
    // the day has a flow, the visits do not: no cap
    expect(notes(dry, some)[0]).toBe("No flow to compare. The score uses weather only.");
  });

  it("one rated visit: its rating, resting on 1; nothing rated: compared with the shown visit, and how to rate said", () => {
    const one = likeVisitView(FIRST, FETCHED, false, NOW);
    expect([one.mode, one.days![0]!.score, one.days![0]!.basis]).toEqual(["predict", "5.0★", "From 1 rated visit"]);
    const none = rateVisit(rateVisit(rateVisit(SPOT, "s1", null), "v1", null), "v2", null);
    const like = likeVisitView(none, FETCHED, false, NOW, "v1");
    expect([like.mode, like.best, like.hint, like.visit?.sub]).toEqual(["like", "Closest to your visit",
      "Rate your visits to see how good each coming day may be by your own ratings.", "Sat 12 Sep"]);
    expect(like.days![0]!.score).toBe("81%");
    expect(likeVisitView(none, FETCHED, false, NOW).visit?.sub).toBe("Sat 10 Oct");   // no visit shown: the latest
  });

  it("(T1317 E) a spot with no visit: no day compared and nothing made up, said plainly, the forecast row's \"none\"", () => {
    const bare = { ...SPOT, visits: [] };
    const v = likeVisitView(bare, FETCHED, false, NOW);
    expect([v.mode, v.visit, v.days, v.hint, v.age, v.note]).toEqual(["like", null, null, null, null,
      "No visit is saved here yet. The app cannot compare the next days. Add a visit and rate it."]);
    expect(nextDaysState(v, "Vedder River")).toEqual({ state: "none",
      line: "No visit is saved here yet. The app cannot compare the next days. Add a visit and rate it." });
  });
});
