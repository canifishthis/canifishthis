/**
 * (T2187, owner 2027-01-01 "Days 1: rows"; "streams without a gauge should be able to have a user go to the nearest gauge in terms of influence")
 * A WATER WITH NO GAUGE OF ITS OWN: the likely word for now and each of the next days, what else it could be, and the gauge that says most about
 * it. The words come from the panel's own answers (`usePanelAsk`, the map's colours), so the page and the map agree. No number is made up here.
 */
import { aboutKm, BAND_SHORT_ORDER, donorCounted, interval, localDate, metresApart, now as clockNow, standing, type ClarityStep, type Standing } from "@app/core";
import type { DonorRow, PanelAnswer, SectionId, WaterSource } from "@app/data";
import { alongKm } from "./panel/donor";
import type { PanelFeed } from "./panel/feed";
import { usePanelAsk } from "./panel/standings";

const DAY = 24 * 3_600_000;
/** the days an estimate is offered for: now and three more. Further on it is right little more often than chance (nearby gauges' forecasts, tested) */
const DAYS = 4;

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

export function useCreekDays(source: WaterSource, feed: PanelFeed | undefined, section: SectionId | null, retry = 0,
                             clarityOn?: (day: string) => ClarityStep | null): CreekDay[] {
  // one ask a day, always the same four
  const d0 = usePanelAsk(source, feed, section, "discharge", 0, null, retry), d1 = usePanelAsk(source, feed, section, "discharge", 1, null, retry);
  const d2 = usePanelAsk(source, feed, section, "discharge", 2, null, retry), d3 = usePanelAsk(source, feed, section, "discharge", 3, null, retry);
  return creekDaysOf([d0, d1, d2, d3].slice(0, DAYS).map((d) => d.value.answer), clockNow(), clarityOn);
}

export interface BestGauge { readonly station: string; readonly name: string; readonly percentile: number; readonly far: { readonly about: string; readonly way: "up" | "down" | null } | null }

/**
 * THE GAUGE THAT SAYS MOST about this water: on the same river system first, up or down, by its share of the answer; only where none reports
 * there, one of the rivers nearby.
 */
export function bestGauge(rows: readonly DonorRow[], here: { lat: number; lon: number } | null): BestGauge | null {
  const on = rows.filter((r) => donorCounted(r) && r.percentile !== null);
  const system = on.filter((r) => r.near === undefined), from = system.length ? system : on;
  const r = from.reduce<DonorRow | null>((m, x) => (!m || x.weight > m.weight ? x : m), null);
  if (!r) return null;
  const along = r.near === undefined ? alongKm(r) : null;
  const line = here && r.route?.lat != null && r.route.lon != null ? metresApart(here, { lat: r.route.lat, lon: r.route.lon }) / 1000 : null;
  const far = along !== null ? { about: aboutKm(along), way: r.role } : line !== null ? { about: aboutKm(line), way: null } : null;
  return { station: r.station, name: r.route?.name ?? r.station, percentile: r.percentile!, far };
}
