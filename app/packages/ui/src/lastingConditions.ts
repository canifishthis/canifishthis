/**
 * (T2196) WHAT STAYS TRUE OF A WATER'S CONDITIONS, whatever the day: the gauge that reads it and how far off that is, whether its flow is controlled
 * upstream, and its normal flow by month. From the release alone, with no live read, for the web pages that are built ahead (`isPrerendering`), which may
 * be weeks old when somebody opens them. A water with no gauge of its own gets the best gauge to check and no numbers, as in the app.
 */
import { aboutKm, gaugeSides, metresApart, monthAbbr, onThisWater, type Band } from "@app/core";
import { usualShares, type PanelRoute, type SectionId, type StationId, type WaterSource } from "@app/data";
import { useAsync, type Async } from "./async";

export interface LastingGauge { readonly station: string; readonly name: string; /** it stands on this water */ readonly own: boolean; /** it reads a lake */ readonly lake?: true; readonly far: { readonly about: string; readonly way: "up" | "down" | null } | null }
export interface LastingConditions {
  readonly gauge: LastingGauge;
  readonly controlled: boolean;
  /** the middle half of past years at mid-month, m³/s; only of this water's own gauge; empty: no such record */
  readonly months: readonly { readonly label: string; readonly lo: number; readonly hi: number }[];
}
type Reads = Pick<WaterSource, "panelsFor" | "panelRoutes" | "lakeStationsFor" | "gaugeWaters" | "gaugesOnWater" | "gaugePoints" | "gaugeSeries">;

const MID_MONTH = Array.from({ length: 12 }, (_, m) => Math.round((Date.UTC(2027, m, 15) - Date.UTC(2027, 0, 1)) / 86_400_000));
/** the normal range at the middle of each month, from the record's bands by day of the year */
export function normalMonths(band: readonly (Band | null)[]): LastingConditions["months"] {
  const rows = MID_MONTH.flatMap((d, m) => { const b = band[d]; return b ? [{ label: monthAbbr(m), lo: b[1], hi: b[3] }] : []; });
  return rows.length === 12 ? rows : [];
}

/** along the river where the release knows the way, else as the crow flies */
function farOf(r: PanelRoute | undefined, here: { lat: number; lon: number } | null, near: boolean): LastingGauge["far"] {
  if (r && !near && r.alongM != null && r.path.length > 0) return { about: aboutKm(r.alongM / 1000), way: r.role };
  return here && r?.lat != null && r.lon != null ? { about: aboutKm(metresApart(here, { lat: r.lat, lon: r.lon }) / 1000), way: null } : null;
}

export async function readLasting(source: Reads, section: SectionId, here: { lat: number; lon: number } | null): Promise<LastingConditions | null> {
  const lake = (await source.lakeStationsFor([section])).get(section) ?? null;
  const months = async (st: StationId) => { const y = (await source.gaugeSeries(st, "year", "discharge"))?.value; return normalMonths(y?.yearBand ?? y?.band ?? []); };
  if (lake !== null) {
    const at = (await source.gaugePoints()).find((p) => p.station === lake);
    return at ? { gauge: { station: lake, name: at.name, own: true, lake: true, far: null }, controlled: false, months: [] } : null;
  }
  const panel = (await source.panelsFor([section])).get(section);
  if (!panel?.members.length) {
    // nothing speaks for this part, and yet its river may have a gauge (past a lake or a dam): named, and no flow of this part is told from it
    const other = (await source.gaugesOnWater(section))[0];
    return other ? { gauge: { station: other.station, name: other.name, own: false, far: null }, controlled: false, months: [] } : null;
  }
  const shares = usualShares(panel), used = panel.members.filter((m) => shares.has(m.station));
  const [routes, waters] = await Promise.all([source.panelRoutes(section), source.gaugeWaters(section, used.map((m) => m.station))]);
  const sides = gaugeSides(used.map((m) => m.station), { waters: waters.waters, section }, waters.gauges, waters.own), isOwn = (st: string) => onThisWater(sides.get(st));
  const most = (ms: typeof used) => ms.reduce<(typeof used)[number] | null>((a, m) => (!a || shares.get(m.station)! > shares.get(a.station)! ? m : a), null);
  const own = most(used.filter((m) => isOwn(m.station))), m = own ?? most(used);
  const route = m && routes.find((r) => r.station === m.station);
  if (!m || !route?.name) return null;
  return { gauge: { station: m.station, name: route.name, own: own !== null, far: farOf(route, here, m.near !== undefined) }, controlled: own?.regulated === true, months: own ? await months(own.station) : [] };
}

export function useLastingConditions(source: Reads & Pick<WaterSource, "handles">, section: SectionId | null, here: { lat: number; lon: number } | null): Async<LastingConditions | null> {
  const key = `lasting:${source.handles ?? ""}:${section ?? ""}:${here ? `${here.lat},${here.lon}` : ""}`;
  return useAsync(() => readLasting(source, section!, here), key, section !== null);
}
