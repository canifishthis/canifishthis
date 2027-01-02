/**
 * (T2169) THE RIVER FORECAST THE READER PICKED ("Forecast from"), kept on the device, and the list they pick from. The pick is read by the gauge
 * feed itself (`httpFeed`'s `model`), so the map, the days, a creek with no gauge and a saved spot all follow one pick.
 *
 * THERE IS NO CONTROL UNTIL THE FEED OFFERS MODELS (`index.models`), and the name shown is the forecast IN USE (`index.model`), not the one asked
 * for: where the picked one is not here the blend stands in, under its own name.
 */
import { bcNow, forecastFromVM, forecastsHere, type ForecastsHere, FORECAST_ROW_DAYS, forecastUnsure, reportFailure, wallIso, type ForecastFromDay, type ForecastFromVM, type Horizon } from "@app/core";
import { answerFrom, basinForecastDays, sectionStanding, type Forecast, type SectionId, type StationId, type WaterSource } from "@app/data";
import { createContext, createElement, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync, type Async } from "./async";
import { sourceKey } from "./conditionsColour";
import { useFeedVersion } from "./feedVersion";
import type { PanelFeed } from "./panel";
import { useBcToday } from "./today";

interface TextStore { read(): string | null; write(text: string): void }
export interface ForecastModelSetting {
  /** null: the blend */
  get(): string | null;
  set(model: string | null): void;
  subscribe(on: () => void): () => void;
}

/** `moved`: the pick changed; the gauge feed's readers ask again. */
export function createForecastModelSetting(store: TextStore, moved: () => void): ForecastModelSetting {
  let model: string | null = null;
  try { model = store.read()?.trim() || null; } catch (e) { reportFailure(e); }   // unreadable: the blend, the default, and reported (W46)
  const subs = new Set<() => void>();
  return {
    get: () => model,
    set(v) {
      if (v === model) return;
      model = v;
      try { store.write(v ?? ""); } catch (e) { reportFailure(e); }   // a refused write costs the next start the choice: reported (W46)
      moved();
      for (const s of [...subs]) s();
    },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}

const Ctx = createContext<ForecastModelSetting | null>(null);
export function ForecastModelRoot({ setting, children }: { setting: ForecastModelSetting | null; children?: ReactNode }) {
  return createElement(Ctx.Provider, { value: setting }, children);
}
const never = () => () => undefined;

/** The model the reader picked; null: the blend (or an app that keeps no pick). */
function usePickedModel(): string | null {
  const s = useContext(Ctx), read = () => s?.get() ?? null;
  return useSyncExternalStore(s?.subscribe ?? never, read, read);
}

/** The model the days are of: the pick, and null where the feed no longer offers it or the blend stands in (the pick, for the moment that is not known yet; null if it can't be known). */
export function useModelInUse(index: (() => Promise<{ readonly model?: string } | null>) | undefined): string | null {
  const pick = usePickedModel(), v = useFeedVersion("gauges");
  const got = useAsync(async () => (await index!())?.model ?? null, `model-in-use:${pick ?? ""}#${v}`, pick !== null && index !== undefined, "model-in-use");
  return pick === null || !index ? null : got.state === "ready" ? got.value : got.state === "failed" ? null : pick;
}

/** The place the list's days are of: a watershed group (the map), a section of water (its page) or one gauge. */
export type ForecastPlace = { readonly basin: string } | { readonly section: SectionId } | { readonly station: StationId };
/** (T2187) One gauge's forecasts, each with its days as the page's own chart and table place them, so the list can never say another word than they do. */
export interface GaugeForecasts extends ForecastsHere { readonly daysOf: (model: string | null) => readonly ForecastFromDay[] }
export interface ForecastFrom {
  /** the forecast in use; null: the blend */
  readonly use: string | null;
  readonly pick: (model: string | null) => void;
  readonly source: WaterSource; readonly feed: PanelFeed; readonly place: ForecastPlace;
  /** (T2187) at one gauge: the forecasts that run there */
  readonly here?: GaugeForecasts;
}

/** The control's state at a place; null: nothing to pick here (the feed offers no models, or the app keeps no pick). */
export function useForecastFrom(source: WaterSource, feed: PanelFeed | undefined, place: ForecastPlace | null): ForecastFrom | null {
  const setting = useContext(Ctx), v = useFeedVersion("gauges");
  const got = useAsync(async () => { const i = await feed!.index(); return { any: (i?.models?.length ?? 0) > 0, use: i?.model ?? null }; },
                       `forecast-from#${v}`, feed?.choices !== undefined && setting !== null, "forecast-from");
  if (!setting || !feed || !place || got.state !== "ready" || !got.value.any) return null;
  return { use: got.value.use, pick: setting.set, source, feed, place };
}

/** (T2187) The control at one gauge, and the picked forecast where this gauge has none of it. `runs`: the gauge's own, as its chart reads them. */
export function useForecastAtGauge(source: Pick<WaterSource, "gaugeSeries">, feed: Partial<PanelFeed> | null | undefined, station: StationId | null, runs: readonly Forecast[], first: string | null,
                                   daysOf: (model: string) => readonly ForecastFromDay[]): { readonly from: ForecastFrom | null; readonly missing: string | null } {
  const place = useMemo(() => (station === null ? null : { station }), [station]);
  const use = useModelInUse(feed?.index), offered = useOffered(feed);
  const from = useForecastFrom(source as WaterSource, feed?.index ? feed as PanelFeed : undefined, place);
  return useMemo(() => {
    const { here, missing } = forecastsHere(offered, runs, use, first);
    return { from: from && here ? { ...from, use: here.use, here: { ...here, daysOf: (m) => daysOf(m ?? here.first) } } : null, missing };
  }, [from, offered, runs, use, first, daysOf]);
}
const NONE: readonly string[] = [];
function useOffered(feed: Partial<PanelFeed> | null | undefined): readonly string[] {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => (await feed!.index!())?.models ?? NONE, `forecasts-offered#${v}`, !!feed?.index, "forecasts-offered");
  return got.state === "ready" ? got.value : NONE;
}

/** The opened list (read only while it is open); `failed`: the models' file could not be read. */
export function useForecastFromList(f: ForecastFrom): { readonly list: Async<ForecastFromVM>; readonly again: () => void } {
  const v = useFeedVersion("gauges"), today = wallIso(useBcToday()), ask = useAskAgain();
  const at = "basin" in f.place ? `b:${f.place.basin}` : "station" in f.place ? `g:${f.place.station}` : `s:${f.place.section}`;
  const list = useAsync(async () => {
    const [got, daysAt] = await Promise.all([f.feed.choices!(), daysReader(f.source, f.place)]);
    return forecastFromVM(got?.models ?? [], f.use, bcNow(), (m) => daysAt(got?.by(m) ?? null));
  }, `forecast-from-list:${sourceKey(f.source)}:${at}:${f.use ?? ""}#${v}:${today}:${ask.n}`, !f.here, `forecast-from-list:${sourceKey(f.source)}:${at}`);
  useRetried(ask, list.state, at);
  const here = useMemo(() => (f.here ? forecastFromVM(f.here.models, f.use, bcNow(), f.here.daysOf, f.here.first) : null), [f.here, f.use, today]);
  return { list: here ? { state: "ready", value: here, error: null } : list, again: ask.again };
}

type Idx = Parameters<typeof answerFrom>[1];
/** The seven days at a place, from any index: the same arithmetic the map's row and the water's answer use. */
async function daysReader(source: WaterSource, place: ForecastPlace): Promise<(idx: Idx) => ForecastFromDay[]> {
  if ("basin" in place) {
    const members = (await source.standingClasses()).basins.get(place.basin) ?? [];
    return (idx) => (basinForecastDays(members, idx, "discharge", FORECAST_ROW_DAYS) ?? []).filter((d) => d.day > 0)
      .map((d) => ({ percentile: d.percentile, unsure: forecastUnsure(d) }));
  }
  if ("station" in place) return () => [];   // a gauge's days are its page's own (`here.daysOf`)
  const [panels, lakes] = await Promise.all([source.panelsFor([place.section]), source.lakeStationsFor([place.section])]);
  const panel = panels.get(place.section), lake = lakes.get(place.section);
  return (idx) => Array.from({ length: FORECAST_ROW_DAYS }, (_, i) => {
    const day = (i + 1) as Horizon, p = sectionStanding(panel, lake, idx, "discharge", day);
    return { percentile: p === null || p < 0 ? null : p, unsure: !!panel && answerFrom(panel, idx, "discharge", day).rows.some((r) => r.far || r.apart) };
  });
}
