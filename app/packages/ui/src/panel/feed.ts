/**
 * THE LIVE FEED AS THE PANEL HOOKS READ IT: the day's index, a quiet gauge's last report from its own file, and the
 * Province's forecast attribution.
 */
import { useMemo } from "react";
import { answerFrom, type DonorRow, type GaugeFeed, type PanelAnswer, type SectionId, type StationId, type WaterSource } from "@app/data";
import { offlineAs, donorCounted, now, readingCurrentNow } from "@app/core";
import { useAsync, type Async } from "../async";
import { useFeedVersion } from "../feedVersion";

type Index = Parameters<typeof answerFrom>[1];

/** The live feed as the panel hooks read it: one call for the day's index. */
export type PanelFeed = {
  index(): Promise<Index>;
  /** A station's last report from its own file (`GaugeFeed.lastReport`), for a quiet gauge the index has dropped. */
  lastReport?(station: StationId): Promise<string | null | undefined>;
  /** (T256) A station's raw observations (`GaugeFeed.observations`): the chart drawn before its envelope lands. */
  observations?: GaugeFeed["observations"];
  /** (T2169) The forecasts a reader can pick from (`GaugeFeed.choices`). */
  choices?: GaugeFeed["choices"];
  /** (T2181) How clear the rivers are (`GaugeFeed.clarity`). */
  clarity?: GaugeFeed["clarity"];
  clarityPlaces?: GaugeFeed["clarityPlaces"];
  /** (T2211) Sends again what hangs (`GaugeFeed.stuck`). */
  stuck?: GaugeFeed["stuck"];
};

/**
 * The quiet donors whose last report the index does not carry — the ones worth asking their own file about. A file
 * that was read and holds nothing (null) marks its row `noData`, so the silent line can say the station "has never
 * reported"; a file that could not be read (undefined: a 404, offline) leaves the row as it was — not known.
 */
export function lastReportWanted(rows: readonly DonorRow[]): string[] {
  return rows.filter((r) => !donorCounted(r) && !r.observedAt).map((r) => r.station);
}

/**
 * THE LAST REPORTS, onto the rows (owner 2026-10-21): only a quiet row with none of its own takes one; the index's word
 * always stands. Returns the same array when there is nothing to fill.
 */
export function withLastReports(rows: readonly DonorRow[],
                                got: ReadonlyMap<string, string | null | undefined>): DonorRow[] {
  const want = new Set(lastReportWanted(rows));
  const heard = (s: string) => want.has(s) && got.get(s) !== undefined;
  if (![...want].some(heard)) return rows as DonorRow[];
  return rows.map((r) => {
    if (!heard(r.station)) return r;
    const at = got.get(r.station);
    return at ? { ...r, observedAt: at } : { ...r, noData: true as const };
  });
}

/** `withLastReports`, fetched: one file per quiet, index-less donor, through the feed's own cache. */
export function useLastReports(feed: PanelFeed | undefined, panel: PanelAnswer): PanelAnswer {
  const want = lastReportWanted(panel.rows);
  const key = `last:${want.join(",")}`;
  const v = useFeedVersion("gauges");
  const got = useAsync(
    async () => new Map(await Promise.all(
      want.map(async (s) => [s, await feed!.lastReport!(s as StationId).catch(offlineAs(undefined))] as const))),   // (T368)
    `${key}#${v}`, !!feed?.lastReport && want.length > 0, key);
  const map = got.state === "ready" ? got.value : null;
  return useMemo(() => {
    if (!map) return panel;
    const rows = withLastReports(panel.rows, map);
    return rows === panel.rows ? panel : { ...panel, rows };
  }, [panel, map]);
}

/** (T1851) A water with gauges of its own where none may speak for the part shown: whose they are, and which report now. */
export interface GaugesElsewhere {
  water: { name: string | null; kind: string | null };
  gauges: readonly { station: StationId; name: string }[];
}

/**
 * (T1851) THE GAUGES A WATER HAS ALL THE SAME, for a section nothing speaks for: null when it has none that reports. With no
 * feed to ask, every one it has. `section` null: nothing is asked.
 */
export function useGaugesElsewhere(source: WaterSource, feed: PanelFeed | undefined, section: SectionId | null): Async<GaugesElsewhere | null> {
  const v = useFeedVersion("gauges");
  return useAsync(async (): Promise<GaugesElsewhere | null> => {
    const on = await source.gaugesOnWater(section!);
    if (!on.length) return null;
    const [index, water] = await Promise.all([feed ? feed.index().catch(offlineAs(null)) : null, source.waterFor(section!)]);
    const gauges = index ? on.filter((g) => index.stations[g.station] !== undefined) : on;
    return gauges.length ? { water: { name: water?.name ?? null, kind: water?.kind ?? null }, gauges } : null;
  }, `gauges-elsewhere:${section ?? ""}#${v}`, section !== null, `gauges-elsewhere:${section ?? ""}`);
}

/** (T1855) A gauge's own water temperature with its time, or null: it measures none, or its last one is too old (the feed's reader drops it). */
export function useGaugeTemperature(feed: Partial<PanelFeed> | null | undefined, station: StationId | null): { c: number; at: number } | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => {
    const row = (await feed!.index!())?.stations[station!], at = Date.parse(row?.temperatureAt ?? "");
    return row && typeof row.temperatureC === "number" && Number.isFinite(at) ? { c: row.temperatureC, at } : null;
  }, `gauge-temperature:${station ?? ""}#${v}`, !!feed?.index && station !== null, `gauge-temperature:${station ?? ""}`);
  return station !== null && got.state === "ready" ? got.value : null;
}

/** (T1950) No signal, and this gauge's reading grew too old since: when the readings the phone holds were written (ISO); null otherwise. */
export function useNoSignal(feed: Partial<PanelFeed> | null | undefined, station: StationId | null): Async<string | null> {
  const v = useFeedVersion("gauges");
  return useAsync(async () => (await feed!.index!())?.stations[station!]?.noSignal ?? null,
                  `no-signal:${station ?? ""}#${v}`, !!feed?.index && station !== null, `no-signal:${station ?? ""}`);
}

/** (T2022) The list's own word on this gauge where it is a reading of now: when it read and its rank; null: none, or too old. */
export function useListed(feed: Partial<PanelFeed> | null | undefined, station: StationId | null): Async<{ observedAt: string; percentile: number | null } | null> {
  const v = useFeedVersion("gauges");
  return useAsync(async () => {
    const row = (await feed!.index!())?.stations[station!];
    return row?.observedAt && !row.noSignal && readingCurrentNow(row.observedAt, now()) ? { observedAt: row.observedAt, percentile: row.percentile ?? null } : null;
  }, `listed:${station ?? ""}#${v}`, !!feed?.index && station !== null, `listed:${station ?? ""}`);
}

/** The Province's forecast attribution, as the live feed carries it (T52); null until it is in, or when absent. */
export function useForecastAttribution(feed: PanelFeed | undefined): string | null {
  const v = useFeedVersion("gauges");
  const got = useAsync(async () => (feed ? (await feed.index())?.forecastAttribution ?? null : null),
                       `forecast-attribution#${v}`, feed !== undefined, "forecast-attribution");
  return got.state === "ready" ? got.value ?? null : null;
}
