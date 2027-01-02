/**
 * A donor panel plus today's readings → one answer.
 *
 * IN `@app/data` AND NOT IN THE HOOKS, because three different callers need it and one of
 * them is not a screen: the map colours from it, the sheet reads from it, and `captureSpot`
 * freezes it into a saved spot. A spot recorded from a second implementation is a spot that
 * disagrees with the app that produced it — which is exactly what happened, twice, before
 * this moved.
 *
 * DECIDES NOTHING ITSELF (rule 25): the arithmetic is `estimate` in core, shared with the
 * pipeline and pinned to it by `tools/one-formula.test.ts`. This is the join and the
 * ordering the screen displays in — which is the SAME ordering the arithmetic used, so the
 * table and the number above it can never disagree.
 */
import { answering, changeKind, changeRatio, CORE_MEMBERS, donorCounted, forecastFits, isAhead, lakeDamped, leaderOf, leadShares, recordYears, shownParameter, trustFor, weightFactors, type Answer,
         type AheadWhy, type Contribution, type NearRule, type TrustClass } from "@app/core";
import type { BelowDam, Panel, PanelRoute, RiseWarning, StationId } from "./index";

/** One row of the table under the answer — a donor, and what it contributed. */
export interface DonorRow {
  station: StationId;
  role: "up" | "down";
  /** 0–1, this donor's own percentile today. Null when it is not reporting. */
  percentile: number | null;
  /** Its share of the answer, 0–1, normalised across the panel — with this water's own gauge leading where one may
   *  (`lead`, core's `leadShares`), exactly as the answer above the table was computed. */
  weight: number;
  /** How many times bigger the larger of the two catchments is. Always ≥ 1. */
  areaRatio: number;
  /** The DONOR's own catchment, km². Half of the ratio, and worth saying out loud: a
   *  reader can check a claim about size against two numbers and cannot against one. */
  areaKm2: number;
  trust: TrustClass;
  years: number;
  /** A dam governs this station's water — see `PanelMember.regulated`. */
  regulated: boolean;
  /** On the same blue line as this reach — see `PanelMember.sameRiver`. */
  sameRiver: boolean;
  /** (T296) `true` only: its route crosses a lake (`PanelMember.throughLake`) — so a frozen answer keeps it. */
  throughLake?: true;
  /** (T2143) A gauge nearby: its share before the others are counted (`PanelMember.near`). Absent: a donor of the panel. */
  near?: number;
  /** (T2146) In a SAVED answer only, and only where its shares do not show it: this gauge's `PanelMember.lead`, for the next visit. */
  lead?: number;
  /**
   * Why this donor is worth what it is worth, before normalising — the three factors the
   * model multiplies. Carried so a screen can show the working rather than assert a
   * percentage: `share × role × record`, then divided by the panel's total.
   */
  factors: { share: number; role: number; record: number };
  /** Where it is and how the water reaches it. Absent until `useRoutes` resolves. */
  route?: PanelRoute;
  /**
   * When the station last reported, as the feed's index says (ISO). Absent where the index does not carry the
   * station: a quiet gauge then says its last report is not known rather than inventing one (owner 2026-10-21).
   */
  observedAt?: string;
  /**
   * `false` only: the feed's index lists ECCC's real-time stations (`listed`) and this one is not among them, so the
   * row says "not a real-time gauge" rather than "not reporting". Absent when it is listed, or when an older index
   * carries no list (every station then reads as listed — today's words).
   */
  realtime?: false;
  /**
   * `true` only: the station's own file was asked (`withLastReports` in @app/ui) and holds no data at all, so the
   * silent line says it "has never reported". Absent where nobody asked, or the file said when (`observedAt`).
   */
  noData?: true;
  /** Why it has no percentile on the day ahead asked about (`aheadWhy`, T157); absent otherwise. */
  aheadWhy?: AheadWhy;
  /** Today, the other quantity is the only one it reports (`otherOnly`, T567): which; absent otherwise. */
  otherOnly?: Quantity;
  /** (T1950) The phone has no signal and this member's reading grew too old since: when the readings it holds were written (the index's `noSignal`). */
  noSignal?: string;
  /** (T2022) With no signal at any gauge here: this one counted in the answer when the phone last asked. The box keeps to it. */
  answered?: true;
  /** (T1845) Today, ice can make its reading too high, so it is not ranked (the index's `ice`); absent otherwise. */
  ice?: true;
  /**
   * `true` only, under Change: this member's expected change is the low-water model's alone (the feed's
   * `change.lowWater`, T144: ELF, no flood model reaches it), so the answer it counts in carries the caveat (T157).
   */
  lowWater?: true;
  /** (T1841) `true` only, under a day ahead or Change: this member's forecast starts far from its reading (the feed's `far` on the change, or on that day's flow). */
  far?: true;
  /** (T1866) `true` only, there too: the two flood forecasts of the day speak against each other (the feed's `apart`). */
  apart?: true;
  /** (T1862) Under Change: the day by which this member rises a lot before it falls a lot (the feed's `change.thenFalls`); absent otherwise. */
  riseThenFall?: string;
  /** (T1903) Under Change: the last day this member's forecast reaches (the feed's `change.ends`); absent otherwise, and on an older feed. */
  forecastEnds?: string;
  /** (T1956) Under Change: the day this member's forecast compares with, on a phone that has had no news since; absent while that is today. */
  changeFrom?: string;
}

export interface PanelAnswer {
  answer: Answer;
  rows: readonly DonorRow[];
  /** The TARGET's catchment, km². The other half of every ratio in `rows`. */
  areaKm2: number | null;
  /**
   * Whether `route` on the rows has been RESOLVED — true even when it resolved to nothing.
   *
   * A caller that frames a map around the donors has to tell "no routes yet" from "no
   * routes at all", and the rows cannot: both look like `route: undefined`. Framing on the
   * first is how a map ends up locked to a camera fitted around a single point, because a
   * map reads its opening camera once and never again.
   */
  routesReady: boolean;
  /**
   * (T380) Under Change only, and only where BOTH answer: the section's percentile today (the Now view's own answer)
   * and at the change's extreme (the members' `change.percentile`, through the same pathway), 0–1.
   */
  changeEnds?: { from: number; to: number };
  /** (T2165) From the feed's own list: the line that says what the estimate rests on, and the credits its model asks for while it counts. */
  basis?: { readonly note: string | null; readonly credits: readonly string[] };
  /** (T2169) Where no forecast answers: the forecast asked, when one is picked. */
  model?: string;
  /** (T2143) `true` only: this water has no gauge at all, and the answer comes from other rivers (`Panel.alone`). */
  alone?: true;
}

/** (T380) What a member is asked: a horizon, or under Change the percentile at its extreme (never a chip or a map). (T2022) `changeWhole`: the change, one whose day is past too. */
export type Asked = Horizon | "changeEnd" | "changeWhole";

/**
 * How far ahead the map and the sheet are looking. 0 is now. DEFINED IN CORE beside the
 * words for each day (`HORIZON_LABELS`), so the list and its labels are one table.
 */
export { HORIZONS, type Horizon } from "@app/core";
import type { Horizon } from "@app/core";

/**
 * What the map or the sheet is asking about — ONE physical quantity, province-wide.
 *
 * There used to be a third value, `both`, meaning "whichever quantity this station itself
 * measures". Within one station that was sound and it coloured the most water. Across the
 * FIELD it was not: the map paints every station on one ramp, so a discharge percentile at
 * one gauge sat beside a stage percentile at the next with nothing saying which was which.
 *
 * MEASURED, on the 358 stations publishing both on 2026-09-04: the two percentiles differ
 * by a median of 11.6 points, agree within 5 points only 28% of the time, and disagree by
 * more than 25 points at 84 stations. 08LB024 read p5 by discharge and p95 by level — the
 * lowest flows on record or the highest, for the same river on the same day. A reader
 * comparing two rivers was sometimes comparing two different questions.
 *
 * So the mode is now the reader's, not the publisher's. What it costs is honest and small:
 * 61 stations report level only and go grey under Flow, 12 report discharge only and go
 * grey under Level. Grey means "no reading of the thing you asked about", which is true.
 */
export type Quantity = "discharge" | "level";

/** `model` ran the discharge (else the level); `levelModel` only where the level came from another run (T143 review);
 *  `move` (T1299) the day's flow over the day before, flow only (`dayMove`). */
type Ahead = Record<string, { discharge?: number; level?: number; model?: string; levelModel?: string; move?: number; far?: true; apart?: true }>;

/**
 * A station's EXPECTED CHANGE over the next ten days (T52, the feed's `change`, the feeds worker's `stationChange`): the
 * largest move its forecast expects, read day by day (T144: the flood models combined, else ELF). FLOW ONLY. `discharge` is the ratio to today's flow
 * CODED for the donor pathway (core `changeRatio` decodes it); the rest is what the run said, for the words.
 */
export interface StationChange {
  discharge: number;
  /** The models behind it (T144, the publisher's `change_source`): CLEVER and COFFEE together, one alone, or ELF. */
  models: readonly string[];
  /** Only the low-water model (ELF) spoke. */
  lowWater?: true;
  /** (T1841) A model behind it stands 1.5 times or more from the gauge's reading now (the publisher's `FAR_START_RATIO`). */
  far?: true;
  /** (T1866) The two flood forecasts stand 4 times or more apart on `day`. */
  apart?: true;
  dir: "rise" | "fall" | "both" | "steady";
  /** (T1862) `ratio` and `day` are a big rise's, and a big fall comes after it. */
  thenFalls?: true;
  /** (T1903) The last day of the forecasts it is read from: COFFEE's fifth, CLEVER's tenth. Absent in an older feed. */
  ends?: string;
  /** (T1956) NEVER IN A PUBLISHED FILE: `ageIndex` writes it on a change read on a later day than it was made: the day `ratio` compares with. */
  from?: string;
  ratio: number;
  day: string;
  /**
   * (T380) That day's percentile for ITS date, from the same combined days as the ratio; absent where the station has
   * no envelope. The donor pathway carries it (`reading(row, q, "changeEnd")`) for "from the 5th … to about the 95th".
   */
  percentile?: number;
  /** spike: back within half by a later day; step: held to the last day; open: the extreme IS the last day read. */
  shape: "spike" | "step" | "open";
  back?: string;
}

/**
 * EVERY FORECAST DAY'S DISCHARGE PERCENTILE (T171; the publisher's `change.forecast_days`): the ten Centre days after
 * the feed's today, `from` first. Each day is the models' daily mean ranked against that day's envelope, joined by the
 * publisher's one combination (`change.combine_day`, T177: CLEVER and COFFEE together where both reach the day — `model`
 * then reads "CLEVER+COFFEE" — one alone where only it does; else ELF). The app reads the name only to tell an ELF day.
 * `lowWater` lists the
 * indexes of the days ELF made (absent: none). A day no model can rank is null in both lists. Flow only.
 */
export interface AheadDays {
  from: string;
  discharge: readonly (number | null)[];
  model: readonly (string | null)[];
  lowWater?: readonly number[];
}

/** (T2165) One model point's row: read as a gauge's is (`reading`). */
export type PointRow = NonNullable<Index>["stations"][string];
type Index = { stations: Record<string, { percentile: number | null;
                                          discharge?: number | null;
                                          level?: number | null;
                                          parameter?: "discharge" | "level";
                                          /** (T830) The quantities the reading carries, ranked or not (publish `live_quantities`). */
                                          reports?: readonly ("discharge" | "level")[];
                                          /** (T1845) Ice can make this reading too high: nothing of it is ranked (publish `iceLifts`). */
                                          ice?: true;
                                          /** (T1950) No signal, and its reading grew too old since: when this index was written (`ageIndex`; never in a published file). */
                                          noSignal?: string;
                                          /** (T2022) Beside it: the ranks it had then (`ageIndex`; never in a published file). */
                                          lastRanks?: { discharge?: number; level?: number };
                                          /** (T2022) A rise or fall whose day is past, coded (`ageIndex`; never in a published file). */
                                          changePast?: number;
                                          /** (T1952) The flood forecast of this gauge is late or missing, so it has no `change` (the publisher's `floodLate`). Absent otherwise. */
                                          floodLate?: true;
                                          /** (T2082) A forecast runs here and can't tell if the river will rise or fall, so there is no `change` (the publisher's `changeUnknown`). Absent otherwise. */
                                          changeUnknown?: true;
                                          /** The station's last observation (ISO), from the feed. */
                                          observedAt?: string | null;
                                          /** (T1855) The gauge's own water temperature and when it was read (ISO); a reading too old is taken out. */
                                          temperatureC?: number | null;
                                          temperatureAt?: string | null;
                                          /** Forecast percentiles, keyed by days ahead. */
                                          ahead?: Ahead;
                                          /** Every forecast day's discharge percentile (T171); absent on an older feed. */
                                          aheadDays?: AheadDays;
                                          /** (T2169) How many days ago the day was that `ahead` was written for (`ageIndex`; never in a published file). Absent: none. */
                                          aheadAge?: number;
                                          /** (T2213) The gauge is below a dam, under every forecast alike; `warning`: the rise our own forecast warns of there. */
                                          dam?: BelowDam; warning?: RiseWarning;
                                          /** Whether any forecast run is held for it (the series is in its own file). */
                                          forecast?: boolean;
                                          /** The expected change over the next ten days (T52). Flow only. */
                                          change?: StationChange }>;
               /** The Province's forecast attribution, verbatim, when any run answered a change (T52). */
               forecastAttribution?: string;
               /** (T2169) The forecast models a reader can pick from, and the one the days above are of (absent: the publisher's mix). */
               models?: readonly string[]; model?: string;
               /** (T2169) Under the picked forecast the release's gauges nearby speak for days ahead too: for how many, and how far off such an answer usually is. */
               nearAhead?: NearAhead;
               /** (T2165) What the model points of the feed's own lists say (`httpFeed` lays them beside the index); absent without such a list. */
               points?: Record<string, PointRow>;
               /** ECCC's real-time station ids on the publishing run; absent on an older feed (= all listed). */
               listed?: readonly string[] } | null;

/**
 * One station's percentile for the day being asked about, in one quantity.
 *
 * NOW AND AHEAD ARE THE SAME KIND OF NUMBER and are read the same way — a percentile for
 * the date, ranked against the envelope for THAT date. That is what makes a forecast
 * horizon a parameter of this function rather than a separate screen: everything
 * downstream, the weights, the combine, the interval, the words, is identical.
 *
 * A horizon the model does not reach is null, never today's value: a map that silently
 * shows today when asked for Friday is worse than one that shows nothing.
 */
export function reading(row: NonNullable<Index>["stations"][string] | null | undefined,
                 quantity: Quantity, horizon: Asked): number | null {
  if (!row) return null;
  const q: "discharge" | "level" = quantity;
  // THE CHANGE VIEW (T52) reads the station's expected change — flow only, never a level: a ratio of stages is not a
  // ratio of water, and the publisher writes none.
  if (horizon === "change") return q === "discharge" ? row.change?.discharge ?? null : null;
  if (horizon === "changeWhole") return q === "discharge" ? row.change?.discharge ?? row.changePast ?? null : null;
  if (horizon === "changeEnd") return q === "discharge" ? row.change?.percentile ?? null : null;
  if (horizon === 0) {
    // `percentile` is the station's own default and `parameter` says which quantity it is
    // about, so it stands in for that one only — a level percentile read as a flow is
    // arithmetic across two units.
    return row[q] ?? (shownParameter(row) === q ? row.percentile ?? null : null);
  }
  return row.ahead?.[String(horizon)]?.[q] ?? null;
}

/**
 * (T1299) One station's flow on forecast day `day` over the day before (the feed's `ahead[day].move`, the worker's
 * `dayMoves`), or null: Now, Level (a ratio of stages is not a ratio of water), or a feed or day without one.
 */
export function dayMove(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity,
                        day: number): number | null {
  if (!row || quantity !== "discharge" || day < 1) return null;
  const m = row.ahead?.[String(day)]?.move;
  return typeof m === "number" && Number.isFinite(m) && m > 0 ? m : null;
}

/** (T2143) A river below a big dam where no gauge of its own transmits: the release's empty list (T2216: no other river speaks for it, in flow or in level). */
export const belowDam = (panel: Panel): boolean => !!panel.near && !panel.near.members.length && !panel.near.points?.length;
/** (T2216) The panel's own members that may speak: all, but below a big dam only those of the river itself. */
const ownMembers = (panel: Panel): Panel["members"] => (belowDam(panel) ? panel.members.filter((m) => m.sameRiver) : panel.members);

/** (T2143) THE PANEL AS ONE QUANTITY ASKS IT: under flow the gauges nearby where the panel has a list of them, else its own members. */
export function panelFor(panel: Panel, quantity: Quantity): Panel {
  const { near } = panel;
  if (!near) return panel;
  let got = asked.get(panel);
  if (!got) {
    const { near: _near, ...rest } = panel, level = { ...rest, members: ownMembers(panel) };
    asked.set(panel, (got = { level, discharge: { ...level, members: near.members, ...(near.alone ? { alone: true as const } : {}),
                                                         ...(near.points ? { points: near.points } : {}), ...(near.estimate ? { estimate: near.estimate } : {}) } }));
  }
  return got[quantity];
}
const asked = new WeakMap<Panel, Record<Quantity, Panel>>();

/** (T2143) Every station that may speak here, in flow or in level. */
export const panelStations = (panel: Panel): readonly StationId[] =>
  [...new Set([...(panel.near?.members ?? []), ...ownMembers(panel)].map((m) => m.station))];

/** (T2143) Does the panel's answer in this quantity come from gauges nearby? They speak for today; for a day ahead only as `covers` says. */
const nearby = (panel: Panel): boolean => panel.members.some((m) => m.near !== undefined);

/** (T2169) `days`: 1 to this many ahead. `plusMinus`: for each of those days, in points, the least the answer is said to be off. */
export interface NearAhead { readonly days: number; readonly plusMinus: readonly number[] }

/**
 * (T2165) Does a list of gauges nearby speak for this day? Under the publisher's mix the feed's own list says it itself, and one of the release
 * (T2143) never does. (T2169) Under a picked forecast that forecast says it (`NearAhead`), for either list, and never for Change; not where model
 * points count today (they have no such forecast, and a day without them would read as a rise or a fall nobody forecast).
 */
const covers = (panel: Panel, horizon: Asked, index: NonNullable<Index>): boolean => {
  if (index.model !== undefined) return typeof horizon === "number" && horizon <= (index.nearAhead?.days ?? 0) && !panel.points?.length;
  const e = panel.estimate;
  return !!e && (typeof horizon === "number" ? horizon <= e.days : e.change);
};
/** (T2169) the day of a picked forecast that is `horizon` days from now, counted from the day it was made: an older one is asked further ahead */
const leadOf = (row: NonNullable<Index>["stations"][string] | undefined, horizon: number): number => horizon + (row?.aheadAge ?? 0);
/** A member's own number for the day; none where a gauge nearby, its forecast an older one, would speak further ahead than that was tested for (a day past them all `covers` refuses). */
function memberReading(m: Panel["members"][number], index: NonNullable<Index>, quantity: Quantity, horizon: Asked): number | null {
  const row = index.stations[m.station];
  if (!row || (m.near !== undefined && index.nearAhead && typeof horizon === "number" && horizon > 0 && horizon <= index.nearAhead.days && leadOf(row, horizon) > index.nearAhead.days)) return null;
  return reading(row, quantity, horizon);
}
/** (T2165) How the feed's own list is counted on this day. One of the release is counted as T2143 has it. Ahead under a picked forecast, an answer is at least as far off as that forecast says of the oldest day it takes. */
function ruleOf(panel: Panel, horizon: Asked, index?: NonNullable<Index>): NearRule | undefined {
  const e = panel.estimate, near = index?.nearAhead;
  const off = near && typeof horizon === "number" && horizon > 0 && nearby(panel)
    ? Math.max(0, ...panel.members.flatMap((m) => (memberReading(m, index, "discharge", horizon) === null ? [] : [near.plusMinus[leadOf(index.stations[m.station], horizon) - 1] ?? 0]))) : null;
  if (!e) return off === null ? undefined : { pool: false, whole: Infinity, least: 0, plusMinus: off };
  // a model's points say nothing of a change
  const whole = [...panel.members, ...(typeof horizon === "number" ? panel.points ?? [] : [])].reduce((a, m) => a + (m.near ?? 0), 0);
  return { pool: e.pool, whole, least: e.least * whole, plusMinus: typeof horizon !== "number" ? null : off === null ? e.plusMinus[horizon] ?? null : Math.max(off, e.plusMinus[horizon] ?? 0) };
}

/**
 * Build the answer and its working from a panel and today's index.
 *
 * Exported and pure so it can be tested without a database or a network — the hook below
 * is only the fetching around it.
 */
export function answerFrom(whole: Panel | undefined, index: Index,
                           quantity: Quantity = "discharge",
                           horizon: Horizon = 0): PanelAnswer {
  if (!whole)
    return { answer: { ok: false, why: "no-station" }, rows: [], areaKm2: null,
             routesReady: false };
  const panel = panelFor(whole, quantity);
  if (belowDam(whole) && !panel.members.length)
    return { answer: { ok: false, why: "below-dam" }, rows: [], areaKm2: panel.areaKm2, routesReady: false };
  if (!index)
    return { answer: { ok: false, why: "offline" }, rows: [], areaKm2: panel.areaKm2,
             routesReady: false };

  /*
   * ONE QUANTITY FOR THE WHOLE PANEL, decided here rather than per donor.
   *
   * Combining donors means averaging their percentiles, and averaging a level percentile
   * with a discharge one produces a number that is not a claim about anything: a stage is
   * about one cross-section and moves when the channel does; a discharge is about the whole
   * river. The panel therefore asks every donor the same question, and a donor that cannot
   * answer it is absent rather than substituted.
   *
   * Measured on the Harrison: a lake gauge's level at the 40th percentile averaged with the
   * river's discharge at the 6th, disagreeing by more than MAX_USEFUL_SPREAD, so the panel
   * refused and the map drew "no baseline" — while the SAME reach coloured perfectly at
   * +1 day, because the forecast block carries discharge only and the level could not
   * intrude. Two different answers for one reach, an artefact of mixing units.
   *
   * THE QUANTITY ASKED FOR, AND NO SUBSTITUTE. This used to prefer discharge whenever any
   * donor had it and fall back to level otherwise, which was the right call while the
   * caller could say "both" — but it also meant a reader who asked for Level could be
   * answered in discharge without being told.
   *
   * DISCHARGE IS STILL THE ONLY TRANSFERABLE ONE, and that is a fact about the method, not
   * a preference: this carries a reading BETWEEN catchments by area ratio, and a stage does
   * not travel — two rivers at the same depth are not at the same anything. So a Level
   * panel answers only where the donors themselves report a level, and says nothing
   * elsewhere. Less water is coloured under Level than under Flow; the alternative is
   * answering a question that was not asked.
   */
  const chosen: "discharge" | "level" = quantity;

  const contributions = contributionsOf(panel, index, chosen, horizon);
  if (belowDam(whole) && !contributions.length)      // the river's own gauge is silent
    return { answer: { ok: false, why: "below-dam" }, rows: [], areaKm2: panel.areaKm2, routesReady: false };
  const { answer, stoodBack } = answerAt(panel, index, contributions, horizon);
  const raw: (DonorRow & { _w: number })[] = [];
  const listed = index.listed ? new Set(index.listed) : null;
  let at = 0;   // this member's index in `contributions`, which holds the reporting members in panel order
  for (const m of panel.members) {
    const row = index.stations[m.station];
    const own = memberReading(m, index, chosen, horizon);
    const why = aheadWhy(row, chosen, horizon);
    const other = otherOnly(row, chosen, horizon);
    const back = own !== null && panel.areaKm2 ? stoodBack.has(at++) : false;
    const ratio = panel.areaKm2 && m.areaKm2
      ? Math.max(panel.areaKm2, m.areaKm2) / Math.min(panel.areaKm2, m.areaKm2) : Infinity;
    const share = Number.isFinite(ratio) ? 1 / ratio : 0;
    const years = recordYears(m.years, chosen);    // the record of the quantity asked (T110)
    const f = m.near !== undefined ? { share: m.near, role: 1, record: 1 } : weightFactors(share, m.role, years, m.sameRiver);
    // A donor that is not reporting weighs NOTHING, but its factors are still real and are
    // still shown: "this gauge would have carried 60% of the answer and is quiet today" is
    // the most useful thing the table can say on a bad day.
    // A reserve member that stood back (core's `answering`) weighs nothing either: the answer above left it out.
    const w = own === null || back ? 0 : f.share * f.role * f.record;
    raw.push({ station: m.station, role: m.role, percentile: own, weight: 0,
               areaRatio: ratio, areaKm2: m.areaKm2, trust: trustFor(ratio).klass,
               years, regulated: m.regulated, sameRiver: m.sameRiver,
               ...(m.throughLake ? { throughLake: true as const } : {}),
               ...(m.near !== undefined ? { near: m.near } : {}),
               factors: f, _w: w,
               ...(row?.observedAt ? { observedAt: row.observedAt } : {}),
               ...(listed && !listed.has(m.station) ? { realtime: false as const } : {}),
               ...(why ? { aheadWhy: why } : {}),
               ...(other ? { otherOnly: other } : {}),
               ...(horizon === 0 && row?.noSignal ? { noSignal: row.noSignal } : {}),
               ...(horizon === 0 && row?.ice ? { ice: true as const } : {}),
               // (T157 review) only a member the answer counts: a reserve member that stood back is not part of "this change"
               ...(own !== null && !back && horizon === "change" && row?.change?.lowWater ? { lowWater: true as const } : {}),
               ...(own !== null && !back && marked("far", row, chosen, horizon) ? { far: true as const } : {}),
               ...(own !== null && !back && marked("apart", row, chosen, horizon) ? { apart: true as const } : {}),
               ...(own !== null && !back && horizon === "change" && row?.change?.thenFalls ? { riseThenFall: row.change.day } : {}),
               ...(own !== null && !back && horizon === "change" && row?.change?.ends ? { forecastEnds: row.change.ends } : {}),
               ...(own !== null && !back && horizon === "change" && row?.change?.from ? { changeFrom: row.change.from } : {}) });
  }
  /*
   * A DAY AHEAD THAT NO RUN REACHES is said as that. With no donor reading at the horizon
   * the combine would refuse with "no-station" — "no gauge close enough", which is false:
   * the gauges are there, their forecasts stop short (the +10 day often does, every day
   * ahead does out of season). Only for a horizon past now, and only where the panel could
   * otherwise answer (it has gauges and an area).
   */
  /*
   * EVERY MEMBER SILENT TODAY is said as that, too (owner 2026-10-22, "chosen live"): the panel is a ranked reserve of
   * every station that could describe this water, live or not, and which of them answers is the feed's business. With
   * none reporting the asked quantity the gauges are still there — "no-station" ("no gauge close enough") would be
   * false — so it is "no-record": none has a reading to rank. Nothing outside the panel is borrowed.
   */
  if (!contributions.length && panel.areaKm2 && panel.members.length) {
    const why = silentWhy(panel, index, chosen, horizon), rows: DonorRow[] = raw.map(({ _w, ...r }) => ({ ...r, weight: 0 }));
    return { answer: { ok: false, why }, rows: why === "no-signal" ? asLastAnswered(panel, index, chosen, rows) : rows,
             areaKm2: panel.areaKm2, routesReady: false, ...(why === "no-forecast" && index.model !== undefined ? { model: index.model } : {}), ...(panel.alone ? { alone: true as const } : {}) };
  }
  // THE SAME SHARES `estimate` USES: the usual weights of the members REPORTING now (a quiet one weighs 0, so the rest
  // re-normalise among themselves), with the leading own gauge — the best-ranked own one reporting — raised to its
  // share. A table that showed the plain weights under a led answer would contradict the number above it.
  // (T296) and the through-lake rule `estimate` applied: a member whose path crosses a lake counts for little (and
  // cannot lead) while one with no lake on its path reports
  const damped = lakeDamped(raw.map((r) => r._w), panel.members.map((m) => m.throughLake === true),
                            panel.members.map((m) => m.lead ?? 0));
  const ws = damped.weights;
  const gauges = ws.reduce((a, w) => a + w, 0), points = contributions.reduce((a, c, i) => a + (c.point && !stoodBack.has(i) ? c.near! : 0), 0);
  // (T2165) a model's points are no gauge and no row, and the gauges' shares leave theirs out
  const part = points ? gauges / (gauges + points) : 1;
  const shares = leadShares(ws, leaderOf(damped.leads, ws)).map((s) => s * part);
  const rows = raw
    .map(({ _w, ...r }, i) => ({ ...r, weight: shares[i]! }))
    .sort((a, b) => b.weight - a.weight);
  const ends = horizon === "change" && answer.ok ? changeEnds(panel, index) : null;
  return { answer, rows,
           areaKm2: panel.areaKm2, routesReady: false, ...(ends ? { changeEnds: ends } : {}), ...(panel.alone ? { alone: true as const } : {}),
           ...(panel.estimate ? { basis: { note: panel.estimate.note, credits: points ? panel.estimate.credits : [] } } : {}) };
}

/**
 * (T1560, owner 2026-12-13: "only the gauges that actually are used for the prediction should show up on the map") THE USUAL SHARES
 * OF A PANEL'S CORE, with no reading asked: the first `CORE_MEMBERS` members (the best four, the ones that carry the answer; the
 * reserve past them only answers when the core is silent or stands back, `contributionsOf`), each weighed exactly as `answerFrom`
 * weighs a reporting member (`weightFactors` over its catchment ratio, role and record in Flow; the lake damping; the own gauge's
 * leading share). A member whose weight is 0 (a record too short, no catchment area to compare) is not in the map. The same
 * numbers `answerFrom` gives when every core member reports; for the offline card, which has no readings.
 */
export function usualShares(whole: Panel): ReadonlyMap<StationId, number> {
  const panel = panelFor(whole, "discharge");
  if (nearby(panel)) {
    const all = panel.members.map((m) => ({ percentile: 0.5, role: m.role, areaKm2: m.areaKm2, years: m.years.discharge, sameRiver: m.sameRiver, near: m.near ?? 0 }));
    const back = answering(1, all, ruleOf(panel, 0)).stoodBack, used = panel.members.filter((_, i) => !back.has(i));
    const total = used.reduce((a, m) => a + m.near!, 0);
    return new Map(used.map((m) => [m.station, m.near! / total]));
  }
  const core = panel.members.slice(0, CORE_MEMBERS);
  const ws = core.map((m) => {
    const ratio = panel.areaKm2 && m.areaKm2 ? Math.max(panel.areaKm2, m.areaKm2) / Math.min(panel.areaKm2, m.areaKm2) : Infinity;
    const f = weightFactors(Number.isFinite(ratio) ? 1 / ratio : 0, m.role, recordYears(m.years, "discharge"), m.sameRiver);
    return f.share * f.role * f.record;
  });
  const damped = lakeDamped(ws, core.map((m) => m.throughLake === true), core.map((m) => m.lead ?? 0));
  const shares = leadShares(damped.weights, leaderOf(damped.leads, damped.weights));
  return new Map(core.flatMap((m, i) => (shares[i]! > 0 ? [[m.station, shares[i]!] as const] : [])));
}

/**
 * (T380) THE SECTION'S PERCENTILE TODAY AND AT THE CHANGE'S EXTREME — each `answering` over its own contributions,
 * exactly as the Now view and the Change view answer; null unless both do (a percentile end is never guessed).
 */
function changeEnds(whole: Panel, index: NonNullable<Index>): { from: number; to: number } | null {
  const { points: _points, ...panel } = whole;   // (T2165) they have no change, so they are in neither end
  const from = answering(panel.areaKm2, contributionsOf(panel, index, "discharge", 0), ruleOf(panel, 0)).answer;
  const to = answering(panel.areaKm2, contributionsOf(panel, index, "discharge", "changeEnd"), ruleOf(panel, "change")).answer;
  return from.ok && to.ok ? { from: from.value.percentile, to: to.value.percentile } : null;
}


/**
 * (T296) THE PANEL WITH EACH MEMBER'S LAKE CROSSING, from its route (`PanelRoute.throughLake`) — only for a paint/4
 * release, which says nothing of lakes. A release that does (`Panel.lakeKnown`) is returned as it is: the sheet then
 * weighs exactly what the map colours by (owner 2026-10-29, "the map should match the data in the click"). The same
 * panel object when nothing changes, so a caller's memo holds.
 */
export function withThroughLake(panel: Panel | undefined, lakes: ReadonlySet<StationId> | null): Panel | undefined {
  if (!panel || panel.lakeKnown || !lakes?.size || !panel.members.some((m) => lakes.has(m.station))) return panel;
  return { ...panel, members: panel.members.map((m) => (lakes.has(m.station) ? { ...m, throughLake: true as const } : m)) };
}

/** (T296) The stations whose route crosses a lake; null while the routes are walking. */
export function throughLakeStations(routes: readonly PanelRoute[] | null): ReadonlySet<StationId> | null {
  return routes ? new Set(routes.filter((r) => r.throughLake).map((r) => r.station)) : null;
}

/**
 * WHY A PANEL WITH GAUGES AND AN AREA HAS NOTHING TO SAY at this quantity and horizon — the one decision `answerFrom`
 * refuses with when no member reads:
 *
 *   no-record            today: none of the members has a reading of the asked quantity to rank.
 *   flow-forecast-only   a DAY ahead under LEVEL, where no member has a ranked level that day and some member has a
 *                        ranked flow (T143). On the 2026-10-23 feed 310 of 372 forecast stations had no level at
 *                        +1/+3/+5: the publisher let CLEVER (flow only) answer the whole day, so ELF's stage forecast
 *                        was never ranked — fixed per quantity in `publish.forecast_percentiles`; after that republish
 *                        a handful of CLEVER-only stations remain. Still no answer — a flow never stands in for a level
 *                        — but the refusal says the flow is ranked.
 *   no-forecast          any other horizon ahead: no run reaches it ranked in the asked quantity, nor (under Level) in
 *                        flow. Change is flow only (T52), so under Level it is no-forecast too.
 */
export function silentWhy(panel: Panel, index: NonNullable<Index>, quantity: Quantity, horizon: Horizon):
    "no-record" | "no-forecast" | "flow-forecast-only" | "forecast-unranked" | "level-only" | "flow-only" | "ice" | "no-signal" | "flood-late" | "change-unknown" | "forecast-old" {
  if (!isAhead(horizon)) {
    // (T1950) the phone could not ask: nothing is said of the gauges
    if (horizon === 0 && panel.members.some((m) => index.stations[m.station]?.noSignal)) return "no-signal";
    // (T1845) none is ranked, and at one of them ice is why: the refusal says so before anything else
    if (panel.members.some((m) => index.stations[m.station]?.ice)) return "ice";
    // (T567) today, and a member reports the other quantity: the refusal names it instead of "no reading"
    const has = new Set(panel.members.map((m) => otherOnly(index.stations[m.station], quantity, horizon)));
    return has.has("level") ? "level-only" : has.has("discharge") ? "flow-only" : "no-record";
  }
  // (T1952) a gauge here has a flood forecast, and it did not come: not "only in some months"
  if (horizon === "change" && panel.members.some((m) => index.stations[m.station]?.floodLate)) return "flood-late";
  // (T2022) the gauges had a change, and all of it is past: not "only in some months"
  if (horizon === "change" && panel.members.some((m) => index.stations[m.station]?.changePast !== undefined)) return "forecast-old";
  const why = new Set(panel.members.map((m) => aheadWhy(index.stations[m.station], quantity, horizon)));
  if (why.has("change-unknown")) return "change-unknown";   // (T2082) not "only in some months": a forecast runs
  return why.has("flow-only") ? "flow-forecast-only" : why.has("no-record") ? "forecast-unranked" : "no-forecast";
}

/**
 * (T1313, owner 2026-11-29: "all gauges that report level should have the indicator (the border) so that we know level
 * from flow only gauges") DOES THIS STATION REPORT LEVEL — the ONE fact the map's ring on a gauge dot follows, in every
 * view and at every zoom: a level the feed ranks today, or one the publisher says it reports (ranked or not, T830).
 */
export function reportsLevel(row: NonNullable<Index>["stations"][string] | null | undefined): boolean {
  return !!row && (row.reports?.includes("level") === true || reading(row, "level", 0) !== null);
}

/**
 * TODAY, A STATION THAT REPORTS THE OTHER QUANTITY ONLY (T567): asked Flow, it ranks a level and no flow (Fraser at
 * Mission, 08MH024; 61 such stations), or the mirror under Level. The one reading of the feed for it — the panel's
 * refusal (`silentWhy`) and the member's state (`DonorRow.otherOnly`, core `donorState`) both take it from here.
 * Undefined: it reads the asked quantity, it reads neither, or the question is not today.
 */
export function otherOnly(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity,
                          horizon: Asked): Quantity | undefined {
  if (!row || horizon !== 0 || reading(row, quantity, 0) !== null) return undefined;
  // (T830) a station the publisher says reports the asked quantity reports it, ranked or not: Capilano at Canyon has no
  // level band (two years of record), so no level rank, and was said to report "flow only" under Level
  if (row.reports?.includes(quantity)) return undefined;
  const other: Quantity = quantity === "discharge" ? "level" : "discharge";
  return reading(row, other, 0) !== null ? other : undefined;
}

/**
 * WHY A STATION HAS NO PERCENTILE ON A DAY AHEAD (T157) — the one reading of the feed for it; the panel's refusal
 * (`silentWhy`) and each member's state (`DonorRow.aheadWhy`, core `donorState`) both take it from here, so the sheet
 * and the gauge switcher beside it cannot say two things:
 *
 *   flow-only   asked Level, and the feed ranks the day in flow (T143: CLEVER forecasts discharge only).
 *   no-record   the station has a fresh run (the feed's `forecast` and its expected `change`, which is a ratio to the
 *               run's own today and needs no record, or `changeUnknown`, T2082) and NO day ahead ranked at all: the publisher ranks a forecast
 *               against the station's HYDAT envelope (`publish.forecast_percentiles`), and a station with none has
 *               none. On the 2026-10-23 feed: 07FC008 and 08FB012, new roster stations.
 *   change-unknown  asked for the change, and a forecast that runs here can't tell the way (the publisher's `changeUnknown`, T2082).
 *   undefined   it reads that day, or no run reaches it (the shipped "no forecast"), or the question is not a day.
 */
export function aheadWhy(row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity,
                         horizon: Horizon): AheadWhy | undefined {
  if (horizon === "change") return quantity === "discharge" && row?.changeUnknown && !row.change ? "change-unknown" : undefined;
  if (!row || typeof horizon !== "number" || !isAhead(horizon) || reading(row, quantity, horizon) !== null)
    return undefined;
  if (quantity === "level" && reading(row, "discharge", horizon) !== null) return "flow-only";
  return row.forecast && (row.change || row.changeUnknown) && !row.ahead ? "no-record" : undefined;
}

/** (T1841, T1866) Does the forecast this answer reads carry the feed's mark: `far`, it starts far from the gauge's reading; `apart`, the two
 *  forecasts speak against each other? The feed compares flow only, so a level ahead is never marked. */
export function marked(mark: "far" | "apart", row: NonNullable<Index>["stations"][string] | null | undefined, quantity: Quantity, horizon: Horizon): boolean {
  if (horizon === "change") return row?.change?.[mark] === true;
  return quantity === "discharge" && row?.ahead?.[String(horizon)]?.[mark] === true;
}

/** (T2103) Either mark: the river's page says "The app is not sure of this forecast" of it (core `forecastDoubt`). */
export const doubted = (row: Parameters<typeof marked>[1], quantity: Quantity, horizon: Horizon): boolean =>
  marked("far", row, quantity, horizon) || marked("apart", row, quantity, horizon);

/**
 * What a panel's donors contribute to `estimate` for one quantity and horizon: every member reporting a reading, while
 * the section has a target area. THE ONE RULE for it — `answerFrom` (the sheet, and the rows under the answer) and
 * `panelStanding` (the map's per-class values) both take their contributions from here.
 */
export function contributionsOf(panel: Panel, index: NonNullable<Index>, quantity: Quantity,
                                horizon: Asked): Contribution[] {
  panel = panelFor(panel, quantity);
  const out: Contribution[] = [];
  if (!panel.areaKm2) return out;
  panel.members.forEach((m, i) => {
    const own = memberReading(m, index, quantity, horizon);
    // past the core, a member is reserve: it answers, and stands back rather than silence the core (`answering`)
    if (own !== null)
      out.push({ percentile: own, role: m.role, areaKm2: m.areaKm2, years: recordYears(m.years, quantity),
                 sameRiver: m.sameRiver,
                 ...(m.lead ? { lead: m.lead } : {}), ...(i >= CORE_MEMBERS ? { reserve: true } : {}),
                 ...(m.throughLake ? { throughLake: true } : {}), ...(m.near !== undefined ? { near: m.near } : {}) });
  });
  // (T2165) a model's points count beside a gauge that reports, never without one; and a point counts on every day its list answers for or on
  // none, or a day it lacks would read as a rise or a fall that nobody forecast
  if (out.length && typeof horizon === "number") for (const p of panel.points ?? []) {
    const row = index.points?.[p.id], own = reading(row, quantity, horizon);
    const every = Array.from({ length: (panel.estimate?.days ?? 0) + 1 }, (_, day) => reading(row, quantity, day as Horizon)).every((r) => r !== null);
    if (own !== null && every) out.push({ percentile: own, role: "up", areaKm2: p.areaKm2, years: 0, sameRiver: false, near: p.near, point: true });
  }
  return out;
}

/**
 * (T2022) WITH NO SIGNAL no gauge counts now, so the rows go in the order of the last answer, and the gauges that counted in it say so
 * (`answered`): the box stays at the gauge it showed while there was signal, and does not go to one that may never have reported.
 */
function asLastAnswered(panel: Panel, index: NonNullable<Index>, quantity: Quantity, rows: readonly DonorRow[]): DonorRow[] {
  const stations = Object.fromEntries(panel.members.map((m) => [m.station, { percentile: null, ...index.stations[m.station]?.lastRanks }]));
  const now = new Map(rows.map((r) => [r.station, r]));
  return answerFrom(panel, { stations }, quantity).rows
    .map((r) => ({ ...now.get(r.station)!, ...(donorCounted(r) ? { answered: true as const } : {}) }));
}

/**
 * `answering`, and under a day ahead or Change the refusal where only small waters that flow into this one have a forecast (`forecastFits`, T1866).
 * (T2022) On an old forecast, the refusal too where the change goes another way (rise, fall, steady) only because gauges whose rise or fall is
 * past are left out: "A big fall" on Wednesday is not "Little change" on Sunday when nothing new came.
 */
function answerAt(panel: Panel, index: NonNullable<Index>, contributions: readonly Contribution[], horizon: Horizon): ReturnType<typeof answering> {
  const got = answering(panel.areaKm2, contributions, ruleOf(panel, horizon, index));
  if (!got.answer.ok || !isAhead(horizon)) return got;
  if (damLeads(panel, index)) return { ...got, answer: { ok: false, why: "no-forecast" } };
  if (nearby(panel) ? !covers(panel, horizon, index) : !forecastFits(panel.areaKm2, contributions)) return { ...got, answer: { ok: false, why: "forecast-elsewhere" } };
  if (horizon === "change" && turnedByPast(panel.members, index, got.answer.value.percentile, () => {
    const whole = answering(panel.areaKm2, contributionsOf(panel, index, "discharge", "changeWhole"), ruleOf(panel, "change")).answer;
    return whole.ok ? whole.value.percentile : null;
  })) return { ...got, answer: { ok: false, why: "forecast-old" } };
  return got;
}
/**
 * (T2213) The gauge that speaks most for this water stands on the same river below a dam whose releases can't be told (`dam.warns` "no"): that gauge has no day ahead
 * (`ageIndex`), and what its tributaries forecast is not what the dam will let out. So the map colours no day there, as the gauge's page says "The dam controls the flow".
 */
function damLeads(panel: Panel, index: NonNullable<Index>): boolean {
  const no = (m: Panel["members"][number]) => index.stations[m.station]?.dam?.warns === "no";
  if (!panel.areaKm2 || !panel.members.some(no)) return false;
  const weight = (m: Panel["members"][number]) => { const f = weightFactors(Math.min(panel.areaKm2!, m.areaKm2) / Math.max(panel.areaKm2!, m.areaKm2), m.role, recordYears(m.years, "discharge"), m.sameRiver); return f.share * f.role * f.record; };
  const lead = panel.members.filter((m) => m.near === undefined).reduce<Panel["members"][number] | null>((best, m) => (!best || weight(m) > weight(best) ? m : best), null);
  return !!lead && lead.sameRiver !== false && no(lead);
}
/** (T2022) Is `left`, the change told by the gauges still in time, another way than the change with the past ones too (`whole`)? */
export function turnedByPast(members: readonly { readonly station: StationId }[], index: NonNullable<Index>, left: number, whole: () => number | null): boolean {
  if (!members.some((m) => index.stations[m.station]?.changePast !== undefined)) return false;
  const all = whole();
  return all === null || way(all) !== way(left);
}
/** A coded change as its way: up, down or steady. */
const way = (coded: number): string => changeKind(changeRatio(coded)).replace("big-", "");

/**
 * THE MAP'S READING OF A PANEL: the percentile `answerFrom` answers, or -0.01 where it answers with nothing — the same
 * contributions and the same `estimate`, without building the rows a sheet shows (the map asks ~18.5k classes per feed
 * or horizon, and the rows were most of that cost). Held to `answerFrom` on every section of the fixture release
 * (`conformance/src/release.test.ts`).
 */
export function panelStanding(whole: Panel, index: NonNullable<Index>, quantity: Quantity, horizon: Horizon): number | null {
  const panel = panelFor(whole, quantity);
  // (T2143) the gauges nearby say nothing of level or of a day ahead that is not theirs to tell (`covers`), and a river below a big dam has none: uncoloured, as it always was,
  // and never the mark of a water with a gauge that is silent
  if (whole !== panel && (!panel.members.length || (nearby(panel) && isAhead(horizon) && !covers(panel, horizon, index)))) return null;
  // `answerFrom`'s "no-forecast" (a horizon no donor reaches) is a reason for the sheet; on the map it is the same
  // -0.01 any refusal is, which `estimate` gives for no contributions anyway
  const contributions = contributionsOf(panel, index, quantity, horizon);
  if (belowDam(whole) && !contributions.length) return null;
  const a = answerAt(panel, index, contributions, horizon).answer;
  // (T2165) nor of a day that no gauge of the feed's own list reaches
  return a.ok ? a.value.percentile : nearby(panel) && isAhead(horizon) ? null : -0.01;
}
