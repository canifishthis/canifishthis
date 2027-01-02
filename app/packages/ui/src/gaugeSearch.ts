/**
 * (T2196, owner 2027-01-01: "I meant using search bar to find gauges too.") THE GAUGES A SEARCH FINDS: by the words of their name in any order, each
 * from a word's start ("chilliwack vedder"), or by their number ("08MH001"). The name that starts as typed comes first, then the shortest.
 * (T2211) All of them: the list shows `GAUGES_FOUND` and a line for the rest. With none, the `close` ones: a slip forgiven as "Add an alert" does.
 */
import { bandShort, nameKey, standing } from "@app/core";
import type { StationId } from "@app/data";

export interface GaugeHit { readonly station: StationId; readonly name: string; /** "Normal": the flow there now; absent: not known */ readonly now?: string | null }
/** How many gauges are listed before "Show all 17 gauges". */
export const GAUGES_FOUND = 3;
/** Words typed about a gauge that its name may not hold, or holds another of ("thompson at spences": Thompson River near Spences Bridge). */
const ASIDE = new Set(["gauge", "gauges", "at", "near"]);
/** More close spellings than this are guesses. */
const CLOSE_MOST = 40;

export function gaugeHits(query: string, gauges: readonly { readonly station: string; readonly name?: string | null; readonly now?: string | null }[],
                          close: ((q: string, limit: number) => readonly GaugeHit[]) | null = null): GaugeHit[] {
  const q = nameKey(query), words = q.split(" ").filter((w) => w && !ASIDE.has(w));
  if (!words.length) return [];
  const id = query.trim().toUpperCase();
  const hits = gauges.flatMap((g) => {
    if (!g.name) return [];
    const name = nameKey(g.name), parts = name.split(" ");
    if (!(id.length >= 4 && g.station.startsWith(id)) && !words.every((w) => parts.some((p) => p.startsWith(w)))) return [];
    return [{ hit: { station: g.station as StationId, name: g.name, now: g.now ?? null }, first: name.startsWith(words[0]!) ? 0 : name.includes(` at ${q}`) ? 1 : 2 }];
  }).sort((a, b) => a.first - b.first || a.hit.name.length - b.hit.name.length || a.hit.name.localeCompare(b.hit.name)).map((g) => g.hit);
  return hits.length ? hits : [...close?.(words.join(" "), CLOSE_MOST) ?? []];
}

/** A gauge found, as its row says it: how the water stands there now, where the feed can say. */
export function gaugeNow(row: { percentile: number | null } | undefined): string | null {
  return row && row.percentile !== null ? bandShort(standing(row.percentile)) : null;
}
