/**
 * (T1742) THE OPEN WATER'S COPY, READ FROM THE ARCHIVE. A map told where its water is (`MapProps.waterLine.box`) reads the
 * water's sections out of the atlas file by their ids (`readWater`), so the copy (`water-copy.ts`) is there whatever the
 * map has loaded: opened by a link, a search, a saved spot or an alert, off the screen, or framed further out than the water's
 * first zoom. Owner 2026-12-23: "the focused stream or lake must be copied when open to avoid this".
 *
 * No tile it may read holds any of the water (`none`): the map steps in, as with no box. A read that lost a tile gives what it has and asks again after a wait that grows (`AGAIN_MS`), or when `retry` is called
 * (the web: the connection is back). The failure itself is reported where the tile was read.
 */
import { atlasTrace, readWater, type ArchiveOpener, type WaterPiece } from "./trace-geometry";

/** The waits between tries, in ms. */
export const AGAIN_MS = [1000, 3000, 8000, 20000, 60000] as const;

export function followWater(o: { atlas: string; ids: readonly number[]; box: readonly [number, number, number, number]; open?: ArchiveOpener;
                                 /** `whole` false: a tile did not come, a piece may be cut */
                                 got: (pieces: readonly WaterPiece[], whole: boolean) => void; none: () => void; report: (e: unknown) => void }):
    { retry: () => void; stop: () => void } {
  let alive = true, done = false, busy = false, tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const read = async () => {
    if (!alive || done || busy) return;
    if (timer !== null) { clearTimeout(timer); timer = null; }
    busy = true;
    try {
      const a = atlasTrace(o.atlas, o.open);
      const r = await readWater(o.ids, [...o.box], a.src, a.cache);
      if (!alive) return;
      done = r.whole;
      if (r.pieces.length) o.got(r.pieces, r.whole);
      else if (r.whole) o.none();
    } catch (e) {
      if (alive) o.report(e);
    } finally { busy = false; }
    const wait = AGAIN_MS[tries];
    if (alive && !done && wait !== undefined) { tries += 1; timer = setTimeout(() => void read(), wait); }
  };
  void read();
  return {
    retry: () => { tries = 0; void read(); },
    stop: () => { alive = false; if (timer !== null) clearTimeout(timer); },
  };
}
