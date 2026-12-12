/**
 * (T1500, owner 2026-12-09: "The items for downloading satellite are hard to drag here Hot box small") WHERE A FINGER TAKES
 * EACH CORRIDOR RING: a square of `RING_HOLD` px centred on the ring (larger than the ring drawn, `RING_RADIUS`, and than
 * Android's 48 dp and iOS's 44 pt), so a big finger finds it. Two rings close together keep two grab areas: where their
 * squares would overlap, the overlap is cut at the middle between the rings (along the axis they are furthest apart on), so
 * a touch goes to the NEARER ring, never to whichever square happens to be drawn on top.
 */
export const RING_HOLD = 56;

type Pt = readonly [number, number];
export type Hold = { left: number; top: number; width: number; height: number };

const square = (p: Pt, s: number): Hold => ({ left: p[0] - s / 2, top: p[1] - s / 2, width: s, height: s });

/** The two rings' grab squares (screen px), the overlap split between them; a ring not placed yet has none. */
export function ringHolds(at: readonly (Pt | null)[], size: number = RING_HOLD): (Hold | null)[] {
  const [a, b] = at;
  const out = at.map((p) => (p ? square(p, size) : null));
  if (!a || !b) return out;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (Math.abs(dx) >= size || Math.abs(dy) >= size) return out;  // the squares do not overlap
  const [ha, hb] = out as [Hold, Hold];
  if (Math.abs(dx) >= Math.abs(dy)) {
    // side by side: the ring on the left keeps the left of the middle (a tie gives ring 0 the left)
    const mid = (a[0] + b[0]) / 2;
    const [l, r] = dx >= 0 ? [ha, hb] : [hb, ha];
    l.width = mid - l.left;
    r.width = r.left + r.width - mid;
    r.left = mid;
  } else {
    const mid = (a[1] + b[1]) / 2;
    const [t, u] = dy > 0 ? [ha, hb] : [hb, ha];
    t.height = mid - t.top;
    u.height = u.top + u.height - mid;
    u.top = mid;
  }
  return out;
}
