/**
 * (T2198, jasij 2027-01-02 "1. Arrow at the gauge", "A. Labels at the gauges") THE CONDITIONS MAP AND ITS CARD: which gauges wear a round arrow for a
 * big change coming, which of them are one river, what the card says of those in view, and how a water temperature is written at its gauge. Pure:
 * the map draws it (`@app/map` conditions-marks.ts) and the card words it (ui-native ConditionsCard).
 *
 * NO CHANGE KNOWN IS NEVER SAID. A dam can let water go without a warning, so a card with no line says less than "nothing changes", and is right.
 */
import { bigChange, stepsOver, type BigChange } from "./bigChange";
import { CHANGE_POLICY, TEMP_BANDS } from "./gauge-policy.generated";
import { distanceKm } from "./searchGeometry";
import type { Units } from "./units";

/** a big change as the map marks it; `percentile` null: how high it will be against past years is not known */
export type MapChange = Omit<BigChange, "percentile"> & { readonly percentile: number | null; /** (T2213) told by the warning below a dam, whose line says it */ readonly dam?: true };
/** a gauge whose river changes a lot in the days ahead (`changeAhead`) */
export interface RiverChange extends MapChange {
  readonly station: string;
  /** the river alone: "Chilliwack" */
  readonly river: string;
  readonly lon: number;
  readonly lat: number;
}

/** What the feed says of a gauge's days ahead. Days count from today: 1 is tomorrow; the lists are of the days the map can show. */
export interface GaugeAhead {
  readonly now: number | null;
  readonly ahead: readonly (number | null)[];
  /** each day's flow over the day before's */
  readonly moves: readonly (number | null)[];
  /** the largest move the forecast expects over today's flow, its day, and how high it is then */
  readonly change: { readonly ratio: number; readonly day: number; readonly percentile: number | null } | null;
  /** (T2183) the day by which a big rise below a dam is likely */
  readonly warnedBy: number | null;
}

/**
 * The big change a gauge's arrow tells, or null. Ranked days go by `bigChange`. A GAUGE WITH NO READING TO TRUST (ice, or none since yesterday) keeps
 * its arrow: its forecast's ratio is of the forecast to itself, so it stands, and only how high the water will be may be unknown. Where the forecast's
 * largest move comes after the last day shown, a day shown is told by what the water does up to it; where it has come already, nothing is coming.
 * A warning below a dam is a rise, and it says no height: one is told only where the forecast itself rises to it. (T2213) ONE RULE FOR THE MAP AND THE PAGE: of a
 * forecast's rise and a dam's warning the sooner is told, the warning where both name one day; a rise never hides the sooner warning, nor the other way round.
 */
export function changeAhead(g: GaugeAhead): MapChange | null {
  const { now, ahead, warnedBy } = g, shown = (d: number | null | undefined): d is number => typeof d === "number" && d >= 1 && d <= ahead.length;
  const most = (to: number) => ahead.slice(0, to).reduce<number | null>((m, p) => (p !== null && (m === null || p > m) ? p : m), null);
  const far = g.change && g.change.day > ahead.length ? reached(g.moves, g.change.ratio) : null;
  const change = g.change && g.change.day >= 1 ? { ...g.change, ...far } : null;
  let found: MapChange | null = null;
  if (change && now !== null) {
    found = bigChange(now, ahead, change.ratio);
  } else if (change && shown(change.day) && (change.ratio >= CHANGE_POLICY.riseRatio || change.ratio <= CHANGE_POLICY.fallRatio)) {
    found = { dir: change.ratio > 1 ? "up" : "down", day: change.day, percentile: ahead[change.day - 1] ?? (far ? null : change.percentile) };
  }
  if (!shown(warnedBy) || (found?.dir === "up" && found.day < warnedBy)) return found;
  const high = found?.dir === "up" ? found.percentile : most(warnedBy);
  return { dir: "up", day: warnedBy, percentile: found?.dir === "up" ? high : now !== null && high !== null && stepsOver(high, now) > 0 ? high : null, dam: true };
}
/** the furthest the flow goes the same way as `ratio` within the days whose moves are known, and its day; null where the first day's is not known */
function reached(moves: readonly (number | null)[], ratio: number): { ratio: number; day: number } | null {
  let at = 1, far = { ratio: 1, day: 1 };
  for (const [i, m] of moves.entries()) {
    if (m === null) return i ? far : null;
    at *= m;
    if (ratio > 1 ? at > far.ratio : at < far.ratio) far = { ratio: at, day: i + 1 };
  }
  return moves.length ? far : null;
}

const many = (n: number, verb: string): string => (n === 1 ? `1 river ${verb}s a lot` : `${n} rivers ${verb} a lot`);
export const CONDITIONS_MAP_WORDS = {
  days: "Day",
  low: "Low", normal: "Normal", high: "High",
  clear: "Clear", stained: "Stained", dirty: "Dirty", unknown: "Not known",
  noForecast: "No forecast",
  /** (T2207, jasij 2027-01-02 "C: a ? under the days") under a day whose forecast is unsure, and what the mark says */
  unsureMark: "?", unsure: "Forecast unsure",
  /** before the name of the forecast the days are from, where there is room */
  from: "Forecast",
  clarityEnds: (day: string) => `Clarity forecast ends ${day}`,
  /** the key: its button, its spoken name, its lines */
  key: "Key", keySaid: "Map key",
  flow: "Flow, compared with past years on this date",
  sign: "A big change is coming. The colour is the flow it will reach.",
  own: "Gauge on this river", estimated: "No gauge, estimated from other rivers",
  noEstimate: "No estimate",
  /** (T2211) the plain dot, where a gauge stands */
  gauge: "Gauge",
  /** (T2211) the grey while only the rivers that change a lot are in colour: a press made it, and some of them have a gauge */
  otherRivers: "Other rivers", clarityUnknown: "How clear the water is: not known",
  /** spoken after a day's name, for its arrows */
  daySaid: { up: "many rivers rise a lot", down: "many rivers drop a lot" },
  rise: (n: number) => many(n, "rise"),
  drop: (n: number) => many(n, "drop"),
  /** after the count: every one on that day, or more than half of them */
  allOn: (day: string) => ` on ${day}`,
  mostOn: (day: string) => `, most ${day}`,
} as const;

/** "Chilliwack" from "Chilliwack River at Vedder Crossing": a sign on the map has room for the river alone */
export const riverOfGauge = (name: string): string =>
  name.replace(/ (at|near|above|below|outlet|downstream|upstream|outflow) .*/i, "").replace(/ (River|Creek)$/i, "");

/** Two gauges further apart than this are two rivers of one name (B.C. has three Salmon Rivers), or so far along a long one that each says its own. */
const ONE_RIVER_KM = 100;
const size = (c: RiverChange): number => Math.abs((c.percentile ?? 0.5) - 0.5);
const bySize = (a: RiverChange, b: RiverChange): number => size(b) - size(a) || (a.station < b.station ? -1 : 1);
const sameRiver = (a: RiverChange, b: RiverChange): boolean => a.river === b.river && a.dir === b.dir && distanceKm(a, b) <= ONE_RIVER_KM;

/** One sign a river and direction, the largest first: a river with four gauges is one river in the count, and one sign far out. */
export function onePerRiver(changes: readonly RiverChange[]): readonly RiverChange[] {
  const kept: RiverChange[] = [];
  for (const c of [...changes].sort(bySize)) if (!kept.some((k) => sameRiver(k, c))) kept.push(c);
  return kept;
}

/**
 * The arrows in the order they take their room (rises first, for rising water is the danger, then the largest), and the one of each river that stands for
 * it far out. Of a river with gauges in view it is one in view, the one that the card counts: never an arrow past the map's edge.
 */
export function signOrder(changes: readonly RiverChange[], inView: readonly RiverChange[]): { readonly all: readonly RiverChange[]; readonly first: ReadonlySet<RiverChange> } {
  const seen = onePerRiver(inView), rest = onePerRiver(changes).filter((c) => !seen.some((k) => sameRiver(k, c)));
  return { all: [...changes].sort((a, b) => Number(b.dir === "up") - Number(a.dir === "up") || bySize(a, b)), first: new Set([...seen, ...rest]) };
}

/**
 * (T2207) The changes ahead of the day the map shows or ON it: pressing the day on which most rivers rise took every arrow away, and far out the small
 * rivers that turn colour are not drawn. Once its day is past a change is no news.
 */
export const changesAfter = (changes: readonly RiverChange[], day: number): readonly RiverChange[] => changes.filter((c) => c.day >= day);

/** A day wears an arrow where it is this much of the rivers in view: an arrow under every day says nothing. */
const MARKED_SHARE = 0.15;

export interface ChangeLine {
  readonly dir: BigChange["dir"];
  /** "3 rivers rise a lot, most Fri": "most" only where more than half of them reach it on that day (T2211) */
  readonly text: string;
  /** the same without its day, for a narrow phone: kept where the day is the same for all */
  readonly short: string;
  /** the days that wear an arrow up, and down */
  readonly up: ReadonlySet<number>;
  readonly down: ReadonlySet<number>;
}

/** Each day and how many of these rivers reach their change on it, the most first, then the soonest. */
function byDay(rivers: readonly RiverChange[]): readonly (readonly [day: number, n: number])[] {
  const n = new Map<number, number>();
  for (const r of rivers) n.set(r.day, (n.get(r.day) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}

/** What the card says of the changes in view, or null: none is known. Rises first, since rising water is the danger; drops where nothing rises. */
export function bigChangeLine(inView: readonly RiverChange[], dayName: (day: number) => string): ChangeLine | null {
  const rivers = onePerRiver(inView);
  const ups = rivers.filter((c) => c.dir === "up"), downs = rivers.filter((c) => c.dir === "down"), said = ups.length ? ups : downs;
  if (!said.length) return null;
  const marked = (rs: readonly RiverChange[]) => new Set(byDay(rs).filter(([, n]) => n >= Math.max(1, rivers.length * MARKED_SHARE)).map(([d]) => d));
  const W = CONDITIONS_MAP_WORDS, days = byDay(said), [first, most] = days[0]!, day = dayName(first), all = days.length === 1;
  const count = ups.length ? W.rise(ups.length) : W.drop(downs.length), text = count + (all ? W.allOn(day) : most * 2 > said.length ? W.mostOn(day) : "");
  return { dir: ups.length ? "up" : "down", text, short: all ? text : count, up: marked(ups), down: marked(downs) };
}

/** 0 no warning, 1 from the first edge of the publisher's table (18 °C), 2 from the second (20 °C) */
export type WarmLevel = 0 | 1 | 2;

/** A gauge's water temperature as its label on the map: whole degrees, and how warm by the tenth that the gauge's page shows. */
export function temperatureLabel(c: number, units: Units): { readonly text: string; readonly warm: WarmLevel } {
  const shown = Math.round(c * 10) / 10;
  return { text: `${Math.round(units === "imperial" ? shown * 9 / 5 + 32 : shown)}°`, warm: TEMP_BANDS.filter(([, top]) => top !== null && shown >= top).length as WarmLevel };
}
