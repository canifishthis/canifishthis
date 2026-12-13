/**
 * (T1560, owner 2026-12-13: "you have that overall one and the map showing how the overall one was determined") THE MEMBERS' MAP
 * where the panel could not answer (offline, no catchment): every gauge of the panel with its route to the spot, the spot's
 * pin on top. Pure: the routes are `panelRoutes`, the camera is core's `panelCamera` over every located gauge.
 *
 * Each mark is sized and shaded by the member's USUAL share (`usualShares`, the same weights the headline uses when every core member
 * reports; there is no live answer here), its name shown from `TRACE_NAME_MINZOOM`. Per-member distance and facts come with the
 * post-rc.3 data rebuild (T1560's notes).
 */
import type { PanelRoute } from "@app/data";
import { hereMapLabel, panelCamera, ROUTE_MARK_PX, type SectionKey } from "@app/core";

const shareWord = (x: number) => (x > 0 && x < 0.01 ? "<1%" : `${Math.round(x * 100)}%`);
type LonLat = { lat: number; lon: number };

export interface MemberMapVM {
  camera: { lon: number; lat: number; zoom: number };
  /** changes when the frame does: the map remounts then */
  key: string;
  /** one per member with a drawable chain; `row` is the member's index (its tone) */
  routes: readonly { row: number; role: "up" | "down"; path: readonly SectionKey[]; from: LonLat | null; to: LonLat }[];
  /** every located member (`row`), then the spot (`row` null) */
  pins: readonly { lat: number; lon: number; row: number | null; kind: "gauge" | "here"; label: string; rank: number; share: number | null; name: string | null }[];
}

/** `place`: the water's box (the spot's stand-in when no tap says where the reader is) */
export function memberMap(members: readonly (PanelRoute & { share: number })[] | null, o: { from?: LonLat | null; place?: readonly [number, number, number, number] | null;
                                                                       size: { width: number; height: number } }): MemberMapVM | null {
  const located = (members ?? []).map((m, row) => ({ m, row })).filter(({ m }) => m.lat !== null && m.lon !== null);
  if (!located.length) return null;
  const here = o.from ?? (o.place ? { lat: (o.place[1] + o.place[3]) / 2, lon: (o.place[0] + o.place[2]) / 2 } : null);
  const camera = panelCamera([...located.map(({ m }) => ({ lat: m.lat, lon: m.lon, px: ROUTE_MARK_PX.gauge })),
                              ...(here ? [{ ...here, px: ROUTE_MARK_PX.here }] : [])], null, o.size);
  if (!camera) return null;
  return {
    camera, key: `${camera.lon.toFixed(3)},${camera.lat.toFixed(3)},${camera.zoom.toFixed(1)}`,
    routes: located.filter(({ m }) => m.path.length > 0).map(({ m, row }) => ({
      row, role: m.role, path: m.path as unknown as readonly SectionKey[], from: here, to: { lat: m.lat!, lon: m.lon! } })),
    pins: [...located.map(({ m, row }, i) => ({ lat: m.lat!, lon: m.lon!, row, kind: "gauge" as const, label: shareWord(m.share), rank: i, share: m.share, name: m.name })),
           ...(here ? [{ lat: here.lat, lon: here.lon, row: null, kind: "here" as const, label: hereMapLabel(), rank: -1, share: null, name: null }] : [])],
  };
}
