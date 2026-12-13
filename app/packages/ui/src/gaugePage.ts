/**
 * (T1194) THE GAUGE PAGE'S DATA, finished: what the app's gauge screen and the site's gauge page (the one shared piece,
 * `ui-native/GaugeReading.tsx`) say of a station — hooks and a pure VM, so the words are decided here and drawn there (AGENTS 25).
 *
 *   `gaugeReadingVM`   the reading line, its standing and colour-bar position, from the feed's reading; or, with no CURRENT
 *                      reading (core `readingCurrentNow`, T1205: by the clock; this file only calls it), the plain line saying when it last reported.
 *   `useGaugePage`     the release's facts for one station (`readGaugePage`): name, flags, the waters it serves.
 */
import { CONDITIONS_WORDS, GAUGE_PAGE_WORDS, donorLastReport, gaugeLevelTrend, gaugeTrend, figureIn, freshness, now as clockNow, readingAgeLine,
         readingCurrentNow, readingRanked, readingStanding, type Standing } from "@app/core";
import type { ItemId, Parameter, SectionId, Series, WaterSource } from "@app/data";
import { readGaugePage, type GaugePageFacts, type ReleaseLoader } from "@app/data/release";
import type { Conditions } from "./hooks";
import { readingQuantityOf } from "./panel/conditions";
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
  /** the foot line: how old the reading is */
  age: string | null;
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
                               at: number = clockNow(), tidal = false): GaugeReadingVM {
  const none = (last: string): GaugeReadingVM => ({ figure: null, quantity: null, standing: null, percentile: null, ranked: false, trend: null, age: null,
                                                    noReading: GAUGE_PAGE_WORDS.noReading(last) });
  if (!c) return none("There is no live reading from this gauge.");
  const rq = readingQuantityOf(c);
  if (!rq || !readingCurrentNow(c.observedAt, at)) return none(donorLastReport(c.observedAt));
  const ranked = readingRanked(c);                // core decides what a reading is (T123); this file only switches over it
  return {
    figure: `${figureIn(rq.figure, rq.quantity)} ${CONDITIONS_WORDS.unit[rq.quantity]}`,
    quantity: rq.quantity,
    standing: ranked ? readingStanding({ percentile: c.percentile, standing: c.standing as Standing | null,
                                        ...(c.rankedAt !== undefined ? { rankedAt: c.rankedAt } : {}), observedAt: c.observedAt }) : null,
    percentile: ranked ? c.percentile! : null, ranked,
    // Flow by the ratio, Level by the change in the stage (a 2 cm deadband); tidal water none (the tide swings the stage metres); no line, no word
    trend: measured && !(rq.quantity === "level" && tidal)
      ? (() => { const t = (rq.quantity === "discharge" ? gaugeTrend : gaugeLevelTrend)(measured.at, measured.values); return t ? GAUGE_PAGE_WORDS.trend[t] : null; })() : null,
    age: readingAgeLine(freshness(c.fetchedAt, at), c.observedAt, undefined, !!c.kept),
    noReading: null,
  };
}

/**
 * WHERE A GAUGE DOT IS TAPPABLE (acceptance 8): the Conditions tab only, and not while (wide) search is open. The Map tab and the
 * Runs tab keep their taps as they were. (T1315: pick mode is the add page's own map now, not a mode of this one.)
 */
export const gaugeTapOn = (o: { tab: string; wideSearch: boolean }): boolean =>
  o.tab === "conditions" && !o.wideSearch;

/** The release's facts for one station; `value` null once read: the release holds no such station. */
export function useGaugePage(loader: ReleaseLoader | null, station: string): Async<GaugePageFacts | null> {
  return useAsync(async () => (loader ? readGaugePage(loader, station) : null), `gauge-page:${loader?.release ?? ""}:${station}`, loader !== null);
}

/**
 * (T1556, owner 2026-12-13: "when users click on a gauge like a river it should highlight as it opens the same way") THE SECTIONS A
 * GAUGE TAP LIGHTS: the gauge's OWN water (the release's `gauge.item_id`, trust "own": by the water's item, never a section id,
 * AGENTS 5), whole, as the search and the water pages light a water. They go to the one cue (`PressCueStore.lightWater`), so the
 * map lights them through the same `highlight` and look a water tap uses. A gauge with no own water, or a water the release does
 * not hold, lights nothing.
 */
export function ownWaterOf(facts: Pick<GaugePageFacts, "serves"> | null): string | null {
  return facts?.serves.find((s) => s.trust === "own")?.item ?? null;
}

export async function gaugeWaterSections(loader: ReleaseLoader | null, source: Pick<WaterSource, "water"> | null, station: string): Promise<readonly SectionId[]> {
  if (!loader || !source) return [];
  const item = ownWaterOf(await readGaugePage(loader, station));
  return item === null ? [] : (await source.water(item as ItemId))?.sections ?? [];
}

/**
 * (T1556) THE LATEST TAP WINS: a gauge tap reads the release before it lights and opens, so a water tapped in that gap must win. `begin`
 * numbers a gauge tap; any other tap (`cancel`) or a newer gauge tap makes the older one stale, and a stale answer is dropped (`live`).
 */
export class LatestTap {
  private n = 0;
  begin(): number { return ++this.n; }
  cancel(): void { this.n++; }
  live(token: number): boolean { return token === this.n; }
}
