/**
 * (T1317, owner 2026-11-30: "A but make sure the flow band is the same as everywhere else. it will be the same component
 * everywhere") A VISIT'S SUMMARY CARD: the flow with its trend and where it sat for the time of year (the app's own flow band,
 * `LegendRamp`, drawn by the page), then four small weather tiles: air and cloud, rain over the 3 days before, pressure and
 * its trend, wind. Everything is from the visit's FROZEN RECORD; what it does not hold is a dash and says "not recorded",
 * never a guess. PURE: the page draws what this returns.
 */
import { SPOT_PAGE_WORDS } from "./spotPageWords";
import { figureIn, bandShort } from "./standing";
import { standing } from "./flow";
import { GAUGE_PAGE_WORDS, observedTrend } from "./gaugePage";
import { weatherCell, weatherMark, type Units } from "./units";

type TrendKey = keyof typeof GAUGE_PAGE_WORDS.trend;

/** What the summary reads of a visit's record (the page's view model resolves the flow: the reading's, or the day's). */
export interface SummaryRecord {
  visitedAt: number;
  /** the visit's flow in m³/s with its place for the time of year (0–1), from the reading taken on the day or the day's mean; null: none */
  flow: { discharge: number; percentile: number | null } | null;
  /** yesterday's mean flow (the week's last day), the trend's anchor; null: none */
  flowBefore: number | null;
  weather: { tempC: number | null; windKph: number | null; pressureHpa: number | null;
             window: { before: { cloudPct: number | null; pressureHpa: number | null } | null;
                       at: { cloudPct: number | null; pressureHpa: number | null; tempC?: number | null; windKph?: number | null } | null;
                       after: { cloudPct: number | null; pressureHpa: number | null } | null } | null } | null;
  /** the week before, for the 3 days' rain */
  weekRain: readonly { date: string; precipMm: number | null }[] | null;
}

export interface SummaryTile {
  key: "air" | "rain" | "pressure" | "wind";
  /** "6°", "12 mm", "1012", "8" */
  top: string;
  /** "80% cloud", "3 days", "rising", "km/h" */
  sub: string;
  /** said whole: "Air 6 degrees, 80% cloud" / "Rain over the 3 days before: not recorded" */
  said: string;
}
export interface FlowSummary {
  /** "Flow 42 m³/s" */
  head: string;
  /** "falling" / "rising" / "steady", null when no trend can be read */
  trend: string | null;
  /** "normal for late Nov" — the band's middle word */
  normal: string;
  /** where the visit sat on the flow band (0–1), null: the band is not drawn */
  mark: number | null;
  /** the standing in the band's own short word ("Low"), for the visit card's pill; null with no percentile */
  word: string | null;
}
export interface VisitSummary {
  flow: FlowSummary | null;
  /** said when there is no flow */
  noFlow: string;
  tiles: readonly SummaryTile[];
}

const W = SPOT_PAGE_WORDS.visit;
const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const r0 = (v: number): string => String(Math.round(v));
/** a pressure change under this (hPa over the two hours) is "steady" */
const PRESSURE_STEADY_HPA = 1;

export const PRESSURE_WORDS = { rising: "rising", falling: "falling", steady: "steady" } as const;

/** The flow card's figures for one visit (also the visit card's pill). */
export function flowSummary(r: Pick<SummaryRecord, "visitedAt" | "flow" | "flowBefore">): FlowSummary | null {
  if (!r.flow) return null;
  const t: TrendKey | null = r.flowBefore === null ? null : observedTrend(r.flowBefore, r.flow.discharge);
  const p = num(r.flow.percentile) ? r.flow.percentile : null;
  return {
    head: W.flowOf(figureIn(r.flow.discharge, "discharge"), "m³/s"),
    trend: t === null ? null : GAUGE_PAGE_WORDS.trend[t],
    normal: W.normalFor(r.visitedAt),
    mark: p,
    word: p === null ? null : bandShort(standing(p)),
  };
}

/** (T1458) `units`: the air, rain and wind tiles in °F, in and mph under Imperial; cloud (%) and pressure (hPa) as they are. */
export function visitSummary(r: SummaryRecord, units: Units = "metric"): VisitSummary {
  const w = r.weather;
  const cloud = w?.window?.at?.cloudPct ?? null;
  // (T2036) the table's own hour first, so the box and the table say the same: also on a visit saved before, whose box took another hour
  const tempC = w?.window?.at?.tempC ?? w?.tempC, windKph = w?.window?.at?.windKph ?? w?.windKph;
  const air = num(tempC) ? `${weatherCell("air", tempC, units)}°` : null;
  // the 3 days before the visit: every one of them must be recorded, or the tile is not recorded (a partial sum is a guess)
  const last3 = r.weekRain?.slice(-3) ?? [];
  const rainMm = last3.length === 3 && last3.every((d) => num(d.precipMm)) ? last3.reduce((a, d) => a + d.precipMm!, 0) : null;
  // whole mm, as before; inches keep two decimals (12 mm is 0.47 in)
  const rain = rainMm === null ? null : units === "imperial" ? weatherCell("rain", rainMm, units) : String(Math.round(rainMm));
  const rainMark = weatherMark("rain", units), windMark = weatherMark("wind", units);
  const pB = w?.window?.before?.pressureHpa ?? null, pA = w?.window?.after?.pressureHpa ?? null;
  const pNow = w?.window?.at?.pressureHpa ?? w?.pressureHpa ?? null;
  const pTrend = num(pB) && num(pA) ? (pA - pB > PRESSURE_STEADY_HPA ? PRESSURE_WORDS.rising
    : pA - pB < -PRESSURE_STEADY_HPA ? PRESSURE_WORDS.falling : PRESSURE_WORDS.steady) : null;
  const wind = num(windKph) ? weatherCell("wind", windKph, units) : null;
  const tiles: SummaryTile[] = [
    { key: "air", top: air ?? W.blank, sub: num(cloud) ? `${r0(cloud)}% cloud` : W.notRecorded,
      said: air === null ? `Air: ${W.notRecorded}` : `Air ${air}${num(cloud) ? `, ${r0(cloud)}% cloud` : ""}` },
    { key: "rain", top: rain === null ? W.blank : `${rain} ${rainMark}`, sub: rain === null ? W.notRecorded : "3 days",
      said: rain === null ? `Rain over the 3 days before: ${W.notRecorded}` : `Rain over the 3 days before: ${rain} ${rainMark}` },
    { key: "pressure", top: num(pNow) ? r0(pNow) : W.blank, sub: pTrend ?? (num(pNow) ? "hPa" : W.notRecorded),
      said: num(pNow) ? `Pressure ${r0(pNow)} hPa${pTrend ? `, ${pTrend}` : ""}` : `Pressure: ${W.notRecorded}` },
    { key: "wind", top: wind ?? W.blank, sub: wind === null ? W.notRecorded : windMark,
      said: wind === null ? `Wind: ${W.notRecorded}` : `Wind ${wind} ${windMark}` },
  ];
  return { flow: flowSummary(r), noFlow: W.flowNone, tiles };
}
