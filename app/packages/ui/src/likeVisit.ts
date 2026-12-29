/**
 * "Like your visit?" (T51): what a saved spot's forecast strip draws, decided here (rule 25), and the hook that keeps
 * it — the last fetched forecast read from the device at once (offline works, and says how old it is), then fetched
 * fresh when online.
 *
 * Every word and every number is core's (`likeDay` and its words); the inputs are `@app/data/spots`'. This only
 * chooses which, in order.
 */
import { useUnits } from "./units";
import { useBcToday } from "./today";
import { useEffect, useMemo, useState } from "react";
import { bestDate, imperialDeep, isRating, RATING, LIKE_WORDS, likeAgeLine, likeBiggest, likeDay, localDate, likeDayHead, likeDayHeadSaid, likeDayLabel, likeDays, likeNothingThen, likeScoreText,
         likeDoubts, likeVisitHead, oneBarred, PREDICT_WORDS, SPOT_DAY_WORDS, WORDS, predictDay, predictLabel, predictReasons, predictText, ratingWord, starsText,
         visitDateText, type CaveatVM, type Units } from "@app/core";
import { comingConditions, fetchLike, latestVisitId, NOTHING_FETCHED, readLike, spotVisits, visitConditions, visitHour,
         visitSpot, writeLike, type LikeFetched, type LikeSources, type LikeStore, type Spot,
         type VisitSpot } from "@app/data/spots";
import type { Connectivity } from "./imagery";
import type { SpotRules } from "./spotRules";

export interface LikeDayVM {
  date: string;
  /** "Today" / "Tomorrow" / "Sat", over "24 Oct". */
  top: string;
  sub: string;
  /** "82%", or a dash. */
  score: string;
  /** (T1317) how alike, 0-1 (the likeness over 100, or the predicted rating over the scale): the forecast-row tile's place on its ramp; null with no score */
  fraction?: number | null;
  /** "Very similar" / "Similar" / "Different"; null with no score. */
  read: string | null;
  /** why flow is not in the score ("No flow forecast for this day: scored on the weather only.") — T284; "low-water model" when ELF forecast the day's flow (T171). */
  basis: string | null;
  /** (T284) The marked day, at most one: compared with one visit, the day most like it (the earlier on a tie); predicted, core's `bestDate` (T2032). */
  best: boolean;
  /** (T2035) the spot's water is closed to all fishing that day: `read` is "Closed" and `best` is false */
  closed?: true;
  /** (T2088) the water is closed to this angler that day, not to all: never `best`, and said in `label` */
  barred?: true;
  /** (T284) One short plain reason per factor that was scored: "Air temperature: 4° cooler". */
  reasons: string[];
  /** (T819 item 9) the row's one line: the single biggest difference from the visit (core `likeBiggest`); null: none scored */
  lead: string | null;
  /**
   * (T1476) The predicted day's raw parts for the day pane: how many rated visits it rests on, the closest one, whether even
   * that one is far, and the factor lines alone ("Rain in the 3 days before: 68.3 mm wetter"; the pane's rows). A later fish
   * prediction gives its factors here in the same form. Absent: the one-visit mode.
   */
  spotDay?: { rests: number; closest: { stars: string; date: string; pct: number } | null; far: boolean; /** (T1989) flow is not in the score, or is a low-water model's: said at the top */ note: string | null; factors: string[] };
  /** The day said whole (a screen reader, a test). */
  label: string;
  /** What a tap shows: why flow is out (if it is), then each factor's line. */
  why: string[];
}

export interface LikeVisitView {
  /**
   * (T294) "predict": the days read against EVERY rated visit, a predicted rating each (core `predictDay`); "like": no
   * visit is rated, so the days are compared with one visit, as T51 / T284 did.
   */
  mode: "like" | "predict";
  heading: string;
  intro: string;
  /** (T294) The mark on the best day: "Closest to your visit", or "Best going by your ratings". */
  best: string;
  /** (T294) A line under the days: how to get a prediction (nothing rated), or which visits were left out (unrated). */
  hint: string | null;
  /** The visit (or the rated visits) the days are compared with; null: the spot has no visit (T1317 E). */
  visit: { top: string; sub: string; label: string } | null;
  /** Null when the visit recorded nothing to compare with (`note` says so). */
  days: LikeDayVM[] | null;
  note: string | null;
  /** (T2088) Who may not fish here on some of the days, and when: the Rules page's own note, drawn over the days. Absent: nothing to say. */
  barred?: CaveatVM;
  /** How old the forecast is, or that it has not been fetched; null: nothing is fetched for a spot with no visit (T1317 E). */
  age: string | null;
}

/** (T2035) A closed day as it is drawn: "Closed" for its word, whatever its score is. */
const closedDay = (d: LikeDayVM, now: number): LikeDayVM =>
  ({ ...d, closed: true, read: SPOT_DAY_WORDS.closed, label: `${likeDayHeadSaid(d.date, now)}: ${SPOT_DAY_WORDS.closed}.` });

/** (T2035) The days that may be marked: none while the rules are not known, and never one the rules close, on any part
 *  the spot can be on; (T2088) nor one closed to this angler, nor one after the book's last day (`spotRules.ts`). */
const markable = <T extends { date: string }>(days: readonly T[], rules: SpotRules): T[] =>
  (rules === "unknown" ? [] : rules === "none" ? [...days] : days.filter((d) => !rules.has(d.date)));

/** (T2088) The Rules page's note on a day closed to this angler and not to all (`spotRules.ts`); the day keeps its score and word. */
const barredOn = (rules: SpotRules, date: string): CaveatVM | null => {
  const said = typeof rules === "string" ? undefined : rules.get(date);
  return typeof said === "object" ? said : null;
};
const barredDay = (d: LikeDayVM): LikeDayVM => ({ ...d, barred: true, label: `${d.label} ${WORDS.ANGLER_SAID}.` });
/** The one note over the days, of the days drawn; its distances in the reader's units, as the Rules page's (core `buildRegsPage`). */
const barredView = (days: readonly { date: string }[], rules: SpotRules, units: Units): Pick<LikeVisitView, "barred"> => {
  const barred = oneBarred(days.flatMap((d) => barredOn(rules, d.date) ?? []));
  return barred ? { barred: imperialDeep(barred, units) } : {};
};

const isClosed = (rules: SpotRules, date: string): boolean => typeof rules !== "string" && rules.get(date) === "closed";

/** The older of the two halves' fetch times: the forecast is as old as its oldest half. */
const oldest = (f: LikeFetched): number | null => {
  const t = [f.weatherAt, f.flowAt].filter((v): v is number => v !== null);
  return t.length ? Math.min(...t) : null;
};

/**
 * The strip for a spot. (T294) With any visit rated, every coming day is read against every rated visit and predicted
 * from their ratings (`predictView`); with none, it compares the days with visit `shown` (default the latest), as before.
 */
export function likeVisitView(spot: Spot, f: LikeFetched, offline: boolean, now: number,
                              shown?: string | null, /** (T1458) the reader's units */ units: Units = "metric",
                              /** (T2035) what the rules say of the days (`useSpotRules`) */ rules: SpotRules = "none"): LikeVisitView {
  // (T1317 E) NO VISIT: nothing to compare the days with, said plainly (the forecast row's "none" line); never a made-up day
  const latest = latestVisitId(spot);
  if (latest === null) return { mode: "like", heading: LIKE_WORDS.heading, intro: LIKE_WORDS.intro, best: LIKE_WORDS.best,
                                hint: null, visit: null, days: null, note: LIKE_WORDS.noVisit, age: null };
  const visits = spotVisits(spot).map((v) => visitSpot(spot, v.id));
  const rated = visits.filter((v) => isRating(v.rating) && !likeNothingThen(visitConditions(v)));
  if (rated.length) return predictView(rated, visits.length - rated.length, f, offline, now, units, rules);
  const one = likeOne(visitSpot(spot, shown ?? latest), f, offline, now, units, rules);
  return { ...one, hint: PREDICT_WORDS.rateToPredict };
}

/** (T294) The coming days predicted from the rated visits, each scored with T284's `likeDay` at its own hour. */
function predictView(rated: VisitSpot[], unrated: number, f: LikeFetched, offline: boolean, now: number, units: Units, rules: SpotRules): LikeVisitView {
  const list = rated.map((v) => `${starsText(v.rating!)} ${visitDateText(v.visitedAt, now)}`).join(" · ");
  const scored = comingDays(now, rated.map((v) => v.visitedAt)).map((date) => predictDay(date, rated.map((v) => {
    const hour = visitHour(v);
    const that = comingConditions(f, [date], hour)[0]!;
    return { id: v.visitId, visitedAt: v.visitedAt, rating: v.rating!,
             day: likeDay(visitConditions(v), that, { today: !!f.flowNow && date === f.flowNow, hour, units }) };
  })));
  const best = bestDate(markable(scored, rules));
  const days = scored.map((p): LikeDayVM => {
    const h = likeDayHead(p.date, now);
    const rests = p.value === null ? PREDICT_WORDS.noScore : PREDICT_WORDS.restsOn(p.rests);
    const vm: LikeDayVM = { date: p.date, top: h.top, sub: h.sub, score: predictText(p), fraction: p.value === null ? null : p.value / RATING.max,
             read: p.value === null ? null : ratingWord(p.value),
             basis: p.far ? `${rests}. ${PREDICT_WORDS.far}` : rests,
             best: p.date === best,
             reasons: predictReasons(p, now),
             lead: p.top ? likeBiggest(p.top.day.factors) : null,
             label: predictLabel(p, now),
             spotDay: { rests: p.rests, far: p.far, note: p.note,
                        closest: p.top ? { stars: starsText(p.top.rating), date: visitDateText(p.top.visitedAt, now), pct: p.top.day.score! } : null,
                        factors: p.top ? p.top.day.factors.flatMap((f) => (f.plain === null ? [] : [f.plain])) : [] },
             why: p.top ? [...(p.top.day.note ? [p.top.day.note] : []), ...p.top.day.factors.map((x) => x.line),
                           ...likeDoubts(p.top.day)] : [] };
    return isClosed(rules, p.date) ? closedDay(vm, now) : barredOn(rules, p.date) ? barredDay(vm) : vm;
  });
  return { mode: "predict", heading: LIKE_WORDS.heading, intro: PREDICT_WORDS.intro, best: PREDICT_WORDS.best,
           hint: unrated ? PREDICT_WORDS.unratedLeftOut(unrated) : null,
           visit: { top: PREDICT_WORDS.top, sub: list, label: `${PREDICT_WORDS.top}: ${list}.` },
           days, note: null, ...barredView(days, rules, units), age: likeAgeLine(oldest(f), now, offline) };
}

/**
 * (T819 item 9) THE COMING DAYS, without today when a visit compared was today: a visit made today compared with today
 * read "100%, everything the same" — itself, not a coming day.
 */
function comingDays(now: number, visits: readonly number[]): string[] {
  const on = new Set(visits.map((t) => localDate(t)));
  return likeDays(now).filter((d, i) => i > 0 || !on.has(d));
}

/** One visit against the coming days (T51 / T284). */
function likeOne(spot: VisitSpot, f: LikeFetched, offline: boolean, now: number, units: Units, rules: SpotRules): LikeVisitView {
  const then = visitConditions(spot);
  const v = likeVisitHead(spot.visitedAt, now);
  const visit = { ...v, label: `${v.top}, ${v.sub}: the day the others are compared with.` };
  const base = { mode: "like" as const, heading: LIKE_WORDS.heading, intro: LIKE_WORDS.intro, best: LIKE_WORDS.best,
                 hint: null, visit, age: likeAgeLine(oldest(f), now, offline) };
  if (likeNothingThen(then)) return { ...base, days: null, note: LIKE_WORDS.nothingThen };
  const hour = visitHour(spot);
  const days = comingDays(now, [spot.visitedAt]);
  // "now" only for the day the gauge's reading is for — never a forecast for today read off yesterday's feed
  const scored = comingConditions(f, days, hour).map((c) => likeDay(then, c, { today: !!f.flowNow && c.date === f.flowNow, hour, units }));
  const may = markable(scored, rules);
  const top = may.reduce<number | null>((m, d) => (d.score !== null && (m === null || d.score > m) ? d.score : m), null);
  const closest = top === null ? null : may.find((d) => d.score === top)!.date;
  const vms = scored.map((d): LikeDayVM => {
    const h = likeDayHead(d.date, now);
    const vm: LikeDayVM = { date: d.date, top: h.top, sub: h.sub, score: likeScoreText(d), fraction: d.score === null ? null : d.score / 100,
             read: d.read ? LIKE_WORDS.reads[d.read] : null,
             // under the score: "weather only" with no flow, "low-water model" when ELF forecast the flow (T171)
             basis: d.basis === "weather" ? d.note ?? LIKE_WORDS.weatherOnly : d.caveat ? LIKE_WORDS.lowWater : null,
             best: d.date === closest,
             // (T2117) the river page's doubt of the forecast, right under what is said of the flow
             reasons: d.factors.flatMap((x) => (x.plain === null ? [] : x.key === "flow" && d.unsure ? [x.plain, d.unsure] : [x.plain])),
             lead: likeBiggest(d.factors),
             label: likeDayLabel(d, now),
             why: [...(d.note ? [d.note] : []), ...d.factors.map((x) => x.line), ...likeDoubts(d)] };
    return isClosed(rules, d.date) ? closedDay(vm, now) : barredOn(rules, d.date) ? barredDay(vm) : vm;
  });
  return { ...base, days: vms, note: null, ...barredView(vms, rules, units) };
}

/**
 * The strip for one saved spot. `spot` null (no spot open): nothing, and nothing fetched. The last fetched forecast is
 * read from `store` at once; then both halves are fetched (`fetchLike`) and kept — a half that could not be reached
 * stays as last fetched, and the view says it is offline.
 */
export function useLikeVisit(spot: Spot | null, sources: LikeSources, store?: LikeStore,
                             now: () => number = Date.now, connectivity?: Connectivity,
                             /** (T294) the visit shown, compared with while no visit is rated; absent: the latest */
                             shown?: string | null,
                             /** (T2035) what the rules say of the coming days */ rules: SpotRules = "none"): LikeVisitView | null {
  const id = spot?.id ?? null;
  const [state, setState] = useState<{ id: string | null; f: LikeFetched; offline: boolean }>(
    { id: null, f: NOTHING_FETCHED, offline: false });
  // "refreshes when online" (T51 acceptance): a strip that could not reach the forecast asks again the moment the
  // device says it is back, not only the next time the spot is opened
  const [retry, setRetry] = useState(0);
  const offline = state.offline;
  useEffect(() => {
    if (!spot || !offline || !connectivity?.watches) return;
    return connectivity.subscribe((up) => { if (up) setRetry((n) => n + 1); });
  }, [id, offline, connectivity]);
  // (T1701) the day turns under an open page: the days are named, and the forecast asked for, again
  const today = useBcToday();
  const { weather, feed } = sources;
  const bare = spot !== null && spot.visits.length === 0;
  useEffect(() => {
    if (!spot) return;
    let live = true;
    const had = readLike(store, spot.id);
    setState({ id: spot.id, f: had, offline: false });
    // (T1317 E) a spot with no visit has nothing to compare the forecast with: nothing is fetched
    const latest = latestVisitId(spot);
    if (latest === null) return;
    // the place and its station are every visit's; read through the latest (the one the spot opens on)
    void fetchLike(visitSpot(spot, latest), had, { weather, feed }, now()).then(({ fetched, offline }) => {
      if (!live) return;
      writeLike(store, spot.id, fetched);
      setState({ id: spot.id, f: fetched, offline });
    });
    return () => { live = false; };
    // a spot's place, station and record do not change while it is open; its id is what a new fetch is for, and its first
    // visit (one added to a spot that had none: now there is something to compare with)
  }, [id, bare, weather, feed, store, retry, today]);
  const units = useUnits();   // (T1458) the comparison's weather in the reader's units
  return useMemo(() => (spot && state.id === spot.id ? likeVisitView(spot, state.f, state.offline, now(), shown, units, rules) : null),
                 [spot, state, shown, units, today, rules]);
}
