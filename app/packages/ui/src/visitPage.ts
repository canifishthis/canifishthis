/**
 * (T1317, owner 2026-11-30: "A: spot + visit pages") WHAT THE SPOT PAGE AND A VISIT'S PAGE DRAW, decided here (rule 25) from
 * the stored spot: the spot's header line and its visit cards NEWEST FIRST, and a visit's title, stars, clarity, summary
 * and the one table. Every word is core's (`SPOT_PAGE_WORDS`, `VISIT_WORDS`); the numbers come from the visit's FROZEN
 * RECORD only. The visit's flow is the reading taken on the day, else the day's mean (`dayFlow`), else none: a flow of
 * another day never stands in for it.
 */
import { isNight, leadUpDays, localDate, recordOfOtherDay, standing, CLARITY, isClarity, isRating, RATING, SPOT_DAY_WORDS, SPOT_PAGE_WORDS, visitDateText, visitSummary, visitTable, visitTitle,
         flowSummary, type VisitSummary, type VisitTable } from "@app/core";
import { type Units, type ForecastRowVM, type ForecastTile, type DayHorizon, weekdayAbbr } from "@app/core";
import type { ForecastRowState } from "./forecastRow";
import type { LikeDayVM, LikeVisitView } from "./likeVisit";
import { atItsHour, readingIsTheDays, skyIcon, spotLabel, spotReadingFigure, spotVisits, visitReadings, visitSpot, type SkyIcon, type Spot,
         type VisitSpot } from "@app/data/spots";

/** The visit's flow in m³/s with its place for the time of year: the reading when it was taken on the day, else the day's mean. */
export function visitFlow(visit: VisitSpot): { discharge: number; percentile: number | null; atHour: boolean } | null {
  const v = atItsHour(visit);   // (T1927) a reading of another hour never stands in for the hour the record holds
  // (review) a day's mean read for ANOTHER day than the visit's (its day was changed) is not this visit's flow
  if (v.dayFlow?.state === "filled" && v.dayFlow.date !== localDate(v.visitedAt)) return null;
  const fig = spotReadingFigure(v.reading);
  if (v.reading && fig?.quantity === "discharge" && readingIsTheDays(v)) {
    return { discharge: fig.figure, percentile: v.reading.percentile, atHour: true };
  }
  const df = v.dayFlow;
  if (df?.state === "filled") return { discharge: df.discharge, percentile: df.percentile, atHour: false };
  return null;
}

/** Yesterday's mean flow (the day before the visit), the trend's anchor; null: none recorded, or (T1701) the week is of another day. */
const flowBefore = (v: VisitSpot): number | null =>
  v.leadUp?.gauge?.find((d) => d.date === leadUpDays(v.visitedAt).at(-1))?.discharge ?? null;

export interface StarsVM { value: number | null; max: number; label: string; stars: { n: number; on: boolean }[] }
export interface ClarityVM { value: number | null; max: number; label: string; word: string | null; drops: { n: number; on: boolean }[] }

export function starsOf(rating: number | null): StarsVM {
  const value = isRating(rating) ? rating : null;
  return { value, max: RATING.max, label: SPOT_PAGE_WORDS.visit.dayLabel(value),
           stars: Array.from({ length: RATING.max }, (_, i) => ({ n: i + 1, on: value !== null && i < value })) };
}
export function clarityOf(clarity: number | null): ClarityVM {
  const value = isClarity(clarity) ? clarity : null;
  return { value, max: CLARITY.max, word: value === null ? null : CLARITY.words[value - 1]!,
           label: value === null ? SPOT_PAGE_WORDS.visit.clarityNone : SPOT_PAGE_WORDS.visit.clarityLabel(value),
           drops: Array.from({ length: CLARITY.max }, (_, i) => ({ n: i + 1, on: value !== null && i < value })) };
}

export interface VisitCardVM {
  id: string;
  /** "Thu 28 Nov" */
  day: string;
  stars: StarsVM;
  clarity: ClarityVM;
  /** the flow pill ("Low", "↘ falling"), null when the record holds no flow */
  pill: { word: string | null; trend: string | null } | null;
  /** the notes' first lines, "" when none */
  notes: string;
  photos: readonly string[];
  /** said whole for a screen reader */
  label: string;
}

function cardOf(spot: Spot, id: string, now: number): VisitCardVM {
  const v = visitSpot(spot, id);
  const f = flowSummary({ visitedAt: v.visitedAt, flow: visitFlow(v), flowBefore: flowBefore(v) });
  const day = visitDateText(v.visitedAt, now);
  const pill = f ? { word: f.word, trend: f.trend } : null;
  const stars = starsOf(v.rating), clarity = clarityOf(v.clarity);
  return { id, day, stars, clarity, pill, notes: v.notes.trim(), photos: v.photos,
           label: SPOT_PAGE_WORDS.card.label(day, stars.value, clarity.value, f ? [f.word, f.trend].filter(Boolean).join(" ") : null) };
}

export interface SpotPageVM {
  title: string;
  /** "Vedder River · Steelhead · 3 visits" */
  subtitle: string;
  heading: string;
  /** every visit, newest first */
  cards: readonly VisitCardVM[];
  /** (T1317 E) the line under the heading when the spot has no visit; null when it has one */
  none: string | null;
}

/** The spot page's header and its visit cards, newest first. `folder`: the folder's name, null when it is in none. */
export function spotPageView(spot: Spot, folder: string | null, now: number): SpotPageVM {
  const visits = spotVisits(spot);                       // oldest first
  return {
    title: spotLabel(spot),
    subtitle: SPOT_PAGE_WORDS.subtitle(spot.waterName, folder, visits.length),
    heading: SPOT_PAGE_WORDS.visits(visits.length),
    cards: [...visits].reverse().map((v) => cardOf(spot, v.id, now)),
    none: visits.length === 0 ? SPOT_PAGE_WORDS.visitsNone : null,
  };
}

export interface VisitPageVM {
  /** "Thu 28 Nov, 7:30" */
  title: string;
  /** "Vedder River · visit 3 of 3" */
  subtitle: string;
  stars: StarsVM;
  clarity: ClarityVM;
  summary: VisitSummary & { tileIcons: Record<string, SkyIcon | null> };
  /** (review) the sentence when the record on the page is of another day than the visit's: the hours, tiles and band are then not drawn; null otherwise */
  stale: string | null;
  table: VisitTable;
  notes: string;
  photos: readonly string[];
}

/** One visit's page from the spot, newest or not: "visit 3 of 3" counts oldest first. */
export function visitPageView(spot: Spot, id: string, now: number, /** (T1458) the reader's units */ units: Units = "metric"): VisitPageVM {
  const v = visitSpot(spot, id);
  const all = spotVisits(spot);
  const n = all.findIndex((x) => x.id === v.visitId) + 1;
  const flow = visitFlow(v);
  const other = recordOfOtherDay(v);
  const summary = visitSummary({ visitedAt: v.visitedAt, flow: flow && { discharge: flow.discharge, percentile: flow.percentile },
                                 flowBefore: flowBefore(v), weather: v.weather,
                                 weekRain: v.leadUp?.weather?.map((d) => ({ date: d.date, precipMm: d.precipMm })) ?? null }, units);
  return {
    title: visitTitle(v.visitedAt, now),
    subtitle: SPOT_PAGE_WORDS.visit.subtitle(spot.waterName, n, all.length),
    stars: starsOf(v.rating), clarity: clarityOf(v.clarity),
    stale: other === null ? null : SPOT_PAGE_WORDS.visit.staleDay(other, now),
    summary: { ...summary, tileIcons: { air: skyIcon(v.weather?.code ?? null, isNight(v.lat, v.lon, v.visitedAt)) } },
    table: visitTable({ visitedAt: v.visitedAt, weather: v.weather, leadUp: v.leadUp ?? null,
                        flowAt: flow?.atHour ? flow.discharge : null,
                        readings: visitReadings(v) }, { hours: other === null, units }),
    notes: v.notes, photos: v.photos,
  };
}

/**
 * THE NEXT FEW DAYS as the Conditions forecast row's own state (`ForecastRow`, T1189): a tile a day in the flow ramp at how alike
 * the day looks to the visits (0-1), the best day lit, one sentence over them, no key (the tiles' colours are explained by the
 * caption the page puts over them). A day with nothing to compare is an empty tile. Nothing to compare at all (`note`): the
 * row's "none" line. The ring (`on`) sits on the tapped day (`picked`, an index into the days: T1379), and on the best day until one is tapped.
 */
export function nextDaysState(view: LikeVisitView | null, water: string, picked: number | null = null): ForecastRowState | null {
  if (view === null) return null;
  if (!view.days) return { state: "none", line: view.note ?? SPOT_PAGE_WORDS.nextDaysNone };
  const chip = (d: LikeDayVM): string => (d.top === "Today" ? d.top : weekdayAbbr(new Date(`${d.date}T12:00:00`).getDay()));
  const tiles: ForecastTile[] = view.days.map((d, i) => {
    const p = d.closed ? null : d.fraction ?? null;   // (T2035) a closed day has no colour, and says "Closed"
    return { day: i as DayHorizon, chip: chip(d), state: p === null ? "missing" : "sure", ...(d.closed ? { said: SPOT_DAY_WORDS.closed } : {}), standing: p === null ? null : standing(p),
             percentile: p, word: d.read, move: null, elsewhere: false, unweighed: false, label: d.label, on: picked === null ? d.best : i === picked };
  });
  const best = view.days.find((d) => d.best);
  const vm: ForecastRowVM = { quantity: "discharge", offline: false, tiles, key: [], note: null, paleKey: null, moves: false,
    moveLine: false, change: null,
    sentence: best ? SPOT_PAGE_WORDS.bestLine(chip(best), view.mode === "predict", best.lead)
      : view.days.every((d) => d.barred) ? "" : view.intro };   // (T2088) the Rules page's warning stands over the days: no line under it
  return { state: "ready", basin: { id: "spot", name: water }, vm };
}
