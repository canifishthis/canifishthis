"""Depth colour bands (T1289): every placed chart's water cut into the bands between its own depth lines.

Owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth";
"Don't need to clip lakes just show their display fully with colour bands"; "choose A.." (a blue ramp, darker =
deeper, the thin depth lines kept on top).

WHY A FIELD AND NOT RINGS. The 2001 sheets' depth lines do not close: Isaac Lake's 11 levels are 134 open pieces with
50-130 m gaps, and polygonising them bands 18 % of the lake. So the bands are cut from a depth FIELD:

  1. the chart's own water (`place.shore_report`: its shore arcs, inlet gaps joined, the faces holding a depth line or
     a sounding; islands stay holes) is the outer edge, NOT the FWA outline (no clip, owner 2026-11-28);
  2. every vertex of that shore (depth 0) and of every depth line (its level), densified to `DENSIFY_M`, is
     triangulated (Delaunay); a triangle's corners sit on lines, so its depth is known at its corners;
  3. a triangle whose corners span one interval lies wholly in that band; one spanning several is cut by linear
     interpolation along its edges (a gap in a line closes as a straight run between the line's two ends); a FLAT
     triangle (every corner on one level, e.g. inside the deepest ring or across a gap of one line) takes the side
     its neighbours say: flat triangles joined by free edges are one region, weighted by edge length; across a free
     edge a neighbour's side counts as is, across a stretch of the line itself as the other side (`_flat_sides`), so
     a gap closes along the straight edge between the line's two ends (a centre split drew a spike there: Isaac);
  4. each band is the union of its pieces, cut to the water, parts under `MIN_PART_M2` given to the neighbour band
     they share the most edge with (the wedges), the whole sheet simplified as one coverage (`SIMPLIFY_M`: shared
     edges move together, no slivers or gaps between bands), then placed by the row's placing like the lines.

Inside the DEEPEST line the chart says only "at least this deep": that band is `open`, its deep edge unknown (None).

THE COLOUR A BAND WEARS (`colour_m`, the one number the map steps on; T1289, the release chat 2026-11-29: "the colour
of a band comes from a value that is true for it"): an ordinary band's MIDDLE (a 0-3 m shore band is not "2-5 m"); the
open band's SHALLOW edge, the deepest line (never an invented deeper edge: Ghost Lake, 89 m deep, was painted 90-120).

A sheet that cannot be banded is REPORTED by id and reason and keeps its lines only (`REFUSE_*`); nothing is guessed.
"""
from __future__ import annotations

import math
from collections import defaultdict
from typing import Dict, List, Mapping, Optional, Sequence, Tuple

import numpy as np

#: bump when the bands change for the same inputs
#: 2: a warped placing's band edges cut to PLACE_SEGMENT_M before placing; the placed coverage checked, never repaired;
#: (the rim of 1994d9cc8, dropped in 3). 3: `colour_m` (middle / the open band's
#: shallow edge), the open band's deep edge None; the rim dropped (owner 2026-11-29), nothing with a made-up depth.
#: 4: thin gaps (under THIN_GAP_M) between the chart's shore and the FWA shore join the band they touch. 5 (review): the
#: chart's own islands never filled, the growth never eats an FWA island, a thin part filled only within THIN_GAP_M of
#: the chart, the opening counts the growth, two lakes' common thin water counted once. 6 (T1296 H): a line's gap is
#: closed along its own two ends (`gap_chords`)
VERSION = 6
#: (sheet metres) the widest gap between two free ends of one depth line that `gap_chords` closes (Trout Lake 00150501's
#: 200 m line leaves 383 m where the chart printed its number)
GAP_CLOSE_M = 500.0
#: (sheet metres) every shore and depth line is densified to this spacing before it is triangulated, so the
#: triangulation's edges follow the lines (a longer spacing lets triangles cut across close lines)
DENSIFY_M = 10.0
#: a line stretch the triangulation does not follow is split at its middle and the set triangulated again, at most
#: this many times (the stretches still not followed are reported: `line_stretches_not_followed_pct`)
CONFORM_ROUNDS = 6
#: (m2) a triangle smaller than this is a degenerate one (three points of one straight stretch, on the hull) and no piece
MIN_TRIANGLE_M2 = 1e-6
#: (m) on a WARPED placing every band edge is cut to at most this before it is placed, so it bends with the warp (the
#: triangulation's own spacing, `DENSIFY_M`; a chord this short is within a millimetre of the bent edge)
PLACE_SEGMENT_M = 10.0
#: (m) the FWA water beside a chart narrower than this (a morphological opening; the outline's SIMPLIFY_M growth counted)
#: and within this of the chart's water is a THIN GAP and joins the band it touches (owner 2026-11-29: "Fill thin gaps
#: (Recommended)"); wider uncharted water, and the rest of a narrow arm, is hatched by the style. A chart's own island
#: is never filled
THIN_GAP_M = 15.0
#: (percent of a lake's band area) a lake whose filled thin gaps exceed this is LISTED in the report (`thin_over_pct`)
THIN_REPORT_PCT = 5.0
#: (m2) a band part smaller than this is given to the neighbour band it shares the most edge with: the wedges a gap or
#: a flat triangle leaves (about 14 m x 14 m; at z15 a few pixels)
MIN_PART_M2 = 200.0
#: (sheet metres) the coverage simplification (`shapely.coverage_simplify`) of a sheet's bands: about one z15 pixel at
#: B.C.'s latitude, below anything z10-z14 can draw
SIMPLIFY_M = 2.0
#: output coordinates (EPSG:3005 metres) rounded to this many decimals
ROUND = 2
#: THE SHEETS WHOSE BANDS MAY BE REFUSED, as (sheet, reason) pairs: curated (Boy Lake, the one sheet the 484-row freeze
#: refused, is held out of the freeze on the owner's word). Any other refusal, and every error, fails the producer
#: (`placed_contours.bands_failed`; the release chat 2026-11-29). In the policy digest: adding one remakes the set.
#: (T1296 A) The five charts the owner placed by hand whose own shore never closes (ticket T1296 A: "No closed
#: shoreline"): their lines ship, their bands cannot be cut (no water to cut) and are refused by name, never guessed
EXPECTED_REFUSALS: Tuple[Tuple[str, str], ...] = (
    ("00021201", "no_shore_ring"),      # Black Lake
    ("00042001", "no_shore_ring"),      # Nitinat Lake
    ("00097901", "no_shore_ring"),      # Stave Lake
    ("00277301", "no_shore_ring"),      # Johnston Lake
    ("00285701", "no_shore_ring"),      # Bear Lake
)
#: a sheet is refused (lines only) when more than this share (percent) of its depth lines' length lies outside its own
#: water: its bands would leave those lines on bare land
REFUSE_OUTSIDE_PCT = 5.0
#: a sheet is refused when its bands cover less than this share (percent) of its own water
REFUSE_COVER_PCT = 99.0
#: a sheet is refused when more than this share (percent) of its water is in flat triangles whose side nothing decided
REFUSE_UNDECIDED_PCT = 0.5


def policy() -> dict:
    return {"VERSION": VERSION, "DENSIFY_M": DENSIFY_M, "CONFORM_ROUNDS": CONFORM_ROUNDS,
            "MIN_TRIANGLE_M2": MIN_TRIANGLE_M2, "GAP_CLOSE_M": GAP_CLOSE_M, "LONE_VERTEX_M": LONE_VERTEX_M, "PLACE_SEGMENT_M": PLACE_SEGMENT_M, "THIN_GAP_M": THIN_GAP_M, "THIN_REPORT_PCT": THIN_REPORT_PCT,
            "EXPECTED_REFUSALS": [list(e) for e in EXPECTED_REFUSALS], "MIN_PART_M2": MIN_PART_M2, "SIMPLIFY_M": SIMPLIFY_M,
            "ROUND": ROUND, "REFUSE_OUTSIDE_PCT": REFUSE_OUTSIDE_PCT, "REFUSE_COVER_PCT": REFUSE_COVER_PCT,
            "REFUSE_UNDECIDED_PCT": REFUSE_UNDECIDED_PCT}


class Refused(Exception):
    """A sheet that cannot be banded: `reason` is one word, `detail` the numbers."""

    def __init__(self, reason: str, detail: str = ""):
        super().__init__(f"{reason}: {detail}" if detail else reason)
        self.reason, self.detail = reason, detail


def gap_chords(deep_arcs: Sequence[Tuple[float, Sequence]], water) -> List[Tuple[float, Tuple[Tuple[float, float],
                                                                                        Tuple[float, float]]]]:
    """(T1296 H) THE GAPS A LINE LEAVES, CLOSED BY THE LINE'S OWN ENDS. A depth line broken where the chart printed its
    number leaves two free ends; the triangulation was meant to close the gap "as a straight run between the line's two
    ends" (step 3), but a shallower line's vertex inside the gap (its own number's gap: Trout Lake 00150501's 160, 180
    and 200 m lines all break at x 13450-13830) let one triangle span from that vertex across the whole deep water to
    the far side of the line, and the band painted a straight-edged wedge of the shallower band there (owner
    2026-11-30: "fix it by using the data better"). So the chord between the two ends is laid down as a stretch of the
    line itself, at its level. Per level, every pair of FREE ends (an end no other piece of that level shares) at most
    GAP_CLOSE_M apart, shortest first (ties: the ends' order), is closed when both ends are still free and its chord
    lies in the chart's water and touches no line of any level, no shore and no chord already laid, but at its own two
    ends (so a short piece is never closed along itself, and a nearly closed ring closes on its own ends). Returns
    [(level, (end, end))], deterministic: ends rounded as the vertices are (0.01), levels and pairs sorted."""
    import shapely
    from shapely.geometry import LineString
    from shapely.ops import linemerge, substring
    by: Dict[float, list] = defaultdict(list)
    for v, p in deep_arcs:
        by[v].append(LineString(p))
    ends: Dict[float, List[Tuple[float, float]]] = {}
    pieces_all = []
    for v in sorted(by):
        m = linemerge(by[v]) if len(by[v]) > 1 else by[v][0]
        pieces = list(m.geoms) if hasattr(m, "geoms") else [m]
        pieces_all += pieces
        free = [tuple(round(c, 2) for c in xy) for g in pieces if not g.is_closed for xy in (g.coords[0], g.coords[-1])]
        ends[v] = sorted(e for e in set(free) if free.count(e) == 1)
    if not any(len(e) >= 2 for e in ends.values()):
        return []
    lines = shapely.union_all(pieces_all + [shapely.boundary(water)])
    inside = shapely.buffer(water, 0.01)
    shapely.prepare(lines)
    shapely.prepare(inside)
    laid: List = []
    out = []
    for v in sorted(ends):
        E = ends[v]
        if len(E) < 2:
            continue
        P = np.asarray(E, float)
        D = np.hypot(P[:, None, 0] - P[None, :, 0], P[:, None, 1] - P[None, :, 1])
        ii, jj = np.nonzero(np.triu(D <= GAP_CLOSE_M, 1))
        used = set()
        for d, i, j in sorted(zip(D[ii, jj].tolist(), ii.tolist(), jj.tolist())):
            if i in used or j in used or d <= 0:
                continue
            ch = LineString([E[i], E[j]])
            if not inside.contains(ch):
                continue
            core = substring(ch, 0.01, d - 0.01) if d > 0.05 else None
            if core is not None and (lines.intersects(core) or any(core.intersects(c) for c in laid)):
                continue
            used |= {i, j}
            laid.append(ch)
            out.append((v, (E[i], E[j])))
    return out


def interval_of(levels: Sequence[float]) -> float:
    """The sheet's own contour interval (native unit): the most common step between its consecutive levels (ties: the
    smaller), or the one level itself when there is only one."""
    lv = sorted(set(levels))
    if len(lv) == 1:
        return lv[0]
    steps = defaultdict(int)
    for a, b in zip(lv, lv[1:]):
        steps[round(b - a, 6)] += 1
    return min(steps, key=lambda s: (-steps[s], s))


def _rings(water) -> List:
    polys = list(water.geoms) if hasattr(water, "geoms") else [water]
    return [r for p in sorted(polys, key=lambda p: (-p.area, p.bounds)) for r in [p.exterior, *p.interiors]]


def _cut_point(p, q, zp: float, zq: float, c: float) -> Tuple[float, float]:
    """Where the level c crosses the edge p-q, computed from the edge's ends in ONE order (so both triangles sharing
    the edge get the same point to the bit)."""
    if (p[0], p[1]) > (q[0], q[1]):
        p, q, zp, zq = q, p, zq, zp
    t = (c - zp) / (zq - zp)
    return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))


def _flat_sides(simp, nb, lv, flat, cons, P):
    """The side of every flat triangle (-1: the band above its level, +1: the band below), from its neighbours.

    Evidence on edge j of flat triangle t (level L): a non-flat neighbour u says sign(depth of u's far corner - L);
    through a FREE edge the flat triangle is on that side, through a stretch of a depth line (`cons`) on the other.
    Flat triangles joined by free edges are one region (one side, the evidence weighted by edge length); two regions
    meeting across a line take opposite sides; a region nothing reaches is undecided (reported, never guessed).
    Returns (side per flat triangle, per-edge evidence (n, 3) in {-1, 0, +1}, undecided mask)."""
    n = len(simp)
    parent = np.arange(n)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    direct = np.zeros((n, 3), dtype=np.int8)
    weight = np.zeros((n, 3))
    links = []                                  # (t, u): flat triangles on opposite sides of a line
    for t in np.flatnonzero(flat):
        L = lv[simp[t, 0]]
        for j in range(3):
            a, b = simp[t, (j + 1) % 3], simp[t, (j + 2) % 3]
            u = nb[t, j]
            if u < 0:
                continue
            on_line = (min(a, b), max(a, b)) in cons
            if flat[u]:
                if on_line:
                    links.append((t, u))
                else:
                    ra, rb = find(t), find(u)
                    if ra != rb:
                        parent[max(ra, rb)] = min(ra, rb)
                continue
            far = [v for v in simp[u] if v != a and v != b][0]
            s = 1 if lv[far] > L else -1
            direct[t, j] = -s if on_line else s
            weight[t, j] = math.hypot(*(P[a] - P[b]))
    roots = np.array([find(t) for t in range(n)])
    vote: Dict[int, float] = defaultdict(float)
    for t in np.flatnonzero(flat):
        vote[roots[t]] += float((direct[t] * weight[t]).sum())
    side = {r: (1 if v > 0 else -1) for r, v in vote.items() if v != 0}
    # regions with no direct evidence: across a line from a decided region (repeat until nothing changes)
    changed = True
    while changed:
        changed = False
        for t, u in links:
            rt, ru = roots[t], roots[u]
            if rt in side and ru not in side:
                side[ru] = -side[rt]
                changed = True
            elif ru in side and rt not in side:
                side[rt] = -side[ru]
                changed = True
    out = np.zeros(n, dtype=np.int8)
    undecided = np.zeros(n, dtype=bool)
    for t in np.flatnonzero(flat):
        s = side.get(roots[t])
        if s is None:
            undecided[t] = True
        else:
            out[t] = s
    return out, direct, undecided


def _assemble(rings: Sequence[Tuple[int, ...]], XY: Sequence[Tuple[float, float]]):
    """One band from its pieces (counter-clockwise rings of vertex ids that share edges exactly): the edges used once
    are its boundary, polygonized; a face is the band's when its own counter-clockwise shell runs along one of them in
    the same direction (the band on its left). No overlay, so nothing to snap or fail."""
    import shapely
    from collections import Counter
    directed = [(r[m], r[(m + 1) % len(r)]) for r in rings for m in range(len(r))]
    count = Counter((min(a, b), max(a, b)) for a, b in directed)
    boundary = {(a, b) for a, b in directed if count[(min(a, b), max(a, b))] == 1}
    if not boundary:
        return shapely.MultiPolygon()
    lines = [shapely.LineString([XY[a], XY[b]]) for a, b in sorted(boundary)]
    ix = {XY[a]: a for e in boundary for a in e}
    faces = []
    for f in shapely.get_parts(shapely.polygonize(lines)):
        sh = shapely.orient_polygons(f).exterior.coords
        u, v = ix.get(tuple(sh[0])), ix.get(tuple(sh[1]))
        if (u, v) in boundary:
            faces.append(f)
    return shapely.MultiPolygon(sorted(faces, key=lambda f: f.bounds))


def _densify(g, step: float):
    """`g` with every edge longer than `step` cut into equal pieces, each new point computed from the edge's two ends in
    ONE order (as `_cut_point`): the two bands sharing an edge get the same points to the bit, so they still meet edge
    to edge after a warp moves them."""
    import shapely

    def ring(coords):
        P = np.asarray(coords, float)
        out = [P[0]]
        for p, q in zip(P[:-1], P[1:]):
            n = int(math.ceil(math.hypot(*(q - p)) / step))
            if n > 1:
                a, b = (p, q) if (p[0], p[1]) <= (q[0], q[1]) else (q, p)
                mids = [a + (b - a) * (k / n) for k in range(1, n)]
                out += mids if a is p else mids[::-1]
            out.append(q)
        return out

    polys = [shapely.Polygon(ring(p.exterior.coords), [ring(r.coords) for r in p.interiors]) for p in _parts(g)]
    return shapely.MultiPolygon(polys)


def _polys(g):
    """g's polygons as one MultiPolygon (what an overlay leaves on an edge, a line or a point, has no area)."""
    import shapely
    return shapely.MultiPolygon(_parts(g))


def _parts(g) -> List:
    """The polygons of g (a line or point an overlay leaves on an edge has no area and is not a part)."""
    if g is None or g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if hasattr(g, "geoms"):
        return [p for x in g.geoms for p in _parts(x)]
    return []


def _absorb_small(bands: Dict[int, object]) -> Tuple[Dict[int, object], int, float]:
    """Every band part under MIN_PART_M2 given to the neighbour band it shares the most edge with (a part touching no
    other band stays). Returns (bands, parts moved, their area)."""
    import shapely
    from shapely.ops import unary_union
    parts = [(k, p) for k in sorted(bands) for p in _parts(bands[k])]
    geoms = np.array([p for _k, p in parts], dtype=object)
    tree = shapely.STRtree(geoms)
    keep: Dict[int, list] = defaultdict(list)
    moved, moved_area = 0, 0.0
    for i, (k, p) in enumerate(parts):
        if p.area >= MIN_PART_M2:
            keep[k].append(p)
            continue
        best = None
        for j in sorted(tree.query(p)):
            kj = parts[j][0]
            if j == i or kj == k:
                continue
            shared = p.boundary.intersection(parts[j][1].boundary).length
            if shared > 0 and (best is None or (shared, -abs(kj - k), -kj) > best[0]):
                best = ((shared, -abs(kj - k), -kj), kj)
        if best is None:
            keep[k].append(p)
            continue
        keep[best[1]].append(p)
        moved += 1
        moved_area += p.area
    out = {k: unary_union(v) for k, v in sorted(keep.items()) if v}
    return out, moved, moved_area


#: (T1296) (sheet metres) a vertex only ONE band has, lying within this of the straight line between its two neighbours,
#: is dropped: the output's own rounding (`ROUND`, 1 cm), so the shape moves by less than the rounding moves it anyway
LONE_VERTEX_M = 0.01


def _drop_lone_straight_vertices(bands: Dict[int, object]) -> Tuple[Dict[int, object], int]:
    """(T1296, Mayer Lake 00183701) A vertex ONE band has, within `LONE_VERTEX_M` of the straight line between its two
    neighbours, is dropped. Where a band's edge runs beside its neighbour's straight edge with a point only it has (a
    5 mm gap on Mayer, left by the triangulation), the 1 cm rounding after placing (`place_bands`) pushes that point
    across the neighbour's edge, the bands overlap by a sliver and the placed coverage is refused. Dropping it moves the
    shape by less than the rounding does; a vertex two bands share is kept, and so is every vertex of a polygon the drop
    would make invalid (Prospect Lake 00149001: a hole touching its shell there). Returns (bands, vertices dropped)."""
    import shapely
    from collections import Counter
    seen = Counter()
    for g in bands.values():
        for p in _parts(g):
            for r in [p.exterior, *p.interiors]:
                seen.update(set(r.coords[:-1]))
    dropped = 0

    def ring(coords):
        nonlocal dropped
        pts = list(coords[:-1])
        if len(pts) <= 3:
            return list(coords)
        keep = []
        for i, v in enumerate(pts):
            a, c = pts[i - 1], pts[(i + 1) % len(pts)]
            ux, uy, wx, wy = v[0] - a[0], v[1] - a[1], c[0] - a[0], c[1] - a[1]
            span = math.hypot(wx, wy)
            off = abs(ux * wy - uy * wx) / span if span else math.inf          # v's distance from the line a-c
            inside = 0 < ux * wx + uy * wy < span * span                       # v lies between a and c along it
            if seen[v] == 1 and off <= LONE_VERTEX_M and inside:
                dropped += 1
                continue
            keep.append(v)
        return keep + keep[:1] if len(keep) >= 3 else list(coords)

    out = {}
    for k, g in bands.items():
        polys = []
        for p in _parts(g):
            before = dropped
            q = shapely.Polygon(ring(p.exterior.coords), [ring(r.coords) for r in p.interiors])
            if not q.is_valid:              # (Prospect Lake 00149001) a hole touching its shell there: kept as it was
                dropped = before
                q = p
            polys.append(q)
        out[k] = shapely.MultiPolygon(polys) if len(polys) != 1 or g.geom_type == "MultiPolygon" else polys[0]
    return out, dropped


def sheet_bands(contours, soundings=()) -> Tuple[List[dict], dict]:
    """One sheet's bands in SHEET coordinates: ([{k, lo, hi, open, geom}], info). lo / hi are NATIVE depths (the
    sheet's unit). Raises `Refused` with the reason when the sheet cannot be banded."""
    import shapely
    from scipy.spatial import Delaunay
    from shapely.geometry import LineString
    from pipeline.bathymetry import place
    contours = list(contours)
    deep_arcs = [(abs(float(cv)), p) for cv, fc, p in contours
                 if cv not in (None, 0) and not place._is_shore(fc) and len(p) >= 2]
    if not deep_arcs:
        raise Refused("no_depth_lines")
    from pipeline.bathymetry.place_more import GAPS
    for gap in GAPS:                    # the placer's own passes: the shore it fitted is the shore banded
        water, shore_info = place.shore_report(contours, soundings, max_gap=gap)
        if water is not None and water.area > 0:
            break
    else:
        raise Refused("no_shore_ring", f"the shore arcs do not close into a ring (inlet gaps joined up to {gap:g} m)")
    out_pct = float(shore_info.get("depth_lines_outside_shore_pct") or 0.0)
    if out_pct > REFUSE_OUTSIDE_PCT:
        raise Refused("lines_outside_shore", f"{out_pct} % of the depth lines lie outside the chart's own shore")
    levels = sorted({v for v, _p in deep_arcs})
    step = interval_of(levels)
    B = [0.0] + levels + [levels[-1] + step]          # band k: B[k]..B[k+1]; the last one is open
    level_ix = {v: i + 1 for i, v in enumerate(levels)}

    # ---- the vertices: shore 0, each depth line its level; consecutive vertices of one line are a constraint
    key_ix: Dict[Tuple[float, float], int] = {}
    pts: List[Tuple[float, float]] = []
    lvl: List[int] = []
    conflicts = 0
    cons = set()

    def add_line(coords, li: int):
        nonlocal conflicts
        prev = None
        for x, y in coords:
            k = (round(x, 2), round(y, 2))
            i = key_ix.get(k)
            if i is None:
                i = key_ix[k] = len(pts)
                pts.append(k)
                lvl.append(li)
            elif lvl[i] != li:
                conflicts += 1
                lvl[i] = min(lvl[i], li)
            if prev is not None and prev != i:
                cons.add((min(prev, i), max(prev, i)))
            prev = i

    for ring in _rings(water):
        add_line(shapely.segmentize(LineString(ring.coords), DENSIFY_M).coords, 0)
    for v, p in sorted(deep_arcs, key=lambda a: (a[0], a[1][0], a[1][-1], len(a[1]))):
        add_line(shapely.segmentize(LineString(p), DENSIFY_M).coords, level_ix[v])
    chords = gap_chords(deep_arcs, water)
    for v, (a, b) in chords:                   # (T1296 H) each gap closed along its line's own two ends
        add_line(shapely.segmentize(LineString([a, b]), DENSIFY_M).coords, level_ix[v])
    # a constraint is a stretch of ONE line: both ends on its level (a vertex shared with a shallower line is not)
    # a constraint is a stretch of ONE line: both ends on its level (a vertex shared with a shallower line is not)
    cons = sorted((a, b) for a, b in cons if lvl[a] == lvl[b])
    cons_m = sum(math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) for a, b in cons)
    # CONFORMING: a stretch of a line the triangulation does not follow is split at its middle (a new vertex on the
    # line, at its level) and the whole set triangulated again, up to CONFORM_ROUNDS times; what is left is reported
    rounds = 0
    while True:
        P = np.asarray(pts, float)
        tri = Delaunay(P - P.min(axis=0))
        simp, nb = tri.simplices.astype(np.int64), tri.neighbors.astype(np.int64)
        n = len(P)
        e = np.concatenate([simp[:, [0, 1]], simp[:, [1, 2]], simp[:, [2, 0]]])
        ekey = np.unique(e.min(axis=1) * n + e.max(axis=1))
        ck = np.asarray([a * n + b for a, b in cons], dtype=np.int64)
        miss = ~np.isin(ck, ekey) if len(ck) else np.zeros(0, dtype=bool)
        if not miss.any() or rounds == CONFORM_ROUNDS:
            break
        rounds += 1
        keep = [c for c, m in zip(cons, miss) if not m]
        for a, b in (c for c, m in zip(cons, miss) if m):
            mid = (round((pts[a][0] + pts[b][0]) / 2, 3), round((pts[a][1] + pts[b][1]) / 2, 3))
            i = key_ix.get(mid)
            if i is None:
                i = key_ix[mid] = len(pts)
                pts.append(mid)
                lvl.append(lvl[a])
            if i in (a, b) or lvl[i] != lvl[a]:
                keep.append((a, b))          # too short to split, or the middle is another line's vertex
                continue
            keep += [(min(a, i), max(a, i)), (min(i, b), max(i, b))]
        cons = sorted(set(keep))
    missing = [c for c, m in zip(cons, miss) if m]
    missing_m = sum(math.hypot(*(P[a] - P[b])) for a, b in missing)
    cons = set(cons)
    lv = np.asarray(lvl, dtype=np.int64)

    # every triangle is wholly in the water or wholly out of it (the shore's rings are constraints): its centre says
    # (a flat-as-a-line triangle, three points of one straight stretch on the hull, has no inside and is no piece)
    cen = P[simp].mean(axis=1)
    a_, b_, c_ = P[simp[:, 0]], P[simp[:, 1]], P[simp[:, 2]]
    area2 = (b_[:, 0] - a_[:, 0]) * (c_[:, 1] - a_[:, 1]) - (b_[:, 1] - a_[:, 1]) * (c_[:, 0] - a_[:, 0])
    inwater = shapely.contains_xy(water, cen[:, 0], cen[:, 1]) & (np.abs(area2) > 2 * MIN_TRIANGLE_M2)
    nbw = np.where((nb >= 0) & inwater[np.maximum(nb, 0)], nb, -1)
    # every triangle counter-clockwise, so each band's own boundary runs with the band on its left
    cw = area2 < 0
    simp = np.where(cw[:, None], simp[:, [0, 2, 1]], simp)
    nbw = np.where(cw[:, None], nbw[:, [0, 2, 1]], nbw)
    L3 = lv[simp]                                     # (n, 3) level index of each corner
    mn, mx = L3.min(axis=1), L3.max(axis=1)
    flat = (mn == mx) & inwater
    side, _direct, undecided = _flat_sides(simp, nbw, lv, flat, cons, P)
    undecided &= mn > 0             # a flat triangle on the shore's level is the shallowest band's: nothing to decide
    area = 0.5 * np.abs(area2)
    water_area = water.area
    undecided_area = float(area[undecided].sum())
    if 100 * undecided_area / water_area > REFUSE_UNDECIDED_PCT:
        raise Refused("undecided_flat", f"{100 * undecided_area / water_area:.2f} % of the water in flat triangles "
                                        "nothing decided")
    # ---- each band's pieces as rings of vertex ids (a crossing on an edge has ONE id, whichever triangle asks)
    XY = [tuple(p) for p in P.tolist()]
    cut_ix: Dict[Tuple[int, int, int], int] = {}

    def cut(i: int, j: int, c: int) -> int:
        a, b = (i, j) if XY[i] <= XY[j] else (j, i)
        key = (a, b, c)
        if key not in cut_ix:
            cut_ix[key] = len(XY)
            XY.append(_cut_point(XY[a], XY[b], B[lv[a]], B[lv[b]], B[c]))
        return cut_ix[key]

    rings: Dict[int, list] = defaultdict(list)
    for t in np.flatnonzero(inwater & (mx - mn == 1)):          # corners on two neighbouring levels: one band
        rings[int(mn[t])].append(tuple(simp[t]))
    for t in np.flatnonzero(flat & ~undecided):                   # level L: side -1 -> band L-1, +1 -> band L
        L = int(mn[t])
        rings[L if (L == 0 or side[t] > 0) else L - 1].append(tuple(simp[t]))
    for t in np.flatnonzero(inwater & (mx - mn >= 2)):           # several levels: cut where each level crosses
        ids, ls = simp[t], L3[t]
        for k in range(int(mn[t]), int(mx[t])):
            ring = []
            for m in range(3):
                i, j, li, lj = int(ids[m]), int(ids[(m + 1) % 3]), int(ls[m]), int(ls[(m + 1) % 3])
                if k <= li <= k + 1:
                    ring.append(i)
                cs = [c for c in (k, k + 1) if min(li, lj) < c < max(li, lj)]
                ring += [cut(i, j, c) for c in (cs if li < lj else cs[::-1])]
            if len(ring) >= 3:
                rings[k].append(tuple(ring))
    bands = {}
    for k in sorted(rings):
        g = _assemble(rings[k], XY)
        if not g.is_empty:
            bands[k] = g
    tiny_before = sum(1 for g in bands.values() for p in _parts(g) if p.area < MIN_PART_M2)
    bands, moved, moved_area = _absorb_small(bands)
    ks = sorted(bands)
    simple = shapely.coverage_simplify(np.asarray([bands[k] for k in ks], dtype=object), SIMPLIFY_M)
    bands = {k: g for k, g in zip(ks, simple) if not g.is_empty and g.area > 0}
    bands, lone = _drop_lone_straight_vertices(bands)
    covered = sum(g.area for g in bands.values())
    cover_pct = 100 * covered / water_area
    if cover_pct < REFUSE_COVER_PCT:
        raise Refused("low_cover", f"the bands cover {cover_pct:.2f} % of the chart's water")
    tiny_after = sum(1 for g in bands.values() for p in _parts(g) if p.area < MIN_PART_M2)
    # the open band (inside the deepest line) has no deep edge the chart states: `hi` None, never an invented one
    out = [{"k": k, "lo": B[k], "hi": None if k == len(B) - 2 else B[k + 1], "open": k == len(B) - 2, "geom": bands[k]}
           for k in sorted(bands)]
    info = {"levels": len(levels), "interval": step, "water_m2": round(water_area, 1),
            "cover_pct": round(cover_pct, 3), "triangles": int(len(simp)), "flat": int(flat.sum()),
            "multi": int((mx - mn >= 2).sum()), "vertex_conflicts": conflicts,
            "line_stretches_not_followed_pct": round(100 * missing_m / cons_m, 3) if cons_m else 0.0,
            "conform_rounds": rounds,
            "gaps_closed": len(chords), "lone_vertices_dropped": lone,
            "gaps_closed_m": round(sum(math.dist(a, b) for _v, (a, b) in chords), 1),
            "undecided_pct": round(100 * undecided_area / water_area, 4),
            "small_parts": tiny_before, "small_parts_moved": moved, "small_moved_m2": round(moved_area, 1),
            "small_parts_left": tiny_after, "outside_shore_pct": out_pct, "shore_gap_m": gap,
            "shore_flags": list(shore_info.get("flags") or []),
            "polygons": sum(len(_parts(g)) for g in bands.values()),
            "vertices": int(sum(shapely.get_num_coordinates(g) for g in bands.values()))}
    return out, info


def _fill_thin_gaps(bands: Sequence[dict], placed: List, lakes: Sequence[Tuple[str, int]],
                    outlines: Mapping[int, object]) -> Tuple[List, dict]:
    """THE THIN GAPS (owner 2026-11-29, his pick: "Fill thin gaps (Recommended)"): each lake's FWA water the chart does not
    cover, less what an opening by THIN_GAP_M / 2 keeps (anything narrower than THIN_GAP_M), joins the band it shares
    the most edge with, wearing that band's own `colour_m` (no new depth). The wide uncharted water stays out of the
    bands and is the style's hatch. The FWA outline is grown by SIMPLIFY_M and simplified by half that first, so the
    filled gap reaches the FWA shore whole (no hatch sliver at it) and at most SIMPLIFY_M past it. A thin part that
    touches no band stays uncharted (counted). Returns (bands, {m2, parts, unattached})."""
    import shapely
    grid = 10 ** -ROUND
    water = shapely.coverage_union_all(np.asarray(placed, dtype=object))
    # (review 2) the chart's OWN islands are never uncharted water: the uncharted part is measured against the chart's
    # outer shells (its holes filled), so an islet the chart draws stays a hole in the bands
    shells = shapely.union_all([shapely.Polygon(p.exterior) for p in _parts(water)])
    # a thin part is filled only within THIN_GAP_M of the chart's water: a narrow arm touching the chart at its mouth is
    # not painted end to end with the mouth's band (its depth is unknown); the rest of it stays uncharted (hatched)
    reach = shapely.buffer(water, THIN_GAP_M)
    add: Dict[int, list] = defaultdict(list)
    m2, n, unattached = 0.0, 0, 0
    thins = []
    for _item, w in lakes:
        # the outline's OUTER shells grown by SIMPLIFY_M and simplified by half that, then its own islands taken out
        # again: the growth reaches past the FWA shore, never into an FWA island
        outer = shapely.union_all([shapely.Polygon(p.exterior) for p in _parts(outlines[w])])
        holes = shapely.union_all([shapely.Polygon(r) for p in _parts(outlines[w]) for r in p.interiors])
        grown = shapely.simplify(shapely.buffer(outer, SIMPLIFY_M, join_style="mitre"), SIMPLIFY_M / 2)
        # every overlay kept to its polygons: one can leave a line or a point on an edge, and the next overlay refuses
        # mixed dimensions (Tasse, Kitwanga)
        grown = _polys(shapely.difference(grown, holes, grid_size=grid))
        unc = _polys(shapely.difference(grown, shells, grid_size=grid))
        if unc.is_empty:
            continue
        # the opening's radius counts the SIMPLIFY_M the outline grew by, so the FWA water filled is truly narrower than
        # THIN_GAP_M (the uncharted strip measured is the FWA gap plus that growth)
        r = (THIN_GAP_M + SIMPLIFY_M) / 2
        wide = _polys(shapely.buffer(shapely.buffer(unc, -r, join_style="mitre"), r, join_style="mitre"))
        thins.append(_polys(shapely.intersection(_polys(shapely.difference(unc, wide, grid_size=grid)), reach,
                                                 grid_size=grid)))
    # two lakes of one row whose grown outlines overlap count their common thin water once
    thin = _polys(shapely.union_all(thins, grid_size=grid)) if thins else shapely.MultiPolygon()
    for p in sorted(_parts(thin), key=lambda p: p.bounds):
        if p.area <= 0:
            continue
        edge = p.boundary
        shared = [(edge.intersection(g.buffer(grid)).length, -i) for i, g in enumerate(placed)]
        best = max(shared)
        if best[0] <= 0:
            unattached += 1
            continue
        add[-best[1]].append(p)
        m2 += p.area
        n += 1
    out = list(placed)
    for i, parts in sorted(add.items()):
        g = shapely.union_all([out[i], *parts], grid_size=grid)
        out[i] = shapely.orient_polygons(shapely.MultiPolygon(_parts(g)))
    bad = [f"band {bands[i]['k']}: {shapely.is_valid_reason(out[i])}" for i in sorted(add) if not out[i].is_valid]
    if bad or (add and not shapely.coverage_is_valid(np.asarray(out, dtype=object))):
        raise Refused("invalid_after_thin_fill", "; ".join(bad) or "the bands no longer meet edge to edge")
    return out, {"m2": m2, "parts": n, "unattached": unattached}


def colour_m(shallow_m: float, deep_m: Optional[float]) -> float:
    """The depth a band's colour stands for (metres, the map's step value): the middle of its two edges, or for the
    open band (no deep edge) its shallow edge, the deepest line. Rounded as the lines' depths are (0.1 mm)."""
    return round(shallow_m if deep_m is None else (shallow_m + deep_m) / 2, 4)


def _lake_of_part(part, lakes: Sequence[Tuple[str, int]], outlines: Mapping[int, object]) -> str:
    """The lake (of the row's `lakes`, in order) whose FWA outline holds the most of a placed band part; a part in no
    outline the nearest lake; a tie the earlier lake (the first is the chart's own). The lines' rule (`lake_of`)."""
    if len(lakes) == 1:
        return lakes[0][0]
    inside = [(part.intersection(outlines[w]).area, -k, item) for k, (item, w) in enumerate(lakes)]
    best = max(inside)
    if best[0] > 0:
        return best[2]
    return min((part.distance(outlines[w]), k, item) for k, (item, w) in enumerate(lakes))[2]


def place_bands(row: Mapping, contours, soundings, outlines: Mapping[int, object], to_metres) -> Tuple[List[dict], dict]:
    """One frozen row's bands PLACED (EPSG:3005, its `placings.place_row`), each part given to one lake of the row, as
    features {item, wbk, sheet, band, shallow_m, deep_m (None on the open band), open, colour_m, geom}; raises
    `Refused`. `to_metres(native, units)` is
    the lines' own conversion (`placed_contours.depth_m`), so a band edge and its line carry the same number."""
    import shapely
    from shapely.ops import unary_union
    from pipeline.bathymetry.placings import place_row
    bands, info = sheet_bands(contours, soundings)
    lakes = [(lk["item"], int(lk["wbk"].split(":")[1])) for lk in row["lakes"]]
    wbk = {item: w for item, w in lakes}
    warped = (row.get("placement") or {}).get("warp") is not None
    placed = []
    for b in bands:
        # (T1289, 484-row freeze) a WARPED placing bends the chart, and a placed polygon's straight edge is a chord of
        # the bent one: Dahl, French and Diana Lakes' long simplified edges (up to 821 m) crossed their neighbours' bent
        # edges and the bands came out self-intersecting. Every edge is first cut to `PLACE_SEGMENT_M` (the same points
        # from both bands sharing it, `_densify`), so each piece of edge follows the warp. A rigid placing needs none.
        g = _densify(b["geom"], PLACE_SEGMENT_M) if warped else b["geom"]
        placed.append(shapely.transform(g, lambda xy: place_row(xy, row)))
    bad = [f"band {b['k']}: {shapely.is_valid_reason(g)}" for b, g in zip(bands, placed) if not g.is_valid]
    if bad:
        raise Refused("invalid_after_placing", "; ".join(bad))
    placed = [shapely.orient_polygons(shapely.set_precision(g, 10 ** -ROUND)) for g in placed]
    bad = [f"band {b['k']}: {shapely.is_valid_reason(g)}" for b, g in zip(bands, placed) if not g.is_valid]
    if bad:
        raise Refused("invalid_after_rounding", "; ".join(bad))
    if not shapely.coverage_is_valid(np.asarray(placed, dtype=object)):
        raise Refused("bands_overlap_after_placing", "the placed bands no longer meet edge to edge")
    if warped:
        # the cut edges are simplified again as ONE coverage, now in place (a 10 m cut on 126 bent charts more than
        # doubled the bands' vertices: 5.3 M on the 484-row freeze), and checked again
        placed = list(shapely.coverage_simplify(np.asarray(placed, dtype=object), SIMPLIFY_M))
        placed = [shapely.orient_polygons(shapely.set_precision(g, 10 ** -ROUND)) for g in placed]
        bad = [f"band {b['k']}: {shapely.is_valid_reason(g)}" for b, g in zip(bands, placed) if not g.is_valid]
        if bad or not shapely.coverage_is_valid(np.asarray(placed, dtype=object)):
            raise Refused("invalid_after_simplifying", "; ".join(bad) or "the bands no longer meet edge to edge")
    placed, thin = _fill_thin_gaps(bands, placed, lakes, outlines)
    out = []
    for b, g in zip(bands, placed):
        mine: Dict[str, list] = defaultdict(list)
        for p in _parts(g):
            mine[_lake_of_part(p, lakes, outlines)].append(p)
        lo = to_metres(b["lo"], row["units"])
        hi = None if b["hi"] is None else to_metres(b["hi"], row["units"])
        for item in sorted(mine):
            out.append({"item": item, "wbk": f"wbk:{wbk[item]}", "sheet": row["sheet"], "band": b["k"],
                        "shallow_m": lo, "deep_m": hi, "open": b["open"],
                        "colour_m": colour_m(lo, hi), "geom": unary_union(mine[item])})
    # NO RIM (owner 2026-11-29 01:21: "The uncharted water thing does that risk making it have the gradient bands then
    # back to another color behind? I feel like this later should have no fill of original fwa lake shape maybe only a
    # dotted line for the fwa lake outline?"): nothing with a made-up depth is written. The FWA lake beside the chart
    # is the style's hatch, but for its THIN gaps, which join the band they touch (`_fill_thin_gaps`).
    info["densified_for_warp"] = warped
    info["thin_filled_m2"] = round(thin["m2"], 1)
    info["thin_filled_parts"] = thin["parts"]
    info["thin_unattached_parts"] = thin["unattached"]
    info["band_m2"] = round(sum(g.area for g in placed), 1)
    info["vertices"] = int(sum(shapely.get_num_coordinates(g) for g in placed))
    return out, info
