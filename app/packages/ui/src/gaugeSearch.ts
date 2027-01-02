/**
 * (T2187, owner 2027-01-01: "I meant using search bar to find gauges too.") THE GAUGES A SEARCH FINDS: by the words of their name in any order, each
 * from a word's start ("chilliwack vedder"), or by their number ("08MH001"). The name that starts as typed comes first, then the shortest.
 */
import { bandShort, nameKey, standing } from "@app/core";
import type { StationId } from "@app/data";

export interface GaugeHit { readonly station: StationId; readonly name: string; /** "Normal": the flow there now; absent: not known */ readonly now?: string | null }
export const GAUGES_FOUND = 3;

export function gaugeHits(query: string, gauges: readonly { readonly station: string; readonly name?: string | null; readonly now?: string | null }[]): GaugeHit[] {
  const q = nameKey(query), words = q.split(" ").filter((w) => w && w !== "gauge");
  if (!words.length) return [];
  const id = query.trim().toUpperCase();
  return gauges.flatMap((g) => {
    if (!g.name) return [];
    const name = nameKey(g.name), parts = name.split(" ");
    if (!(id.length >= 4 && g.station.startsWith(id)) && !words.every((w) => parts.some((p) => p.startsWith(w)))) return [];
    return [{ hit: { station: g.station as StationId, name: g.name, now: g.now ?? null }, first: name.startsWith(words[0]!) ? 0 : name.includes(` at ${q}`) ? 1 : 2 }];
  }).sort((a, b) => a.first - b.first || a.hit.name.length - b.hit.name.length || a.hit.name.localeCompare(b.hit.name)).slice(0, GAUGES_FOUND).map((g) => g.hit);
}

/** A gauge found, as its row says it: how the water stands there now, where the feed can say. */
export function gaugeNow(row: { percentile: number | null } | undefined): string | null {
  return row && row.percentile !== null ? bandShort(standing(row.percentile)) : null;
}
