import type { LonLat } from "@app/core/corridors";

/** The box that holds these lines (null: none). */
function boxOf(lines: readonly (readonly LonLat[])[]): [number, number, number, number] | null {
  let b: [number, number, number, number] | null = null;
  for (const l of lines) for (const [x, y] of l) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y];
  return b;
}

/**
 * (T1545) A SMALL SECTION IS READ IN A SMALL BOX FIRST: the atlas read picks its zoom from the box (a big box: a low zoom,
 * where a small stream is not in the tiles: the T1531 note). The box given is the most the section can cover; it is read at a
 * tenth of its size, then 0.4, then whole, and the first read that finds the section and does not run to its edge is used.
 */
export const GROW = [0.1, 0.4, 1] as const;
export async function growingRead<A>(at: A, sections: readonly number[], box: readonly [number, number, number, number],
                                     read: (at: A, sections: readonly number[], box: [number, number, number, number]) => Promise<LonLat[][]>,
                                     step: (tag: string) => void = () => {}): Promise<LonLat[][]> {
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, hx = (box[2] - box[0]) / 2, hy = (box[3] - box[1]) / 2;
  let last: unknown = null;
  for (const f of GROW) {
    const b: [number, number, number, number] = [cx - hx * f, cy - hy * f, cx + hx * f, cy + hy * f];
    try {
      step(`grow ${f} start`);
      const lines = await read(at, sections, b);
      step(`grow ${f} done`);
      const e = boxOf(lines);
      const edge = !!e && (e[0] - b[0] < hx * f * 0.05 || b[2] - e[2] < hx * f * 0.05 || e[1] - b[1] < hy * f * 0.05 || b[3] - e[3] < hy * f * 0.05);
      if (!edge || f === 1) return lines;
    } catch (e) { last = e; step(`grow ${f} failed`); if (f === 1) throw e; }
  }
  throw last;
}


/**
 * (T1545) The box to frame so that `box` sits in the part of the map left above a panel that covers `panelPx` of a screen
 * `screenPx` high: the box grows downward, so the section is centred in what stays visible and both its rings show.
 */
export function frameAbove(box: readonly [number, number, number, number], panelPx: number, screenPx: number): [number, number, number, number] {
  if (!(panelPx > 0) || !(screenPx > panelPx)) return [box[0], box[1], box[2], box[3]];
  return [box[0], box[1] - ((box[3] - box[1]) * panelPx) / (screenPx - panelPx), box[2], box[3]];
}
