/**
 * (T1194) THE GAUGE PAGE'S DATA, finished: what the app's gauge screen and the site's gauge page (the one shared piece,
 * `ui-native/GaugeBody.tsx`) say of a station — hooks and a pure VM, so the words are decided here and drawn there (AGENTS 25).
 *
 *   `gaugeReadingVM`   the reading line, its standing and colour-bar position, from the feed's reading; or, with no CURRENT
 *                      reading (core `readingCurrentNow`, T1205: by the clock; this file only calls it), the plain line saying when it last reported.
 *   `useGaugePage`     the release's facts for one station (`readGaugePage`): name, flags, the waters it serves.
 */
import { CONDITIONS_WORDS, GAUGE_PAGE_WORDS, ICE_LINE, donorLastReport, noSignalSentence, capFirst, measuredTrend, tidalMean, tidalMeanLine, figureIn, freshness, now as clockNow, readingAgeLine,
         readingCurrentNow, readingRanked, readingStanding, type Standing } from "@app/core";
import type { Parameter, SectionId, Series, StationId, WaterSource } from "@app/data";
import { readGaugePage, readGaugeStand, type GaugePageFacts, type ReleaseLoader } from "@app/data/release";
import { useSyncExternalStore } from "react";
import { readingAt, useSeries, type Conditions } from "./hooks";
import { currentFigure, readingQuantityOf, type ReadingVM } from "./panel/conditions";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, type Async } from "./async";

export interface GaugeReadingVM {
  /** "8.01 m³/s": the figure with its unit; null: no current reading */
  figure: string | null;
  quantity: Parameter | null;
  /** the standing in one line ("Far lower than normal · lower than …"); null where the reading has no record to rank by */
  standing: string | null;
  /** the reading's place on the colour bar, 0–1; null: no mark (no current reading, or not ranked) */
  percentile: number | null;
  /** the reading is ranked against the record (core `readingRanked`, `donorState`'s own rule): the bar's mark and the standing exist only then */
  ranked: boolean;
  /** (T1194, owner 2026-11-26 and 11-27) "falling", beside the big reading: Flow by ratio, Level by change (not on tidal water); a current reading with a measured line a day back; else null */
  trend: string | null;
  /** (T2144) a gauge the tide moves, on Level and ranked: the average the standing speaks of; else null */
  mean: string | null;
  /** (T2213) that average as a number: what stands beside the word */
  average: number | null;
  /** the foot line: how old the reading is */
  age: string | null;
  /** (T2211) with no signal the standing says since when, so what ice does to the number has a line of its own; else null (the standing says it) */
  ice: string | null;
  /** no current reading: when it last reported, said plainly */
  noReading: string | null;
}

/**
 * The reading as the page says it, JUDGED BY THE CLOCK (T1205, core `readingCurrentNow`: older than 8 h before `at`, the reading is not
 * today's — the very rule the Conditions card, the map's dots and the feed's index use, so the page cannot disagree with them). `at`:
 * the instant judged against, `clock.ts` `now()`: the page re-renders on the gauge feed's beat (`useFeedVersion`), so an open page
 * goes old as time passes with no fetch.
 */
export function gaugeReadingVM(c: Conditions | null, measured: Pick<Series, "at" | "values"> | null = null,
                               at: number = clockNow(), tidal = false,
                               /** (T1950) `useNoSignal`: the last reading stays, with its time, no rank and no trend */
                               noSignal: string | null = null): GaugeReadingVM {
  const none = (last: string): GaugeReadingVM => ({ figure: null, quantity: null, standing: null, percentile: null, ranked: false, trend: null, mean: null, average: null, age: null, ice: null,
                                                    noReading: GAUGE_PAGE_WORDS.noReading(last) });
  if (noSignal && !(c && readingQuantityOf(c))) return { ...none(""), noReading: noSignalSentence(noSignal, at) };
  if (!c) return none("There is no live reading from this gauge.");
  const rq = readingQuantityOf(c);
  if (noSignal && rq)
    return { figure: `${figureIn(rq.figure, rq.quantity)} ${CONDITIONS_WORDS.unit[rq.quantity]}`, quantity: rq.quantity,
             standing: noSignalSentence(noSignal, at, rq.quantity), percentile: null, ranked: false, trend: null, mean: null, average: null, ice: c?.ice ? ICE_LINE : null,
             age: readingAgeLine(freshness(c.fetchedAt, at), readingAt(c, rq.quantity), undefined, !!c.kept), noReading: null };
  if (!rq || !readingCurrentNow(readingAt(c, rq.quantity), at)) return none(donorLastReport(c.observedAt));
  const ranked = readingRanked(c);                // core decides what a reading is (T123); this file only switches over it
  return {
    figure: `${figureIn(rq.figure, rq.quantity)} ${CONDITIONS_WORDS.unit[rq.quantity]}`,
    quantity: rq.quantity,
    standing: ranked ? readingStanding({ percentile: c.percentile, standing: c.standing as Standing | null,
                                        ...(c.rankedAt !== undefined ? { rankedAt: c.rankedAt } : {}), observedAt: c.observedAt })
      : c.ice ? ICE_LINE : null,   // (T1845) the ice says why there is no rank
    percentile: ranked ? c.percentile! : null, ranked,
    // Flow by the ratio, Level by the change in the stage (a 2 cm deadband); tidal water none (the tide swings the stage metres); no line, no word
    trend: measured ? (() => { const t = measuredTrend(rq.quantity, tidal || c.tidal === true, measured); return t && !(c.ice && t === "rise") ? GAUGE_PAGE_WORDS.trend[t] : null; })() : null,   // (T2125) as on the river's page: ice lifts a reading with no more water coming
    mean: measured && ranked && (tidal || c.tidal === true) ? tidalMeanLine(rq.quantity, measured) : null,
    average: measured && ranked && rq.quantity === "level" && (tidal || c.tidal === true) ? tidalMean(measured.at, measured.values) : null,
    age: readingAgeLine(freshness(c.fetchedAt, at), readingAt(c, rq.quantity), undefined, !!c.kept),
    ice: null,
    noReading: null,
  };
}

/**
 * (T2103, owner 2026-12-28 "A: Own line") THE SAME WORD ON THE RIVER'S PAGE, of the figure the gauge card shows (`quantity`): what the line did over
 * the last day. Null: no current figure, tidal water on Level, a line that has turned or stops short, or one not read yet.
 */
export function useReadingTrend(source: Pick<WaterSource, "gaugeSeries">, station: StationId | null, quantity: Parameter,
                                reading: Pick<ReadingVM, "figures" | "notNow" | "tidal"> | null, ice = false): { readonly key: keyof typeof GAUGE_PAGE_WORDS.trend; readonly word: string } | null {
  const asks = station !== null && currentFigure(reading, quantity) !== null;
  const got = useSeries(source, station, "72h", quantity, undefined, asks), line = asks && got.state === "ready" ? got.value : null;
  if (!line || line.parameter !== quantity) return null;
  const end = line.values.reduce<number>((l, v, i) => (v !== null && v !== undefined ? i : l), -1);
  if (end < 0 || !readingCurrentNow(line.at[end]!, clockNow())) return null;
  const key = measuredTrend(quantity, reading?.tidal === true, line);
  // ice lifts a reading with no more water coming: no "Rising" over the line that says so
  return key && !(ice && key === "rise") ? { key, word: capFirst(GAUGE_PAGE_WORDS.trend[key]) } : null;
}

/** (T2144) The average a tidal gauge's level is ranked by, for the river's page as on the gauge's own; null: not tidal, not Level, no current figure. */
export function useTidalMean(source: Pick<WaterSource, "gaugeSeries">, station: StationId | null, quantity: Parameter,
                             reading: Pick<ReadingVM, "figures" | "notNow" | "tidal"> | null): { readonly line: string; readonly value: number } | null {
  const asks = station !== null && quantity === "level" && reading?.tidal === true && currentFigure(reading, quantity) !== null;
  const got = useSeries(source, station, "72h", quantity, undefined, asks), line = asks && got.state === "ready" ? got.value : null;
  const value = line && line.parameter === quantity ? tidalMean(line.at, line.values) : null;
  return value === null ? null : { line: tidalMeanLine(quantity, line!)!, value };
}

/**
 * WHERE A GAUGE DOT IS TAPPABLE (acceptance 8): the Conditions tab only, and not while (wide) search is open. The Map tab and the
 * Runs tab keep their taps as they were. (T1315: pick mode is the add page's own map now, not a mode of this one.)
 */
export const gaugeTapOn = (o: { tab: string; wideSearch: boolean }): boolean =>
  o.tab === "conditions" && !o.wideSearch;

/** The release's facts for one station; `value` null once read: the release holds no such station. */
export function useGaugePage(loader: ReleaseLoader | null, station: string): { page: Async<GaugePageFacts | null>; lost: boolean; again: () => void } {
  const ask = useAskAgain();
  const page = useAsync(async () => (loader ? readGaugePage(loader, station) : null), `gauge-page:${loader?.release ?? ""}:${station}${ask.n ? `#${ask.n}` : ""}`, loader !== null);
  // (T2005) a lost file is asked again by itself; `lost` stands until an answer is in
  return { page, lost: useRetried(ask, page.state, station), again: ask.again };
}

/** (T2196) The stretch a gauge stands on (the release's own match); null: on no water here, or not read yet. */
export function useGaugeStand(loader: ReleaseLoader | null, station: string): SectionId | null {
  const got = useAsync(async () => (loader ? (await readGaugeStand(loader, station))?.sid ?? null : null), `gauge-stand:${loader?.release ?? ""}:${station}`, loader !== null);
  return got.state === "ready" ? got.value as SectionId | null : null;
}

/**
 * (T1556) THE LATEST TAP WINS: a gauge tap shows its dot lit for `GAUGE_LIT_MS` before the page opens, so a water tapped in that
 * beat must win. `begin` numbers a gauge tap; any other tap (`cancel`) or a newer gauge tap makes the older one stale, and the
 * stale one does not open its page (`live`).
 */
export class LatestTap {
  private n = 0;
  begin(): number { return ++this.n; }
  cancel(): void { this.n++; }
  live(token: number): boolean { return token === this.n; }
}

/**
 * (T1556, owner 2026-12-13: "It opens gauge not river. It should highlight the gauge dot not a river line") THE TAPPED GAUGE DOT
 * IS LIT: a ring round the dot in the map's selection ink (`color.highlight`, the ring a tapped water wears), put out when the
 * gauge page closes. How long the dot shows before the page covers the map: about what a water tap shows (the click's wait). A
 * proposal until the owner says how long, or that the page opens at once.
 */
export const GAUGE_LIT_MS = 350;

export interface GaugeLitStore {
  lit(): string | null;
  light(station: string): void;
  drop(): void;
  subscribe(f: () => void): () => void;
}

export function gaugeLitStore(): GaugeLitStore {
  let lit: string | null = null;
  const subs = new Set<() => void>();
  const set = (next: string | null) => { if (next === lit) return; lit = next; for (const f of [...subs]) f(); };
  return { lit: () => lit, light: (st) => set(st), drop: () => set(null), subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; } };
}

/** What the map lights: the tapped station, or null. */
export function useGaugeLit(store: GaugeLitStore): string | null {
  return useSyncExternalStore(store.subscribe, store.lit, store.lit);
}

/**
 * (T1556) The `gauges` GeoJSON with ONE station's dot lit (`lit: true` on its feature; the `gauge-dot` layer rings it). The same
 * text back when nothing is lit or the station has no dot, so the map's source is not rewritten for nothing.
 */
export function litGaugeJSON(raw: string | null | undefined, station: string | null): string | null {
  if (!raw || station === null) return raw ?? null;
  const fc = JSON.parse(raw) as { features: { properties: Record<string, unknown> }[] };
  let hit = false;
  for (const f of fc.features) if (f.properties.station === station) { f.properties.lit = true; hit = true; }
  return hit ? JSON.stringify(fc) : raw;
}
