/**
 * (T1984, owner 2026-12-25 "Yes, after 1.1.0"; look A) THE NEAREST NAMED WATERS to the add page's point, from what its map
 * has drawn (`MapProps.nearest`). An answer adds to the ones before it for the same point: zoomed out, small creeks are not
 * drawn, and a creek already found stays. A water with no name is left out: there is nothing to call it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ADD_SPOT_WORDS as W, distanceText, reportFailure, type LatLon } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";

const SHOWN = 3;

export interface NearWaterRow { section: SectionId; item: ItemId; name: string; km: number; distance: string; label: string }

/** The named waters of these sections (nearest first) and those already found, nearest first, each name once. */
export async function nearWaters(source: Pick<WaterSource, "waterFor">, hits: readonly { section: number; km: number }[],
                                 found: readonly NearWaterRow[] = []): Promise<NearWaterRow[]> {
  const fresh: NearWaterRow[] = [];
  for (const h of hits) {
    if (fresh.length === SHOWN) break;
    const section = h.section as SectionId, w = await source.waterFor(section);
    if (!w?.name || fresh.some((r) => r.item === w.item || r.name === w.name)) continue;
    const distance = distanceText(h.km);
    fresh.push({ section, item: w.item, name: w.name, km: h.km, distance, label: W.spotLine(w.name, W.away(distance)) });
  }
  const out: NearWaterRow[] = [];
  for (const r of [...fresh, ...found].sort((a, b) => a.km - b.km))
    if (!out.some((o) => o.item === r.item || o.name === r.name)) out.push(r);
  return out.slice(0, SHOWN);
}

export function useNearWaters(source: Pick<WaterSource, "waterFor">, point: LatLon | null):
    { rows: readonly NearWaterRow[]; seen: (at: LatLon, hits: readonly { section: number; km: number }[]) => void } {
  const [rows, setRows] = useState<readonly NearWaterRow[]>([]);
  const held = useRef<{ key: string; rows: readonly NearWaterRow[] }>({ key: "", rows: [] });
  const keyOf = (p: LatLon | null) => (p ? `${p.lat},${p.lon}` : "");
  const now = useRef(""), ask = useRef(0);
  now.current = keyOf(point);
  useEffect(() => () => { ask.current++; }, []);
  const seen = useCallback((at: LatLon, hits: readonly { section: number; km: number }[]) => {
    const key = keyOf(at), mine = ++ask.current;
    nearWaters(source, hits, held.current.key === key ? held.current.rows : []).then((next) => {
      if (ask.current !== mine || now.current !== key) return;      // a later answer, or the point has moved
      held.current = { key, rows: next };
      setRows(next);
    }).catch(reportFailure);
  }, [source]);
  return { rows: point ? rows : [], seen };
}
