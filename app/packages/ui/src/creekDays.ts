/**
 * (T2196, owner 2027-01-01 "Days 1: rows"; "streams without a gauge should be able to have a user go to the nearest gauge in terms of influence")
 * A WATER WITH NO GAUGE OF ITS OWN: the likely word for now and each of the next days, what else it could be, and the gauge that says most about
 * it. The words come from the panel's own answers (`usePanelAsk`, the map's colours), so the page and the map agree. No number is made up here.
 */
import { aboutKm, BAND_SHORT_ORDER, donorCounted, donorState, forecastDoubt, interval, localDate, metresApart, now as clockNow, readingCurrentNow, standing, type ClarityStep, type Standing } from "@app/core";
import type { DonorRow, PanelAnswer, SectionId, WaterSource } from "@app/data";
import { alongKm, doubtsOf } from "./panel/donor";
import type { PanelFeed } from "./panel/feed";
import { usePanelAsk } from "./panel/standings";
import { useAsync } from "./async";
import { useFeedVersion } from "./feedVersion";

const DAY = 24 * 3_600_000;
/** now and the three days after it have a row each, said or not. A later one has a row where the map colours it (T2207): the page of the lower Squamish
 *  ended at "High" on the day before the map's "very high". Where only gauges of other rivers speak, the feed itself ends at the third day */
const ALWAYS = 4;

export interface CreekDay {
  readonly day: string;
  /** null: no estimate for that day */
  readonly standing: Standing | null;
  /** the other words inside the estimate's own range, low to high, next to the likely one */
  readonly could: readonly Standing[];
  /** it climbs out of the day before's word, to high or more */
  readonly rises: boolean;
  readonly step: ClarityStep | null;
}

const at = (s: Standing): number => BAND_SHORT_ORDER.indexOf(s as (typeof BAND_SHORT_ORDER)[number]);

/** One answer as a likely word and its neighbours: one step each way at most, or the line would say "anything". */
export function likelyOf(a: PanelAnswer["answer"]): { standing: Standing; could: Standing[] } | null {
  if (!a.ok) return null;
  const word = standing(a.value.percentile), k = at(word);
  if (k < 0) return null;
  const [lo, hi] = interval(a.value).map((v) => at(standing(v / 100))) as [number, number];
  const could: Standing[] = [];
  if (lo < k) could.push(BAND_SHORT_ORDER[k - 1]!);
  if (hi > k) could.push(BAND_SHORT_ORDER[k + 1]!);
  return { standing: word, could };
}

export function creekDaysOf(answers: readonly PanelAnswer["answer"][], today: number, clarityOn?: (day: string) => ClarityStep | null): CreekDay[] {
  let before: number | null = null;
  const noon = Date.parse(`${localDate(today)}T12:00:00Z`);
  return answers.map((a, n) => {
    const day = new Date(noon + n * DAY).toISOString().slice(0, 10), l = likelyOf(a), k = l ? at(l.standing) : null;
    const rises = n > 0 && k !== null && before !== null && k > before && k >= at("above");
    if (k !== null) before = k;
    return { day, standing: l?.standing ?? null, could: l?.could ?? [], rises, step: clarityOn?.(day) ?? null };
  });
}

/** The rows that are shown: the first ones always, then up to the last day with an estimate. */
export function rowsShown(days: readonly CreekDay[]): CreekDay[] {
  const last = days.reduce((m, d, k) => (d.standing !== null ? k : m), -1);
  return days.slice(0, Math.max(ALWAYS, last + 1));
}

/** (T2207) The one line on how far these days may be trusted (`forecastDoubt`): said where the app is not sure of one of them. */
export function daysDoubt(ahead: readonly Pick<PanelAnswer, "answer" | "rows">[]): string | null {
  const marks = ahead.filter((a) => a.answer.ok).map((a) => doubtsOf(a.rows));
  return forecastDoubt({ far: marks.some((m) => m.far), apart: marks.some((m) => m.apart) });
}

export function useCreekDays(source: WaterSource, feed: PanelFeed | undefined, section: SectionId | null, retry = 0,
                             clarityOn?: (day: string) => ClarityStep | null): { readonly days: CreekDay[]; readonly reading: boolean; readonly doubt: string | null } {
  // one ask a day, always the same eight: now and the seven days of the map
  const d0 = usePanelAsk(source, feed, section, "discharge", 0, null, retry), d1 = usePanelAsk(source, feed, section, "discharge", 1, null, retry);
  const d2 = usePanelAsk(source, feed, section, "discharge", 2, null, retry), d3 = usePanelAsk(source, feed, section, "discharge", 3, null, retry);
  const d4 = usePanelAsk(source, feed, section, "discharge", 4, null, retry), d5 = usePanelAsk(source, feed, section, "discharge", 5, null, retry);
  const d6 = usePanelAsk(source, feed, section, "discharge", 6, null, retry), d7 = usePanelAsk(source, feed, section, "discharge", 7, null, retry);
  const asks = [d0, d1, d2, d3, d4, d5, d6, d7];
  return { days: rowsShown(creekDaysOf(asks.map((d) => d.value.answer), clockNow(), clarityOn)), reading: section !== null && asks.some((d) => d.loading),
           doubt: daysDoubt(asks.slice(1).map((d) => d.value)) };
}

export interface BestGauge { readonly station: string; readonly name: string; /** null: a gauge of this water that reports and can't say high or low */ readonly percentile: number | null; readonly far: { readonly about: string; readonly way: "up" | "down" | null } | null }

/**
 * THE GAUGE THAT SAYS MOST about this water: on the same river system first, up or down, by its share of the answer; only where none reports
 * there, one of the rivers nearby.
 */
export function bestGauge(rows: readonly DonorRow[], here: { lat: number; lon: number } | null, onWater: readonly GaugeOnWater[] = []): BestGauge | null {
  const own = here && onWater.map((g) => ({ ...g, km: metresApart(here, g) / 1000 })).reduce<(GaugeOnWater & { km: number }) | null>((m, g) => (!m || g.km < m.km ? g : m), null);
  const best = bestDonor(rows, here);
  // a gauge on this very river, no further off than the one the estimate rests on most; how far is not said, since `here` may be the river's middle
  return own && (!best || own.km <= best.km) ? { station: own.station, name: own.name, percentile: own.percentile, far: null } : best && best.gauge;
}

/** (T2196) A gauge standing on this water though the estimate for this stretch does not use it (the Squamish's near Brackendale). (T2213) One whose level can't be
 *  held to its record (the Deadman's, its zero moved) stands there too, with no high or low. */
export interface GaugeOnWater { readonly station: string; readonly name: string; readonly percentile: number | null; readonly lat: number; readonly lon: number }
export function useGaugesOnWater(source: WaterSource, feed: PanelFeed | undefined, section: SectionId | null): readonly GaugeOnWater[] {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    const on = await source.gaugesOnWater(section!);
    if (!on.length || !feed) return [];
    const [index, points] = await Promise.all([feed.index(), source.gaugePoints()]);
    return on.flatMap((g) => {
      const p = points.find((x) => x.station === g.station), e = index?.stations[g.station], percentile = e?.percentile ?? null;
      return p && e && (percentile !== null || (e.observedAt && readingCurrentNow(e.observedAt, clockNow()))) ? [{ station: g.station, name: g.name, percentile, lat: p.lat, lon: p.lon }] : [];
    });
  }, `gauges-on-water:${section ?? ""}#${v}`, section !== null, `gauges-on-water:${section ?? ""}`);
  return got.state === "ready" ? got.value : NONE;
}
const NONE: readonly GaugeOnWater[] = [];

function bestDonor(rows: readonly DonorRow[], here: { lat: number; lon: number } | null): { gauge: BestGauge; km: number } | null {
  const on = rows.filter((r) => donorCounted(r) && donorState(r).kind === "reads");
  const system = on.filter((r) => r.near === undefined), from = system.length ? system : on;
  const r = from.reduce<DonorRow | null>((m, x) => (!m || x.weight > m.weight ? x : m), null);
  if (!r) return null;
  const along = r.near === undefined ? alongKm(r) : null;
  const line = here && r.route?.lat != null && r.route.lon != null ? metresApart(here, { lat: r.route.lat, lon: r.route.lon }) / 1000 : null;
  const far = along !== null ? { about: aboutKm(along), way: r.role } : line !== null ? { about: aboutKm(line), way: null } : null;
  return { gauge: { station: r.station, name: r.route?.name ?? r.station, percentile: r.percentile!, far }, km: along ?? line ?? Infinity };
}
