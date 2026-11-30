/**
 * (T1332 stage C, R3 + M2) A STREAM'S REACH AND ITS NUMBERED MARKS, ON ITS OWN LINE — from the tiles only (no second
 * geometry store: the route overlay's rule, `trace-geometry.ts`).
 *
 * The reach (@app/core `reachDraw`) lights whole sections by id and cuts at most two: a PIECE is a fraction [from, to) of a
 * section's measured span from its DOWNSTREAM end; a mark (`alongTheRiver`'s `at`) is a fraction too. So a section's line
 * is needed whole and pointing upstream:
 *
 *   1. REASSEMBLED. A section reaches the map as tile pieces (`readSections`: each tile's part, clipped at the tile's edge),
 *      in tile order, not along the river. Each piece keeps the line's own direction, so the pieces are chained end to
 *      start (`joinPieces`); a gap (a tile that did not come) leaves the parts apart, measured across the gap.
 *   2. MOUTH → SOURCE. The Freshwater Atlas digitises a blue line from its mouth up (the route arrows lean on it,
 *      `runtime-style.ts`), and the tiles keep it: checked 2026-11-30 on the 0.10.0 atlas — Englishman River's six main-stem
 *      sections and Cowichan River's nine each run from their downstream end, every section's last vertex its upstream
 *      neighbour's first. A section with a neighbour on the stem is still held to it (`orientStem`): reversed only when the
 *      neighbour says its line runs the other way. A stream's only section has no neighbour and keeps the tile's order.
 *   3. CUT BY LENGTH. A fraction of the measured span is that fraction of the line's length (the measure IS length along the
 *      line), so a piece is the line between two lengths (`sliceParts`), and a mark the point at one (`pointAlong`).
 *
 * Pure: `info-geometry.test.ts` drives every rule as plain code.
 */
type Pt = [number, number];

/** Two points this close (degrees, ~1 m) are one: a tile edge's crossing, computed in each tile's own grid. */
export const JOIN_EPS = 1e-5;

const near = (a: Pt, b: Pt, eps = JOIN_EPS) => Math.abs(a[0] - b[0]) <= eps && Math.abs(a[1] - b[1]) <= eps;

/** A segment's length in metres, flat-earth at its latitude (a tile piece is short; only the ratios matter). */
function segM(a: Pt, b: Pt): number {
  const k = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
  return Math.hypot((b[0] - a[0]) * k, b[1] - a[1]) * 111_320;
}

/**
 * ONE SECTION'S LINE from its tile pieces, in their own direction: chained end to start, a vertex shared at a tile edge
 * kept once. Parts that do not touch (a gap) stay apart, ordered from the one no other part flows into, each next the
 * nearest start to the last end. Empty pieces are dropped.
 */
export function joinPieces(pieces: readonly (readonly Pt[])[]): Pt[][] {
  const left = pieces.filter((p) => p.length >= 2).map((p) => [...p] as Pt[]);
  // chain every piece whose start meets another's end
  const chains: Pt[][] = [];
  while (left.length) {
    // a head: a piece no other piece flows into (in a cycle-free set one exists; else the first)
    let hi = left.findIndex((p) => !left.some((q) => q !== p && near(q[q.length - 1]!, p[0]!)));
    if (hi < 0) hi = 0;
    const chain = left.splice(hi, 1)[0]!;
    for (;;) {
      const end = chain[chain.length - 1]!;
      const ni = left.findIndex((q) => near(q[0]!, end));
      if (ni < 0) break;
      chain.push(...left.splice(ni, 1)[0]!.slice(1));
    }
    chains.push(chain);
  }
  if (chains.length <= 1) return chains;
  // a gap: the chains in line, from the one whose start no other chain's end is near, then by the nearest start
  const d = (a: Pt, b: Pt) => segM(a, b);
  const firstIx = chains.reduce((best, c, i) => {
    const gap = Math.min(...chains.filter((o) => o !== c).map((o) => d(o[o.length - 1]!, c[0]!)));
    return gap > best.gap ? { i, gap } : best;
  }, { i: 0, gap: -1 }).i;
  const out = chains.splice(firstIx, 1);
  while (chains.length) {
    const last = out[out.length - 1]!, end = last[last.length - 1]!;
    let bi = 0;
    chains.forEach((c, i) => { if (d(end, c[0]!) < d(end, chains[bi]![0]!)) bi = i; });
    out.push(chains.splice(bi, 1)[0]!);
  }
  return out;
}

/** A line's first and last vertex (null: no vertex). */
const ends = (parts: readonly Pt[][]): [Pt, Pt] | null => {
  const flat = parts.filter((p) => p.length);
  const tail = flat[flat.length - 1];
  return tail ? [flat[0]![0]!, tail[tail.length - 1]!] : null;
};

/** The line the other way round. */
export const reversed = (parts: readonly Pt[][]): Pt[][] => [...parts].reverse().map((p) => [...p].reverse());

/**
 * THE STEM'S SECTIONS POINTING UPSTREAM: each section's joined line (`joinPieces`), in stem order, mouth first, adjacent
 * where `adjacent[i]` says section i meets section i + 1 (no lake between them). A line is reversed only when a neighbour
 * it meets says so: its downstream end is the end nearer the section below's line, its upstream end the one nearer the
 * section above's. A section without a neighbour, or without a line, is left as the tiles have it.
 */
export function orientStem(lines: readonly (Pt[][] | null)[], adjacent: readonly boolean[]): (Pt[][] | null)[] {
  const out = lines.map((l) => (l && l.length ? l : null));
  const dist = (p: Pt, parts: readonly Pt[][]) => Math.min(...parts.flat().map((q) => segM(p, q)));
  for (let i = 0; i < out.length; i++) {
    const l = out[i];
    const e = l ? ends(l) : null;
    if (!l || !e) continue;
    const below = i > 0 && adjacent[i - 1] ? out[i - 1] : null;
    const above = i + 1 < out.length && adjacent[i] ? out[i + 1] : null;
    let flip = false;
    if (below) flip = dist(e[1], below) < dist(e[0], below);
    else if (above) flip = dist(e[0], above) < dist(e[1], above);
    if (flip) out[i] = reversed(l);
  }
  return out;
}

/** The line's total length in metres, the gaps between parts counted (the measure runs across them). */
function lengths(parts: readonly Pt[][]): { total: number; seg: { a: Pt; b: Pt; at: number; m: number; gap: boolean }[] } {
  const seg: { a: Pt; b: Pt; at: number; m: number; gap: boolean }[] = [];
  let at = 0;
  let last: Pt | null = null;
  for (const p of parts) {
    for (let i = 0; i < p.length; i++) {
      const v = p[i]!;
      if (last) {
        const m = segM(last, v);
        seg.push({ a: last, b: v, at, m, gap: i === 0 });
        at += m;
      }
      last = v;
    }
  }
  return { total: at, seg };
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * THE LINE BETWEEN TWO FRACTIONS of its length, [from, to) from its first vertex: the parts of a line in the order it
 * runs; a gap between parts is never drawn. Empty: nothing between them (from >= to, or no line).
 */
export function sliceParts(parts: readonly Pt[][], from: number, to: number): Pt[][] {
  const { total, seg } = lengths(parts);
  if (!(total > 0) || !(to > from)) return [];
  const lo = Math.max(0, from) * total, hi = Math.min(1, to) * total;
  const out: Pt[][] = [];
  let cur: Pt[] | null = null;
  for (const s of seg) {
    const s0 = s.at, s1 = s.at + s.m;
    if (s0 >= hi) break;
    if (s.gap) { cur = null; continue; }
    if (s1 <= lo) continue;
    const a = s.m > 0 && lo > s0 ? lerp(s.a, s.b, (lo - s0) / s.m) : s.a;
    const b = s.m > 0 && hi < s1 ? lerp(s.a, s.b, (hi - s0) / s.m) : s.b;
    if (!cur) { cur = [a]; out.push(cur); }
    cur.push(b);
  }
  return out.filter((l) => l.length >= 2 && !l.every((p) => near(p, l[0]!, 0)));
}

/** The point at fraction `f` of the line's length from its first vertex (a gap's point: the gap's far end). Null: no line. */
export function pointAlong(parts: readonly Pt[][], f: number): Pt | null {
  const { total, seg } = lengths(parts);
  const e = ends(parts);
  if (!e) return null;
  if (!(total > 0)) return e[0];
  const m = Math.min(1, Math.max(0, f)) * total;
  for (const s of seg) {
    if (m > s.at + s.m) continue;
    if (s.gap) return s.b;
    return s.m > 0 ? lerp(s.a, s.b, (m - s.at) / s.m) : s.a;
  }
  return e[1];
}
