/**
 * (T2197) THE FACTS PAGE'S CARDS: one a subject, each with a short answer and a picture, and where there is more a page behind a press. This file composes the
 * answers (the year charts' are `factsCharts.ts`); the cards are `ui-native` `info/FactsPage.tsx`, their list `WaterViews.tsx` (`topics`).
 */
import type { InfoTile } from "./infoCard";
import type { RunsTable } from "./infoRuns";
import type { StreamMapView } from "./infoMap";
import type { WaterFactsOf } from "./waterFacts";
import { monthAbbr } from "./flow";
import { INFO_CARD_WORDS } from "./infoWords";
import { MONTH_PENTADS } from "./runTiming";
import { lakeDepthKey } from "./mapKey";
import type { DepthUnit } from "./depthUnits";

export const FACTS_CARD_WORDS = {
  labels: { deep: "Deepest", year: "Charted", big: "Size", long: "Length", clear: "See down to", launch: "Boat launch", road: "Road", camping: "Camping", august: "Water in August", seaRun: "From the sea" } as Readonly<Record<string, string>>,
  runs: "Salmon and steelhead",
  fish: "Fish here", spawning: "Seen spawning",
  stocked: "Last stocked",
  someYears: (fish: string) => `${fish} (some years)`, kindsNow: (n: number) => `${n} kinds now`,
  from: (month: string) => `From ${month}`,
  noRuns: "None recorded",
  mouth: "Mouth", source: "Source",
  estimate: "an estimate",
  park: "BC Park", parkNear: "Park nearby",
  back: "Back to Facts",
  /** the rest of a long list */
  all: (n: number) => `All ${n}`, allKinds: (n: number) => `All ${n} fish`,
  /** the small map */
  map: "Map", satellite: "Satellite", chart: "Chart", mapLabel: "What the map shows", bigger: "Bigger map", smaller: "Close the map",
  /** the big Facts map's card */
  fishOnMap: "Fish on the map", month: "Month", now: "Now", key: "Key", fishPick: "Fish",
  allFish: "All fish",
  /** over the run chart: in how much of the province the fish are */
  areasWith: (fish: string | null) => `Areas in B.C. with ${(fish ?? "fish").toLowerCase()}`,
  mostIn: (month: string) => `Most in ${month}`,
} as const;
const W = FACTS_CARD_WORDS;

export interface FactsAnswer { readonly big: string; readonly sub: string | null }

/** a fish's name on a card that already says salmon */
export const shortFish = (name: string): string => name.replace(/ salmon$/, "");

/** WHICH RUNS ARE IN: the fish coming in on the day shown, else the next to come. */
export function runsAnswer(t: RunsTable | null): FactsAnswer {
  if (!t || t.fish.length === 0) return { big: W.noRuns, sub: null };
  const here = t.fish.filter((f) => f.now), now = here.map((f) => shortFish(f.name));
  if (now.length === 1) return { big: now[0]!, sub: here[0]!.nowWords };
  if (now.length > 1) return { big: W.kindsNow(now.length), sub: here.map((f, i) => (f.someYears && !f.entry ? W.someYears(now[i]!) : now[i]!)).join(", ") };   // (T2212) as its tag says
  for (let k = 0; k < 12; k++) {
    const m = (t.day.month + k) % 12, on = t.fish.filter((f) => f.months[m]!.seasons.length > 0);
    if (on.length) return { big: W.from(monthAbbr(m)), sub: on.map((f) => shortFish(f.name)).join(", ") };
  }
  return { big: W.noRuns, sub: null };
}

/** THE RIVER AS A LINE, mouth at 0 and source at 1: how far fish swim up it, and what stands along it. Null: its length is not known. */
export function riverLine(f: WaterFactsOf | null, v: StreamMapView | null, outsideKm = 0): { /** fish swim all of it */ readonly whole: boolean; /** null: how far up is not known */ readonly reach: number | null; readonly at: readonly { readonly n: number; readonly x: number }[] } | null {
  const km = f?.stream?.length ?? null;
  if (!km || !v) return null;
  const part = (k: "none" | "whole" | "lower" | null | undefined, n: number | null | undefined) => (k === "whole" ? 1 : k === "lower" && n ? Math.min(1, n / km) : k === "lower" ? null : 0);
  const r = f?.reach ?? null;
  const whole = r?.salmon === "whole" || r?.steelhead === "whole";
  const ends = [part(r?.salmon, r?.salmon_km), part(r?.steelhead, r?.steelhead_km)], far = Math.max(...ends.map((x) => x ?? 0));
  return { whole, reach: far < 1 && ends.includes(null) ? null : far,
           at: (v.along?.rows ?? []).map((a) => ({ n: a.n, x: Math.min(1, Math.max(0, (a.km - outsideKm) / km)) })) };
}

const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
/** the rows a long river shows before "All" */
const FEW = { all: 5, least: 4, most: 6 } as const;
export interface RiverStops {
  /** how far up fish swim, a line a fish, one line where it is the same for all; empty: not known */ readonly reach: readonly string[];
  /** the row the fish do not get to, so the line stands over it: 0 at the mouth, the rows' number at the source; null: they do not stop, or where is not known */ readonly stop: number | null;
  /** how many rows are shown first */ readonly few: number;
}
/** THE RIVER FROM ITS MOUTH UP: where among the things along it the fish stop, and how much of the list is shown first (never cut before that line). */
export function riverStops(v: StreamMapView, line: ReturnType<typeof riverLine>): RiverStops {
  const rows = v.along?.rows ?? [], words = v.words?.rows ?? [], first = words[0], same = !!first && words.every((r) => r.value === first.value);
  const reach = !first ? [] : same ? [`${[first.fish, ...words.slice(1).map((r) => lower(r.fish))].join(" and ")}: ${lower(first.value)}`] : words.map((r) => `${r.fish}: ${lower(r.value)}`);
  // (T2212) fish that swim the whole river stop nowhere: no bar, the words stand over the line
  const end = line?.whole ? null : line?.reach ?? null, past = line && end !== null ? rows.findIndex((r) => (line.at.find((a) => a.n === r.n)?.x ?? 1) > end) : -1, stop = end !== null ? (past < 0 ? rows.length : past) : null;
  return { reach, stop, few: rows.length <= FEW.all ? rows.length : Math.max(FEW.least, Math.min((past < 0 ? 0 : past) + 2, FEW.most)) };
}

/** a tile's answer in a word or two; its whole answer stands on the subject's page */
export function quickAnswer(t: Pick<InfoTile, "answer"> & { readonly key: string }): string {
  if (t.key === "camping" && /park/i.test(t.answer)) return t.answer.startsWith("In ") ? W.park : W.parkNear;
  return t.answer;
}

/** ONE PLAIN FIGURE of "At a glance": short on the tile, whole with what is known of it on the page. */
export interface QuickCell<L = unknown> {
  readonly key: string; readonly label: string; readonly answer: string; readonly whole: string; readonly sub: string | null; /** small, under the answer: what it is of ("in 1977", "in B.C.", "an estimate") */ readonly small: string | null; /** the screen reader's line */ readonly said: string; readonly link?: L | null;
}
export function quickCell<L>(t: { readonly key: string; readonly question: string; readonly answer: string; readonly sub: string | null; readonly modelled: boolean; readonly small?: string | null; readonly label: string; readonly link?: L | null }, kind: string | null): QuickCell<L> {
  // (T2212) a road's own class is "Road"; the way to one recreation site is that site's ("Road: Trail" stood on lakes beside a highway)
  const site = t.key === "road" && t.question === INFO_CARD_WORDS.tiles.recSiteWay;
  const label = site ? t.question : W.labels[t.key === "big" && kind === "stream" ? "long" : t.key] ?? t.question;
  return { key: t.key, label, answer: quickAnswer(t), whole: t.answer, sub: [t.sub, t.modelled ? W.estimate : null].filter(Boolean).join(" · ") || null, small: t.modelled ? W.estimate : t.small ?? null, said: t.label, link: t.link ?? null };
}

/** the last of a lake's own depth colours, which begins there: "15+ m" */
export function depthEnd(deepestM: number, unit: DepthUnit): { readonly steps: number; readonly words: string; readonly said: string } {
  const k = lakeDepthKey(deepestM, unit);
  return { steps: k.ticks.length, words: `${k.ticks.at(-1) ?? "0"}+ ${unit === "feet" ? "ft" : "m"}`, said: k.said };
}

/** a month of the run chart: the height of its two parts, 1 the busiest month's whole */
export interface RunMonth { readonly spawn: number; readonly pass: number }
/** months this close to the busiest are all as busy: no one of them is named */
const EVEN = 0.85;
/**
 * THE RUN CHART: of a year told in 73 five-day steps, each month's mean against the busiest month's, and that month. `most` is null where the whole year is about the same,
 * or nothing runs.
 */
export function runYear(season: readonly RunMonth[], starts: readonly number[] = MONTH_PENTADS): { readonly months: readonly RunMonth[]; readonly most: number | null } {
  const months = starts.map((a, m) => {
    const of = season.slice(a, starts[m + 1] ?? season.length), mean = (k: keyof RunMonth) => (of.length ? of.reduce((s, x) => s + x[k], 0) / of.length : 0);
    return { spawn: mean("spawn"), pass: mean("pass") };
  });
  const all = months.map((x) => x.spawn + x.pass), top = Math.max(...all);
  if (!(top > 0)) return { months: months.map(() => ({ spawn: 0, pass: 0 })), most: null };
  return { months: months.map((x) => ({ spawn: x.spawn / top, pass: x.pass / top })), most: Math.min(...all) > EVEN * top ? null : all.indexOf(top) };
}

/** the month of a five-day step, and a month's middle step */
export const monthOfPentad = (pentad: number): number => { let m = 0; while (m < 11 && MONTH_PENTADS[m + 1]! <= pentad) m++; return m; };
export const midPentad = (month: number): number => MONTH_PENTADS[month]! + 3;
