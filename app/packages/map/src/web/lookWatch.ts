/** (T566) THE WEB MAP SAYS WHEN ITS LOOK IS DRAWN: `../look-drawn.ts` says why and how; this is the web's half. */
import { LOOK_WAIT_MAX_MS } from "../look-drawn";

/** The slice of a GL JS map the web watch reads. */
export interface LookWatchMap {
  on(type: "render" | "sourcedata", fn: () => void): unknown;
  off(type: "render" | "sourcedata", fn: () => void): unknown;
  getSource(id: string): unknown;
  isSourceLoaded(id: string): boolean;
  triggerRepaint(): void;
}

/** The atlas: the source every colouring paints. */
const ATLAS = "atlas";

/**
 * Call `done` once every atlas tile is laid out for the paint just set; returns the cancel. Asked after each frame AND as
 * each tile lands (`sourcedata`), so the caller's key can change in the same frame the last tile is drawn new, not one
 * after — but never before the first frame since the paint was set: the reload for it starts in that frame, and until
 * then the tiles on screen still count as loaded.
 */
export function webLookWatch(m: LookWatchMap, done: () => void, maxMs = LOOK_WAIT_MAX_MS): () => void {
  let live = true, framed = false;
  const stop = () => { live = false; clearTimeout(cap); m.off("render", onRender); m.off("sourcedata", onTile); };
  // (T1404) tiles that never all land (a tile failing, offline) must not hold the key for ever
  const cap = setTimeout(() => { if (live) { stop(); done(); } }, maxMs);
  const check = () => {
    if (!live || !framed) return;
    if (m.getSource(ATLAS) !== undefined && !m.isSourceLoaded(ATLAS)) return;
    stop();
    done();
  };
  const onRender = () => { framed = true; check(); };
  const onTile = () => check();
  m.on("render", onRender);
  m.on("sourcedata", onTile);
  m.triggerRepaint();
  return () => { if (live) stop(); };
}
