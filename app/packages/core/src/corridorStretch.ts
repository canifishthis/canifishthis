/**
 * (T1411, owner's pick A 2026-12-06: "I like A drag the rings") THE STRETCH OF A RIVER TO SAVE, chosen by two rings dragged
 * along the river on the map. Everything here is the logic; the phone draws it (`@app/map` `native/corridorStretch.ts`,
 * `native/StretchRings.tsx`) and its save window holds the state (`ui-native` `corridors/useCorridorSave.native.tsx`).
 *
 *   THE RIVER AS ONE LINE   the tiles give a river as many pieces (cut at every tile edge, a side channel beside the main
 *                           stem). `riverLine` joins them into the longest run through them, the STEM, mouth first, and
 *                           keeps the rest (side channels) with the km of the stem they sit beside.
 *   KM FROM THE MOUTH       along the stem. A ring snaps to the stem: the point of it nearest the finger (`snapKm`), held to
 *                           a step (1 km, or 0.1 km on a river under 10 km), and the two rings never cross (`moveRing`).
 *   THE CUT                 the corridor saved is the stem CUT at the two km (not whole parts: the owner's mock snapped to
 *                           parts, the build must not) and the side channels beside it (`stretchLines`). The whole river is
 *                           every line, as before.
 *   THE WORDS               "From 8 km to 21 km", "14 km of 39 km" (`stretchWords`): proposals until the owner says yes.
 *
 * A phone's only, as `./corridors.ts` (reached through `@app/core/corridor-save`).
 */
import type { CorridorPart, LonLat } from "./corridors";

/** Metres per degree of latitude, and of longitude at the equator (as `./corridors.ts`). */
const M_LAT = 110_540, M_LON = 111_320;
/** Two pieces' ends nearer than this are one place (a tile edge cuts a line into two pieces that meet there). */
const JOIN_M = 30;
/** (T2158) A straight step over a hole in the river longer than this is no river: a lake the river runs through (the Arrow Lakes on the Columbia, 200 km).
 *  It adds no km, and no satellite is saved along it. A shorter one is a gap in the map's tiles, and counts. */
const GAP_M = 2_000;

/** The river as one line, mouth first, with the km along it at each point. */
export interface RiverLine {
  /** the stem's points, mouth first */
  readonly pts: readonly LonLat[];
  /** km from the mouth at each point (`pts`' length; the last is `km`) */
  readonly cum: readonly number[];
  /** the stem's length, km */
  readonly km: number;
  /** (T2158) where the stem steps over a lake: the points (`pts`' index) that no line joins to the one before (`GAP_M`) */
  readonly gaps: readonly number[];
  /** the pieces not on the stem (side channels), each with the km of the stem it sits beside */
  readonly rest: readonly { readonly line: readonly LonLat[]; readonly at: number; readonly part: number }[];
  /** (T2158) the water's part each point of the stem was read with (`partOf`; 0 where none was handed in) */
  readonly owner: readonly number[];
  /** every line handed in: the whole river's corridor is made of these, exactly as before the rings */
  readonly all: readonly (readonly LonLat[])[];
  /** km 0 is the mouth (a mouth was handed in); false: km 0 is one end, which may be the top (the words then never say
   *  "from the mouth"; the release has no height along a line to tell the ends apart) */
  readonly fromMouth: boolean;
}

type XY = readonly [number, number];

/** A flat frame about `lat0` (metres): exact to well under 1% at a river's scale. */
function frame(lat0: number) {
  const kx = M_LON * Math.cos((lat0 * Math.PI) / 180);
  return { xy: ([lon, lat]: LonLat): XY => [lon * kx, lat * M_LAT], kx };
}

/** Metres between two places, flat at their own latitude (a long river's north and south ends are not one frame's: 5% on the Fraser). */
const metres = (a: LonLat, b: LonLat) => Math.hypot((b[0] - a[0]) * M_LON * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), (b[1] - a[1]) * M_LAT);

const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The smallest heap the stem's search needs: [distance, node]. */
class Heap {
  private a: [number, number][] = [];
  get size() { return this.a.length; }
  push(v: [number, number]) {
    const a = this.a;
    a.push(v);
    for (let i = a.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (a[p]![0] <= a[i]![0]) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a, top = a[0]!, last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l]![0] < a[m]![0]) m = l;
        if (r < a.length && a[r]![0] < a[m]![0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/**
 * The river's pieces joined into its stem, mouth first. `mouth`: a point at or near the mouth (the release's mouth, or a
 * point of the lowest part); the stem's end nearer it is km 0. Null: the river's own order is not known, and the stem runs
 * the way its pieces were found (said in the caller's report, never guessed at here). Null back: no line.
 *
 * (T2158) `partOf`: the part each line was read with, on a water of several parts, which the release lists mouth first. It says which end is the lower one
 * where no mouth is placed, and which pieces follow each other across a lake: from Castlegar the Columbia's own headwaters are nearer than Revelstoke.
 * `sides`: the parts that are side channels only; they have no place in that order.
 */
export function riverLine(lines: readonly (readonly LonLat[])[], mouth: LonLat | null, partOf?: readonly number[], sides?: ReadonlySet<number>): RiverLine | null {
  const pieces = lines.filter((l) => l.length > 1), part = lines.flatMap((l, i) => (l.length > 1 ? [partOf?.[i] ?? 0] : []));
  if (!pieces.length) return null;
  const lat0 = pieces.reduce((n, l) => n + l[0]![1], 0) / pieces.length;
  const { xy } = frame(lat0);
  const P = pieces.map((l) => l.map(xy));
  const cell = (p: XY) => [Math.floor(p[0] / JOIN_M), Math.floor(p[1] / JOIN_M)] as const;
  const near = <T>(grid: Map<string, T[]>, p: XY) => {
    const [cx, cy] = cell(p), out: T[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(...(grid.get(`${cx + dx}/${cy + dy}`) ?? []));
    return out;
  };
  const put = <T>(grid: Map<string, T[]>, p: XY, v: T) => {
    const k = cell(p).join("/");
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(v);
  };

  // WHERE A PIECE IS CUT: at an inside point another piece ends on (a side channel leaving the stem), and where a gap is
  // bridged (below). Each piece runs between its cuts.
  const cuts = P.map(() => new Set<number>());
  const inside = new Map<string, [number, number][]>();
  P.forEach((l, k) => l.forEach((p, i) => { if (i > 0 && i < l.length - 1) put(inside, p, [k, i]); }));
  P.forEach((l) => { for (const e of [l[0]!, l[l.length - 1]!]) for (const [k, i] of near(inside, e)) if (dist(e, P[k]![i]!) <= JOIN_M) cuts[k]!.add(i); });
  const bridges: [XY, XY][] = [];

  for (;;) {
    // THE RUNS between cuts, their ends joined where they are within JOIN_M (one place), the bridges as straight runs
    const runs: { k: number; i: number; j: number }[] = [];
    P.forEach((l, k) => {
      const at = [0, ...[...cuts[k]!].sort((x, y) => x - y), l.length - 1];
      for (let n = 1; n < at.length; n++) runs.push({ k, i: at[n - 1]!, j: at[n]! });
    });
    const ends: XY[] = [...runs.flatMap((r) => [P[r.k]![r.i]!, P[r.k]![r.j]!]), ...bridges.flat()];
    const parent = ends.map((_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!; return i; };
    const grid = new Map<string, number[]>();
    ends.forEach((p, i) => { for (const j of near(grid, p)) if (dist(p, ends[j]!) <= JOIN_M) parent[find(i)] = find(j); put(grid, p, i); });
    const ids = new Map<number, number>();
    const node = (e: number) => { const r = find(e); return ids.get(r) ?? ids.set(r, ids.size).get(r)!; };
    ends.forEach((_, e) => node(e));
    const n = ids.size;
    /** each way out of a place: [to, metres, run (-1: a bridge), reversed] */
    const adj: [number, number, number, boolean][][] = Array.from({ length: n }, () => []);
    const runLen = (r: (typeof runs)[number]) => { let m = 0; for (let x = r.i + 1; x <= r.j; x++) m += dist(P[r.k]![x - 1]!, P[r.k]![x]!); return m; };
    runs.forEach((r, q) => {
      const u = node(2 * q), v = node(2 * q + 1), m = runLen(r);
      if (u !== v) { adj[u]!.push([v, m, q, false]); adj[v]!.push([u, m, q, true]); }   // a closed ring has no way along it
    });
    bridges.forEach(([a, b], q) => {
      const u = node(2 * runs.length + 2 * q), v = node(2 * runs.length + 2 * q + 1), d = dist(a, b), m = d > GAP_M ? 0 : d;   // a lake is no length of the river's
      adj[u]!.push([v, m, -1, false]); adj[v]!.push([u, m, -1, false]);
    });
    const comp = new Array<number>(n).fill(-1);
    for (let s = 0, c = 0; s < n; s++) {
      if (comp[s] !== -1) continue;
      const todo = [s];
      comp[s] = c;
      while (todo.length) for (const [v] of adj[todo.pop()!]!) if (comp[v] === -1) { comp[v] = c; todo.push(v); }
      c++;
    }
    const placeOf = (e: number) => node(e);
    if (comp.some((c) => c !== 0)) {
      // A GAP IN THE TILES: the nearest end of a piece apart to any point of the river so far, bridged straight there (and
      // that point cut), until the river is one; never a river cut in two
      // (T2158) a run whose box is farther off than the nearest yet is not looked at (the Stikine: 12 s of a slow machine's time, now 1)
      const main: { k: number; i: number; j: number; w: number; s: number; e: number; n: number }[] = [];
      runs.forEach((r, q) => {
        if (comp[placeOf(2 * q)] !== 0) return;
        const l = P[r.k]!, b = { ...r, w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
        for (let x = r.i; x <= r.j; x++) { const [a, c] = l[x]!; b.w = Math.min(b.w, a); b.e = Math.max(b.e, a); b.s = Math.min(b.s, c); b.n = Math.max(b.n, c); }
        main.push(b);
      });
      let best = Infinity, step = Infinity, from: XY | null = null, to: [number, number] = [0, 0];
      const look = (inOrder: boolean) => ends.forEach((e, i) => {
        if (comp[placeOf(i)] === 0) return;
        const own = i < 2 * runs.length ? part[runs[i >> 1]!.k]! : null;
        if (inOrder && own === null) return;                 // a bridge's end is a piece's own place, looked at with the piece
        for (const b of main) {
          const apart = inOrder ? Math.abs(own! - part[b.k]!) : 0;
          if (apart > step) continue;
          if (apart < step) { step = apart; best = Infinity; }
          if (Math.hypot(Math.max(b.w - e[0], 0, e[0] - b.e), Math.max(b.s - e[1], 0, e[1] - b.n)) >= best) continue;
          for (let x = b.i; x <= b.j; x++) { const d = dist(e, P[b.k]![x]!); if (d < best) { best = d; from = e; to = [b.k, x]; } }
        }
      });
      look(false);
      // (T2158) over a lake the nearest piece can be the wrong one: there the next part in order is joined, at its nearest place
      if (best > GAP_M && partOf) { best = step = Infinity; look(true); }
      const [k, x] = to;
      if (x > 0 && x < P[k]!.length - 1) cuts[k]!.add(x);
      bridges.push([from!, P[k]![x]!]);
      continue;
    }

    // THE STEM: the longest of the shortest ways between two places (the farthest place from any, then the farthest from it)
    const far = (s: number) => {
      const d = new Array<number>(n).fill(Infinity), via = new Array<[number, number, boolean] | null>(n).fill(null);
      d[s] = 0;
      const h = new Heap();
      h.push([0, s]);
      while (h.size) {
        const [du, u] = h.pop();
        if (du > d[u]!) continue;
        for (const [v, m, q, rev] of adj[u]!) if (du + m < d[v]!) { d[v] = du + m; via[v] = [u, q, rev]; h.push([d[v]!, v]); }
      }
      let t = s;
      for (let v = 0; v < n; v++) if (d[v]! > d[t]!) t = v;
      return { t, via };
    };
    const a = far(0).t;
    const { t: b, via } = far(a);
    const steps: [number, boolean][] = [];
    for (let v = b; v !== a;) { const [u, q, rev] = via[v]!; steps.push([q, rev]); v = u; }
    steps.reverse();
    const runPts = (r: (typeof runs)[number]) => pieces[r.k]!.slice(r.i, r.j + 1);
    let pts: LonLat[] = [], owner: number[] = [], gaps: number[] = [], bridged = false;
    const used = new Set<number>();
    for (const [q, rev] of steps) {
      if (q < 0) { bridged = true; continue; }
      used.add(q);
      const l = rev ? runPts(runs[q]!).reverse() : runPts(runs[q]!);
      const over = bridged && pts.length > 0 && metres(pts[pts.length - 1]!, l[0]!) > GAP_M;
      if (over) gaps.push(pts.length);
      // the next run's first point is the last one's end, or (a short bridge) follows straight on
      pts.push(...(pts.length && !over ? l.slice(1) : l));
      while (owner.length < pts.length) owner.push(part[runs[q]!.k]!);
      bridged = false;
    }
    if (pts.length < 2) {                                  // closed rings alone: no way along any (a shore, not a river)
      const longest = runs.reduce((x, y) => (runLen(y) > runLen(x) ? y : x));
      pts = runPts(longest);
      gaps = [];
      owner = pts.map(() => part[longest.k]!);
      used.add(runs.indexOf(longest));
    }
    const measure = () => {
      const cum = [0], cut = new Set(gaps);
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + (cut.has(i) ? 0 : metres(pts[i - 1]!, pts[i]!) / 1000));
      const stem = { pts, cum, km: cum[cum.length - 1]!, gaps, owner }, beside = kmBeside(stem);
      const rest = runs.filter((_, q) => !used.has(q)).map((r) => ({ line: runPts(r), part: part[r.k]! })).map((p) => ({ ...p, at: beside(p.line[Math.floor(p.line.length / 2)]!) }));
      return { stem, rest };
    };
    let got = measure();
    // no mouth placed: the order of the parts says which end is the lower one; one main part alone has none, and its longest piece is the only hint there is
    const ordered = partOf !== undefined && new Set(part.filter((p) => !sides?.has(p))).size > 1;
    const hint = mouth ?? (partOf && !ordered ? longestMiddle(pieces.filter((_, i) => !sides?.has(part[i]!))) : null), m = hint && xy(hint);
    if (m ? dist(xy(pts[pts.length - 1]!), m) < dist(xy(pts[0]!), m) : ordered && runsDown(got.stem, got.rest, sides)) {
      gaps = gaps.map((i) => pts.length - i).reverse();
      pts.reverse();
      // a point's part is that of the piece that ends in it: turned round, the piece on its other side
      owner = pts.map((_, i) => owner[Math.min(pts.length - i, pts.length - 1)]!);
      got = measure();
    }
    const { stem, rest } = got;
    return { ...stem, rest, all: lines, fromMouth: mouth !== null };
  }
}

const lineKm = (l: readonly LonLat[]) => l.slice(1).reduce((n, q, i) => n + metres(l[i]!, q), 0) / 1000;

/** The middle point of the longest piece; null: no piece. */
function longestMiddle(pieces: readonly (readonly LonLat[])[]): LonLat | null {
  let best: readonly LonLat[] | null = null, most = -1;
  for (const l of pieces) { const km = lineKm(l); if (km > most) { best = l; most = km; } }
  return best && best[Math.floor(best.length / 2)]!;
}

/**
 * (T2158) The parts' numbers, lowest part first, fall along the line: it runs from the river's top down. Each km counts, a side channel's beside the stem too,
 * but not a part of side channels only (`sides`): Burman and Bedwell River have theirs at the sea, listed after the whole river.
 */
function runsDown(r: Pick<RiverLine, "cum" | "km" | "owner">, rest: RiverLine["rest"], sides?: ReadonlySet<number>): boolean {
  const all: [km: number, part: number, weight: number][] = r.cum.slice(1).map((c, i) => [(c + r.cum[i]!) / 2, r.owner[i + 1]!, c - r.cum[i]!]);
  for (const p of rest) all.push([p.at, p.part, lineKm(p.line)]);
  const seen = all.filter((x) => !sides?.has(x[1]));
  const w = seen.reduce((n, x) => n + x[2], 0), mid = seen.reduce((n, x) => n + x[1] * x[2], 0) / w;
  return seen.reduce((n, x) => n + (x[0] - r.km / 2) * (x[1] - mid) * x[2], 0) < 0;
}

/**
 * (T2158) The parts of the water a stretch is of (`partOf`'s numbers): 1 km of the part's own stem in it, or half of a shorter one; a part with only side
 * channels, half of them. What only ends at a part's edge is not of that part.
 */
export function stretchParts(r: RiverLine, s: Stretch): number[] {
  const stem = new Map<number, [all: number, mine: number]>(), side = new Map<number, [all: number, mine: number]>();
  const add = (m: typeof stem, part: number, all: number, mine: number) => { const had = m.get(part) ?? [0, 0]; m.set(part, [had[0] + all, had[1] + mine]); };
  for (let i = 1; i < r.cum.length; i++) {
    const a = r.cum[i - 1]!, b = r.cum[i]!;
    add(stem, r.owner[i]!, b - a, Math.max(0, Math.min(b, s[1]) - Math.max(a, s[0])));
  }
  for (const p of r.rest) add(side, p.part, 1, p.at >= s[0] && p.at <= s[1] ? 1 : 0);
  const mine = [...stem].filter(([, [all, got]]) => got > 0 && got >= Math.min(1, all / 2)).map(([k]) => k);
  const only = [...side].filter(([k, [all, got]]) => !(stem.get(k)?.[0]) && got >= all / 2).map(([k]) => k);
  return [...mine, ...only].sort((a, b) => a - b);
}

/** How far a dragged ring may go along the river from where it is, at one move, km: at least three steps. A finger near a
 *  tight bend is nearer the river's other side of it; the ring follows the river round the bend, never jumps across it. */
export const snapWithin = (total: number): number => 3 * stretchStep(total);
/** (T1579, owner 2026-12-14 on a 137 km creek: "not really move that easily") the window also reaches this many times the
 *  finger's straight distance from the ring: a fast finger is followed in one move, on a long river too (three 1 km steps were
 *  a few pixels at the whole river's zoom), and the far side of a tight bend, much further along the river than across, stays out */
export const SNAP_REACH = 2;

/** The km along the stem of the point of it nearest `p`: where a ring dragged to `p` sits. `near`: the ring's km now; only
 *  the stem within `snapWithin` of it is looked at (a fast finger is followed over a few moves). */
export function snapKm(r: Pick<RiverLine, "pts" | "cum">, p: LonLat, near?: number): number {
  const { xy } = frame(p[1]);
  const q = xy(p);
  const w = near === undefined ? Infinity
    : Math.max(snapWithin(r.cum[r.cum.length - 1]!), (SNAP_REACH * dist(xy(pointAtKm(r, near)), q)) / 1000);
  const lo = near === undefined ? -Infinity : near - w, hi = near === undefined ? Infinity : near + w;
  let best = Infinity, km = 0;
  for (let i = 1; i < r.pts.length; i++) {
    const c0 = r.cum[i - 1]!, c1 = r.cum[i]!;
    if (c1 < lo || c0 > hi) continue;
    const a = xy(r.pts[i - 1]!), b = xy(r.pts[i]!);
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    // the part of this piece inside the window
    const t0 = c1 > c0 ? Math.max(0, (lo - c0) / (c1 - c0)) : 0, t1 = c1 > c0 ? Math.min(1, (hi - c0) / (c1 - c0)) : 1;
    const t = l2 === 0 ? t0 : Math.max(t0, Math.min(t1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2));
    const d = Math.hypot(a[0] + t * dx - q[0], a[1] + t * dy - q[1]);
    if (d < best) { best = d; km = r.cum[i - 1]! + t * (r.cum[i]! - r.cum[i - 1]!); }
  }
  return km;
}

/** (T2158) `snapKm` over the whole stem, for many places: the stem in runs of `BESIDE` points with their boxes, so a place is measured against the runs
 *  that can be nearest alone (the Fraser has 978 side pieces and 11,000 points: 5 s of a phone's time when each met all). */
function kmBeside(r: Pick<RiverLine, "pts" | "cum">): (p: LonLat) => number {
  const boxes: { from: number; to: number; w: number; s: number; e: number; n: number }[] = [];
  for (let from = 0; from < r.pts.length - 1; from += BESIDE) {
    const to = Math.min(r.pts.length - 1, from + BESIDE), b = { from, to, w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
    for (let i = from; i <= to; i++) {
      const [x, y] = r.pts[i]!;
      if (x < b.w) b.w = x;
      if (x > b.e) b.e = x;
      if (y < b.s) b.s = y;
      if (y > b.n) b.n = y;
    }
    boxes.push(b);
  }
  return (p) => {
    const kx = M_LON * Math.cos((p[1] * Math.PI) / 180);
    let best = Infinity, km = 0;
    const away = boxes.map((b) => Math.hypot(Math.max(b.w - p[0], 0, p[0] - b.e) * kx, Math.max(b.s - p[1], 0, p[1] - b.n) * M_LAT));
    for (const k of away.map((_, i) => i).sort((a, b) => away[a]! - away[b]!)) {
      if (away[k]! >= best) break;
      const { from, to } = boxes[k]!;
      const part = { pts: r.pts.slice(from, to + 1), cum: r.cum.slice(from, to + 1) };
      const at = snapKm(part, p), q = pointAtKm(part, at), d = Math.hypot((q[0] - p[0]) * kx, (q[1] - p[1]) * M_LAT);
      if (d < best) { best = d; km = at; }
    }
    return km;
  };
}
const BESIDE = 64;

/** The point `km` along the stem (held to its ends). */
export function pointAtKm(r: Pick<RiverLine, "pts" | "cum">, km: number): LonLat {
  const { pts, cum } = r;
  if (km <= 0) return pts[0]!;
  if (km >= cum[cum.length - 1]!) return pts[pts.length - 1]!;
  let i = 1;
  while (cum[i]! < km) i++;
  const s = cum[i]! - cum[i - 1]!, t = s === 0 ? 0 : (km - cum[i - 1]!) / s;
  const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!;
  return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
}

/** The stem from `from` to `to` km, cut at both, and where it steps over a lake (`RiverLine.gaps`). */
export function cutLines(r: Pick<RiverLine, "pts" | "cum" | "gaps">, from: number, to: number): LonLat[][] {
  const over = new Set(r.gaps), out: LonLat[][] = [[pointAtKm(r, from)]];
  r.pts.forEach((p, i) => {
    const km = r.cum[i]!;
    if (over.has(i) && km >= from && km < to) out.push([p]);
    else if (km > from && km < to) out[out.length - 1]!.push(p);
  });
  out[out.length - 1]!.push(pointAtKm(r, to));
  return out.filter((l) => l.length > 1);
}

/** A ring's step, km: 1, or 0.1 on a river under 10 km. */
export const stretchStep = (total: number): number => (total >= 10 ? 1 : 0.1);

const tenth = (v: number) => Math.round(v * 10) / 10;

/** A km held to the river's step; within half a step of the top it is the top itself. */
export function stretchKm(km: number, total: number): number {
  const step = stretchStep(total);
  if (km >= total - step / 2) return total;
  return Math.max(0, tenth(Math.round(km / step) * step));
}

/** The stretch chosen: km from the mouth, `from` < `to`. */
export type Stretch = readonly [from: number, to: number];

/** Ring `i` (0: the lower, 1: the upper) moved to `km`: held to the step and never past the other ring (a step apart). The
 *  lower ring stops on a whole step below the upper (the top itself is no whole step: 39.37 km), so the km it shows and
 *  the km it cuts at are one. */
export function moveRing(s: Stretch, i: 0 | 1, km: number, total: number): Stretch {
  const step = stretchStep(total), k = stretchKm(km, total);
  const lowMax = tenth(Math.floor(tenth((s[1] - step) / step)) * step);
  return i === 0 ? [Math.max(0, Math.min(k, lowMax)), s[1]] : [s[0], Math.min(total, Math.max(k, tenth(s[0] + step)))];
}

/** (T1449) Ring `i` dragged to the finger's place `p`: the river's point nearest it within `snapWithin` of the ring's km,
 *  held by `moveRing`; the same stretch object when nothing moved (the caller's state then does not change). */
export function dragRing(river: Pick<RiverLine, "pts" | "cum" | "km">, s: Stretch, i: 0 | 1, p: LonLat): Stretch {
  const next = moveRing(s, i, snapKm(river, p, s[i]), river.km);
  return next[0] === s[0] && next[1] === s[1] ? s : next;
}

/** Ring `i` moved one step down (-1) or up (1) the river: a screen reader's way to move it (the ring's adjust actions). */
export function stepRing(s: Stretch, i: 0 | 1, dir: 1 | -1, total: number): Stretch {
  const step = stretchStep(total);
  // the top is not a step multiple, and a km within half a step of it is the top: a step that lands back where the ring
  // was takes one more
  for (let k = s[i], n = 0; n < 2; n++) {
    k = dir > 0 ? Math.floor(tenth(k / step)) * step + step : Math.ceil(tenth(k / step)) * step - step;
    const next = moveRing(s, i, k, total);
    if (next[i] !== s[i]) return next;
  }
  return s;
}

export const isWhole = (s: Stretch, total: number): boolean => s[0] === 0 && s[1] === total;

/** (owner 2026-12-06, the Map tab's "Choose another part") where the rings open: the whole river, or the part saved held to
 *  the river as it is read now (its ends a step apart; a part off the river's end now opens the whole river). */
export function startStretch(r: Pick<RiverLine, "km">, saved: { readonly from: number; readonly to: number; readonly total: number } | null): Stretch {
  if (!saved) return [0, r.km];
  const to = saved.to >= saved.total ? r.km : Math.min(r.km, stretchKm(saved.to, r.km));
  const from = Math.min(stretchKm(saved.from, r.km), to);
  return from < to ? moveRing([from, r.km], 1, to, r.km) : [0, r.km];
}

/** The lines the corridor of `s` is made of: the whole river's every line, or the stem cut at the two km and the side
 *  channels beside the part between. */
export function stretchLines(r: RiverLine, s: Stretch): (readonly LonLat[])[] {
  if (isWhole(s, r.km)) return [...r.all];
  return [...cutLines(r, s[0], s[1]), ...r.rest.filter((p) => p.at >= s[0] && p.at <= s[1]).map((p) => p.line)];
}

/** Which of the river the stretch is, as a saved corridor's row says it ("lowest 12 km", "13 km part"). */
export function stretchPart(s: Stretch, total: number): CorridorPart {
  return isWhole(s, total) ? "whole" : s[0] === 0 ? "lowest" : s[1] === total ? "highest" : "middle";
}

/** What the map draws: the stretch (bold), the river outside it (grey), and the two rings. */
export interface StretchDraw {
  /** more than one line where the river runs through a lake */
  readonly inside: readonly (readonly LonLat[])[];
  readonly outside: readonly (readonly LonLat[])[];
  readonly rings: readonly [LonLat, LonLat];
}

export function stretchDraw(r: RiverLine, s: Stretch): StretchDraw {
  const outside = [...(s[0] > 0 ? cutLines(r, 0, s[0]) : []), ...(s[1] < r.km ? cutLines(r, s[1], r.km) : [])];
  return { inside: cutLines(r, s[0], s[1]), outside, rings: [pointAtKm(r, s[0]), pointAtKm(r, s[1])] };
}

// ---- the words ------------------------------------------------------------------------------------------------------

/** All proposals (owner's pick A drew them; the ring labels are new): plain and short for an English-second-language reader. */
export const STRETCH_WORDS = {
  whole: (noun: string, total: string) => `Whole ${noun}: 0 km to ${total} km`,
  range: (from: string, to: string) => `From ${from} km to ${to} km`,
  length: (n: string, total: string) => `${n} km of ${total} km`,
  /** (T2158) the bar under the map, and the rings on it */
  hint: "Slide the two ends to save less. You can also drag the rings on the map.",
  /** the rings, to a screen reader (each moves a step with the adjust gestures): its name, and its value (said again after
   *  each step) */
  ring: {
    start: "Start of the part",
    end: "End of the part",
    /** km 0 is the mouth */
    fromMouth: (km: string) => `${km} km from the mouth`,
    /** km 0 is one end, not known to be the mouth */
    at: (km: string) => `${km} km`,
  },
} as const;

/** A km in words: whole km, or tenths on a river under 10 km. */
export const kmText = (km: number, total: number): string => String(total >= 10 ? Math.round(km) : tenth(km));

export interface StretchWords {
  /** "From 8 km to 21 km", or "Whole river: 0 km to 39 km" */
  readonly range: string;
  /** "14 km of 39 km" */
  readonly length: string;
  readonly hint: string;
  /** the two rings' names for a screen reader */
  readonly rings: readonly [string, string];
  /** the two rings' values for a screen reader: "8 km from the mouth" (or "8 km" when km 0 is not known to be the mouth) */
  readonly values: readonly [string, string];
}

export function stretchWords(s: Stretch, total: number, noun: string, fromMouth = true): StretchWords {
  const W = STRETCH_WORDS, t = (km: number) => kmText(km, total), v = fromMouth ? W.ring.fromMouth : W.ring.at;
  const n = Math.max(stretchStep(total), s[1] - s[0]);
  return {
    range: isWhole(s, total) ? W.whole(noun, t(total)) : W.range(t(s[0]), t(s[1])),
    length: W.length(t(n), t(total)),
    hint: W.hint,
    rings: [W.ring.start, W.ring.end],
    values: [v(t(s[0])), v(t(s[1]))],
  };
}
