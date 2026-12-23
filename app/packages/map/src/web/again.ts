/**
 * (T1680) A MAP THAT LOST A REQUEST ASKS AGAIN. MapLibre asks once: a source whose description did not come draws nothing
 * for the life of the map, and a tile that failed stays a hole until it leaves the view. Both are asked for again here,
 * after a wait that grows, and at once when the browser says the connection is back. The failure itself is still said and
 * reported by the map's `error` handler (W46): this only repairs it.
 */
import type * as maplibregl from "maplibre-gl";

/** The waits between tries, in ms. After the last one only the connection coming back asks again: the fault is not the line's. */
export const AGAIN_MS = [1000, 3000, 8000, 20000, 60000] as const;
/** A source quiet for this long has recovered: its next failure starts the waits over. */
export const QUIET_MS = 120_000;

type TileId = { z: number; x: number; y: number };
interface Failing { tiles: Map<string, TileId>; tries: number; last: number; timer: ReturnType<typeof setTimeout> | null }
/** What a source of ours answers: `tiles` is there once its description came (vector_tile_source.ts `load`). */
interface VectorSource { url?: string; tiles?: string[]; setUrl?(url: string): unknown }

/**
 * One map's repairs: `failed` is told of each error that names a source; `whole` says whether everything that failed has come since
 * (asked when the map is idle: a source or a tile asked for again is then in, or has failed again); `stop` ends them with the map.
 */
export function followFailures(m: Pick<maplibregl.Map, "getSource" | "refreshTiles">, clock: () => number = () => performance.now()) {
  const failing = new Map<string, Failing>();
  const run = (id: string, f: Failing) => {
    if (f.timer !== null) { clearTimeout(f.timer); f.timer = null; }
    const s = m.getSource(id) as unknown as VectorSource | undefined;
    if (!s) { failing.delete(id); return; }
    const tiles = [...f.tiles.values()];
    f.tiles.clear();
    if (!s.tiles) { if (s.url && s.setUrl) s.setUrl(s.url); return; }
    if (tiles.length) m.refreshTiles(id, tiles);
  };
  const online = () => { for (const [id, f] of failing) { f.tries = 0; run(id, f); } };
  window.addEventListener("online", online);
  return {
    failed(id: string, tile?: TileId): void {
      const now = clock();
      let f = failing.get(id);
      if (!f) failing.set(id, f = { tiles: new Map(), tries: 0, last: now, timer: null });
      else if (now - f.last > QUIET_MS) f.tries = 0;
      f.last = now;
      if (tile) f.tiles.set(`${tile.z}/${tile.x}/${tile.y}`, tile);
      const wait = AGAIN_MS[f.tries];
      if (f.timer !== null || wait === undefined) return;
      f.tries++;
      const mine = f;
      f.timer = setTimeout(() => { mine.timer = null; run(id, mine); }, wait);
    },
    whole(): boolean {
      for (const [id, f] of failing) {
        if (f.timer !== null || f.tiles.size > 0) return false;
        const s = m.getSource(id) as unknown as VectorSource | undefined;
        if (s && !s.tiles) return false;
      }
      return true;
    },
    stop(): void {
      window.removeEventListener("online", online);
      for (const f of failing.values()) if (f.timer !== null) clearTimeout(f.timer);
      failing.clear();
    },
  };
}
