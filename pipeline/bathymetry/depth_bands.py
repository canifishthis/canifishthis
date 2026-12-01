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
     they share the most edge with (the wedges; never a deepest ring, `_deepest_rings`), the whole sheet
     simplified as one coverage (`SIMPLIFY_M`: shared edges move together, no slivers or gaps between bands), then
     placed by the row's placing like the lines.

Inside the DEEPEST line the chart says only "at least this deep": that band is `open`, its deep edge unknown (None).

THE COLOUR A BAND WEARS (`colour_m`, the one number the map steps on; T1289, the release chat 2026-11-29: "the colour
of a band comes from a value that is true for it"): an ordinary band's MIDDLE (a 0-3 m shore band is not "2-5 m"); the
open band's SHALLOW edge, the deepest line (never an invented deeper edge: Ghost Lake, 89 m deep, was painted 90-120).

A sheet that cannot be banded is REPORTED by id and reason and keeps its lines only (`REFUSE_*`); nothing is guessed.

RING ANALYSIS (T1296, owner 2026-11-30 on pictures: "Build it"). Every band edge is a level set of one surface, so
every line is already in a closed ring; the work was the defects of its inputs: (1) the joins (`ring_joins`) refuse a
join turning back, a self-lobe and a lens; (2) a flat region whose evidence disagrees is split by nearest evidence near
its gap or, past a short cut, takes its majority, and its free ends get conflict joins (`_flat_sides`,
`_conflict_joins`); (3) an OPEN-SHORE chart (its shore does not close, or leaves lines outside) is banded placed, its
water closed along the FWA outline and its bands cut to it (`place_bands`), the one exception to "no clip" above.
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
#: closed along its own two ends (`gap_chords`). 7 (T1296 RING ANALYSIS, owner 2026-11-30 on pictures: "Build it"): a
#: join turning back, closing a piece on itself or closing a thin lens is refused; a flat region whose evidence
#: disagrees is split in its gap or joined by a conflict join; an open-shore chart is closed along the FWA outline and
#: its bands cut to it (the five hand-placed charts are banded, nothing is on `EXPECTED_REFUSALS`); every ground-metre
#: constant of the joins (GAP_CLOSE_M included) is converted to sheet units per sheet (`metres_per_unit`). 8 (review of
#: the depth freeze, finding 2): the surface's own constants too (DENSIFY_M, MIN_PART_M2, SIMPLIFY_M, LONE_VERTEX_M,
#: PLACE_SEGMENT_M), so a chart is banded alike on the closed-shore path (sheet units) and the open-shore one (placed).
#: 9 (review of lanes R and B, finding 1): `metres_per_unit` scales by the hull of the chart's DEPTH LINES, never of
#: every arc (roads and streams placed through a warp far outside its fit put Champion Lake #3 at 0.43x its scale).
#: 10 (owner 2026-11-30, "Always keep the deepest ring"): `_absorb_small` never folds a part of the open band away, and
#: every level a chart prints with no band is named with the step that lost it (`levels_not_drawn`). 11 (review of the
#: fix lane, finding 1): an open band no part of which is HAIRLINE_M wide is folded away and named `hairline`. 12 (review
#: of the fix lane, finding 2): only the deepest RINGS are kept whatever their size (`_deepest_rings`), never every speck
#: of the open band
VERSION = 12
#: (GROUND metres since VERSION 7; sheet units before) the widest gap between two free ends of one depth line that
#: `gap_chords` closes (Trout Lake 00150501's 200 m line leaves 383 m where the chart printed its number). Ring analysis
#: (owner 2026-11-30, "Build it") was measured with 500 PLACED metres; a sheet's placing scales 0.095 to 12.4 m per unit
#: (review of #463), so the limit is GAP_CLOSE_M / `unit_m` sheet units
GAP_CLOSE_M = 500.0

# ---- RING ANALYSIS (T1296, owner 2026-11-30 on the ring pictures: "Build it (Recommended)"), the rule measured on all
# 498 sheets in the planning notes (T1296/diag-2026-11-30/ring/FINDINGS.txt, r_build.py). It ran in PLACED metres; the
# producer works in SHEET units, so every "_M" constant below is ground metres and is divided by the sheet's `unit_m`
# (ground metres per sheet unit: `metres_per_unit`, the square root of the placed-to-native area ratio of the chart's
# DEPTH LINES' hull since VERSION 9; 1 on the open-shore path, which bands the chart already placed). Shares and angles
# need no conversion.
#: (degrees) a join turning more than this at either end is refused: a closure continues its line, never folds back
#: (review of #463: 256 joins on 94 charts turned back, Slocan 2.7 % of its area moved band)
JOIN_MAX_TURN_DEG = 135.0
#: (ground m) an end's direction is taken over this much of its line, not its last segment (a short last segment points
#: anywhere) ...
END_DIRECTION_M = 30.0
#: ... and over at most this share of a short piece
END_DIRECTION_SHARE = 0.3
#: a join may close a piece onto itself only when its gap is at most this share of the piece's length (a self-lobe)
SELF_JOIN_MAX_SHARE = 0.15
#: (ground m) a join closing a ring thinner than this on average (2 area / perimeter) ...
LENS_WIDTH_M = 15.0
#: ... of which joins make more than this share is a LENS (two lines side by side, never a ring): refused, and its two
#: ends stay open for good (the surface closes them)
LENS_JOIN_SHARE = 0.25
#: (degrees) an end whose nearer join was refused (turning or self-lobe) re-pairs only this straight on (90 was too
#: strict: U-closures at an arm's head turn ~90)
REPAIR_MAX_TURN_DEG = 45.0
#: (ground m) a line end this close to the shore runs into it: never joined (the surface closes it along the shore)
SHORE_END_M = 1.0
#: (ground m) a flat region whose evidence disagrees (it leaks through a line's gap) is split by nearest evidence only
#: when the cut is at most this long ...
SPLIT_MAX_M = 300.0
#: ... and at most SPLIT_GAP_FACTOR x a nearest pairing of the free line ends it touches + SPLIT_SLACK_M (a leak goes
#: through a GAP); else the region takes one side, the majority of its evidence (the rule before VERSION 7)
SPLIT_GAP_FACTOR = 1.5
#: (ground m) see SPLIT_GAP_FACTOR
SPLIT_SLACK_M = 20.0
#: at most this many rounds of CONFLICT JOINS: the free ends a conflicted flat region touches are joined straight (the
#: turn and lens refusals, at most CONFLICT_MAX_TURN_DEG) and the sheet triangulated again
CONFLICT_ROUNDS = 4
#: (degrees) see CONFLICT_ROUNDS
CONFLICT_MAX_TURN_DEG = 135.0
#: (percent) a chart whose own shore does not close, or leaves more than this of its depth lines outside, is an OPEN
#: SHORE: its water is the faces of its shore arcs and the FWA outline holding a line or a sounding, with its own water
#: joined on, and its bands are cut to the outline (Albert Head's straight shore join; owner on the five hand-placed
#: charts: "Try to close shore and draw bands")
OPEN_SHORE_OUTSIDE_PCT = 0.5
#: (ground m) an open-shore face is water when more than this of the depth lines lies in it (or a sounding does)
OPEN_SHORE_FACE_LINE_M = 1.0
#: (ground m since VERSION 8; sheet units before, review of the depth freeze finding 2) every shore and depth line is
#: densified to this spacing (DENSIFY_M / `unit_m` sheet units) before it is triangulated, so the triangulation's edges
#: follow the lines (a longer spacing lets triangles cut across close lines)
DENSIFY_M = 10.0
#: a line stretch the triangulation does not follow is split at its middle and the set triangulated again, at most
#: this many times (the stretches still not followed are reported: `line_stretches_not_followed_pct`)
CONFORM_ROUNDS = 6
#: (m2) a triangle smaller than this is a degenerate one (three points of one straight stretch, on the hull) and no piece
MIN_TRIANGLE_M2 = 1e-6
#: (ground m; sheet units before VERSION 8) on a WARPED placing every band edge is cut to at most this (PLACE_SEGMENT_M /
#: `unit_m` sheet units) before it is placed, so it bends with the warp (the triangulation's own spacing, `DENSIFY_M`; a
#: chord this short is within a millimetre of the bent edge)
PLACE_SEGMENT_M = 10.0
#: (m) the FWA water beside a chart narrower than this (a morphological opening; the outline's SIMPLIFY_M growth counted)
#: and within this of the chart's water is a THIN GAP and joins the band it touches (owner 2026-11-29: "Fill thin gaps
#: (Recommended)"); wider uncharted water, and the rest of a narrow arm, is hatched by the style. A chart's own island
#: is never filled
THIN_GAP_M = 15.0
#: (percent of a lake's band area) a lake whose filled thin gaps exceed this is LISTED in the report (`thin_over_pct`)
THIN_REPORT_PCT = 5.0
#: (ground m2; sheet units2 before VERSION 8) a band part smaller than this (MIN_PART_M2 / `unit_m`**2 sheet units2) is
#: given to the neighbour band it shares the most edge with: the wedges a gap or a flat triangle leaves (about 14 m x
#: 14 m; at z15 a few pixels). Never a deepest RING (`_deepest_rings`; VERSION 10, 12, owner 2026-11-30: "Always keep the deepest
#: ring"; 7 charts lost their deepest band to it, Nicomen Lake's 16.6 m2 the smallest)
MIN_PART_M2 = 200.0
#: (ground m; sheet units before VERSION 8) the coverage simplification (`shapely.coverage_simplify`) of a sheet's bands
#: (SIMPLIFY_M / `unit_m` sheet units; again in placed metres after a warp): about one z15 pixel at B.C.'s latitude,
#: below anything z10-z14 can draw. `_fill_thin_gaps` grows the FWA outline by the same ground metres, so a band edge
#: simplified off the chart's shore is still reached
SIMPLIFY_M = 2.0
#: output coordinates (EPSG:3005 metres) rounded to this many decimals
ROUND = 2
#: THE SHEETS WHOSE BANDS MAY BE REFUSED, as (sheet, reason) pairs: curated, EMPTY today (Boy Lake, the one sheet the
#: 484-row freeze refused, is held out of the freeze on the owner's word). Any other refusal, and every error, fails the
#: producer (`placed_contours.bands_failed`; the release chat 2026-11-29). In the policy digest: adding one remakes the set
EXPECTED_REFUSALS: Tuple[Tuple[str, str], ...] = ()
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
            "HAIRLINE_M": HAIRLINE_M,
            "ROUND": ROUND, "REFUSE_OUTSIDE_PCT": REFUSE_OUTSIDE_PCT, "REFUSE_COVER_PCT": REFUSE_COVER_PCT,
            "REFUSE_UNDECIDED_PCT": REFUSE_UNDECIDED_PCT,
            "JOIN_MAX_TURN_DEG": JOIN_MAX_TURN_DEG, "END_DIRECTION_M": END_DIRECTION_M,
            "END_DIRECTION_SHARE": END_DIRECTION_SHARE, "SELF_JOIN_MAX_SHARE": SELF_JOIN_MAX_SHARE,
            "LENS_WIDTH_M": LENS_WIDTH_M, "LENS_JOIN_SHARE": LENS_JOIN_SHARE,
            "REPAIR_MAX_TURN_DEG": REPAIR_MAX_TURN_DEG,
            "SHORE_END_M": SHORE_END_M, "SPLIT_MAX_M": SPLIT_MAX_M, "SPLIT_GAP_FACTOR": SPLIT_GAP_FACTOR,
            "SPLIT_SLACK_M": SPLIT_SLACK_M, "CONFLICT_ROUNDS": CONFLICT_ROUNDS,
            "CONFLICT_MAX_TURN_DEG": CONFLICT_MAX_TURN_DEG, "OPEN_SHORE_OUTSIDE_PCT": OPEN_SHORE_OUTSIDE_PCT,
            "OPEN_SHORE_FACE_LINE_M": OPEN_SHORE_FACE_LINE_M}


class Refused(Exception):
    """A sheet that cannot be banded: `reason` is one word, `detail` the numbers."""

    def __init__(self, reason: str, detail: str = ""):
        super().__init__(f"{reason}: {detail}" if detail else reason)
        self.reason, self.detail = reason, detail


def _turn(u: Sequence[float], w: Sequence[float]) -> float:
    """The angle (degrees, 0-180) between an end's outward direction `u` and a join's direction `w`."""
    c = (u[0] * w[0] + u[1] * w[1]) / ((math.hypot(*u) * math.hypot(*w)) or 1)
    return math.degrees(math.acos(max(-1.0, min(1.0, c))))


class _RingGuard:
    """(T1296 ring analysis) Per level, which pieces the joins have tied together. A join between two pieces already
    tied (or a piece's own two ends) CLOSES A RING; the ring is built and the join refused when every face it closes is
    thinner than `lens_width` on average (2 area / perimeter) AND joins make more than LENS_JOIN_SHARE of it: a lens of
    two lines side by side, never a real ring (a real narrow ring nearly closed by its own line, Kwai's trench, stays).
    State is this object's own; one per sheet."""

    def __init__(self, pieces: Mapping[float, list], lens_width: float):
        self.pieces = pieces
        self.lens_width = lens_width
        self.parent: Dict[Tuple[float, int], Tuple[float, int]] = {}
        self.geoms: Dict[Tuple[float, int], list] = defaultdict(list)       # root -> [pieces and joins]
        self.joins: Dict[Tuple[float, int], list] = defaultdict(list)       # root -> [joins]

    def _find(self, k):
        self.parent.setdefault(k, k)
        while self.parent[k] != k:
            self.parent[k] = self.parent[self.parent[k]]
            k = self.parent[k]
        return k

    def _node(self, v: float, pi: int):
        k = (v, pi)
        if k not in self.parent:
            self.parent[k] = k
            self.geoms[k] = [self.pieces[v][pi]]
        return self._find(k)

    def thin_ring(self, v: float, pa: int, pb: int, ch) -> bool:
        import shapely
        from shapely.ops import polygonize, substring, unary_union
        ra, rb = self._node(v, pa), self._node(v, pb)
        if ra != rb:
            return False
        core = substring(ch, 0.01, ch.length - 0.01)
        faces = [f for f in polygonize(unary_union(self.geoms[ra] + [ch])) if f.boundary.buffer(0.05).contains(core)]
        if not faces:
            return False
        joins = unary_union(self.joins[ra] + [ch])
        return all(2 * f.area / f.length < self.lens_width
                   and shapely.intersection(joins, f.boundary.buffer(0.05)).length > LENS_JOIN_SHARE * f.length
                   for f in faces)

    def add(self, v: float, pa: int, pb: int, ch) -> None:
        ra, rb = self._node(v, pa), self._node(v, pb)
        if ra != rb:
            self.parent[rb] = ra
            self.geoms[ra] += self.geoms.pop(rb)
            self.joins[ra] += self.joins.pop(rb, [])
        self.geoms[ra].append(ch)
        self.joins[ra].append(ch)


class Joins:
    """(T1296 ring analysis) One sheet's line joins and the state the flat-triangle rule and the conflict joins read,
    passed explicitly (no module state). Coordinates are the sheet's (ends rounded to 0.01 as the vertices are);
    `unit_m` is ground metres per sheet unit."""

    def __init__(self, unit_m: float):
        self.unit_m = unit_m
        self.chords: List[Tuple[float, Tuple[Tuple[float, float], Tuple[float, float]]]] = []   # the greedy joins
        self.added: List[Tuple[float, Tuple[Tuple[float, float], Tuple[float, float]]]] = []    # the conflict joins
        self.free: set = set()          # ends no join uses, off the shore, not retired
        self.retired: set = set()       # the two ends of every refused lens: left open for good
        self.end_dir: Dict[Tuple[float, Tuple[float, float]], Tuple[float, float]] = {}
        self.piece_of: Dict[Tuple[float, Tuple[float, float]], Tuple[int, float]] = {}
        self.pieces: Dict[float, list] = {}
        self.refused = {"turning": 0, "self": 0, "lens": 0}
        self.guard: Optional[_RingGuard] = None
        self.lines = None               # every piece and the shore, prepared
        self.inside = None              # the water grown by 1 cm, prepared

    def all(self):
        return sorted(self.chords + self.added)


def ring_joins(deep_arcs: Sequence[Tuple[float, Sequence]], water, unit_m: float = 1.0) -> Joins:
    """(T1296 H, ring analysis) THE GAPS A LINE LEAVES, CLOSED BY THE LINE'S OWN ENDS. A depth line broken where the
    chart printed its number leaves two free ends; a shallower line's vertex inside the gap (Trout Lake 00150501) let
    one triangle span the deep water and paint a wedge (owner 2026-11-30: "fix it by using the data better"), so the
    chord between the two ends is laid down as a stretch of the line itself, at its level. Per level, every pair of FREE
    ends (an end no other piece of that level shares, not within SHORE_END_M of the shore) at most GAP_CLOSE_M apart,
    shortest first (ties: the ends' order), is closed when both ends are still free and its chord lies in the water and
    touches no line of any level, no shore and no chord already laid, but at its own two ends.

    Ring analysis (owner 2026-11-30, "Build it") refuses three joins: one turning more than JOIN_MAX_TURN_DEG at either
    end (direction over END_DIRECTION_M of its line); one closing a piece on itself beyond SELF_JOIN_MAX_SHARE of its
    length; one closing a LENS (`_RingGuard`), whose two ends then stay open for good. An end whose nearer join was
    refused for turning or a self-lobe re-pairs only within REPAIR_MAX_TURN_DEG. Deterministic: levels, ends and pairs
    sorted."""
    import shapely
    from shapely.geometry import LineString, Point
    from shapely.ops import linemerge, substring
    J = Joins(unit_m)
    by: Dict[float, list] = defaultdict(list)
    for v, p in deep_arcs:
        # rounded as `sheet_bands` keys its vertices (Python's round, not numpy's: np.round put 1 cm of Tuya's ends
        # off their own vertex, so a join met its line 1 cm short and the surface leaked through the 1 cm gap)
        by[v].append(LineString([(round(float(x), 2), round(float(y), 2)) for x, y in p]))
    shore = shapely.boundary(water)
    near_shore = SHORE_END_M / unit_m
    back_m = END_DIRECTION_M / unit_m
    free_by: Dict[float, List[Tuple[float, float]]] = {}
    for v in sorted(by):
        m = linemerge(by[v]) if len(by[v]) > 1 else by[v][0]
        pieces = list(m.geoms) if hasattr(m, "geoms") else [m]
        J.pieces[v] = pieces
        raw = []
        for pi, g in enumerate(pieces):
            if g.is_closed or g.length <= 0:
                continue
            back = min(back_m, END_DIRECTION_SHARE * g.length)
            for e, q in ((g.coords[0], g.interpolate(back)), (g.coords[-1], g.interpolate(g.length - back))):
                raw.append(((round(e[0], 2), round(e[1], 2)), pi, g.length, (e[0] - q.x, e[1] - q.y)))
        count: Dict[Tuple[float, float], int] = defaultdict(int)
        for xy, *_r in raw:
            count[xy] += 1
        ends = []
        for xy, pi, length, d in raw:
            if count[xy] != 1:
                continue
            J.piece_of[(v, xy)] = (pi, length)
            J.end_dir[(v, xy)] = d
            if Point(xy).distance(shore) > near_shore:
                ends.append(xy)
        free_by[v] = sorted(ends)
    J.guard = _RingGuard(J.pieces, LENS_WIDTH_M / unit_m)
    J.lines = shapely.union_all([g for v in sorted(J.pieces) for g in J.pieces[v]] + [shore])
    J.inside = shapely.buffer(water, 0.01)
    shapely.prepare(J.lines)
    shapely.prepare(J.inside)
    gap = GAP_CLOSE_M / unit_m
    laid: List = []
    for v in sorted(free_by):
        E = free_by[v]
        if len(E) < 2:
            continue
        P = np.asarray(E, float)
        D = np.hypot(P[:, None, 0] - P[None, :, 0], P[:, None, 1] - P[None, :, 1])
        ii, jj = np.nonzero(np.triu(D <= gap, 1))
        used, bumped = set(), set()
        for d, i, j in sorted(zip(D[ii, jj].tolist(), ii.tolist(), jj.tolist())):
            if i in used or j in used or d <= 0.05:
                continue
            a, b = E[i], E[j]
            ch = LineString([a, b])
            if not J.inside.contains(ch):
                continue
            core = substring(ch, 0.01, d - 0.01)
            if J.lines.intersects(core) or any(core.intersects(c) for c in laid):
                continue
            tmax = max(_turn(J.end_dir[(v, a)], (b[0] - a[0], b[1] - a[1])),
                       _turn(J.end_dir[(v, b)], (a[0] - b[0], a[1] - b[1])))
            if (i in bumped or j in bumped) and tmax > REPAIR_MAX_TURN_DEG:
                continue                 # an end whose nearer join was refused re-pairs only straight on
            if tmax > JOIN_MAX_TURN_DEG:
                bumped |= {i, j}
                J.refused["turning"] += 1
                continue
            pa, pb = J.piece_of[(v, a)], J.piece_of[(v, b)]
            if J.guard.thin_ring(v, pa[0], pb[0], ch):
                J.refused["lens"] += 1
                used |= {i, j}           # a lens says these pieces are no ring: their ends stay open
                J.retired.update((a, b))
                continue
            if pa[0] == pb[0] and d > SELF_JOIN_MAX_SHARE * pa[1]:
                bumped |= {i, j}
                J.refused["self"] += 1
                continue
            used |= {i, j}
            laid.append(ch)
            J.chords.append((v, (a, b)))
            J.guard.add(v, pa[0], pb[0], ch)
    J.free = {e for v in free_by for e in free_by[v]} - {p for _v, ab in J.chords for p in ab} - J.retired
    return J


def gap_chords(deep_arcs: Sequence[Tuple[float, Sequence]], water, unit_m: float = 1.0) -> List[
        Tuple[float, Tuple[Tuple[float, float], Tuple[float, float]]]]:
    """The greedy joins of `ring_joins` alone: [(level, (end, end))], sorted as laid."""
    return ring_joins(deep_arcs, water, unit_m).chords


def _conflict_joins(J: Joins, conflicts: Sequence[Tuple[float, Sequence[Tuple[float, float]]]]) -> list:
    """(T1296 ring analysis) THE CONFLICT JOINS: per conflicted flat region (it touches both sides of its line, so it
    leaks through a gap), its still-free ends paired shortest first and joined straight when the join lies in the water,
    touches no line, shore or join, turns at most CONFLICT_MAX_TURN_DEG at either end and closes no lens. Returns the
    new joins (not yet in `J`)."""
    import shapely
    from shapely.geometry import LineString
    from shapely.ops import substring
    laid = shapely.union_all([LineString(ab) for _v, ab in J.all()]) if J.all() else None
    new: list = []
    for v, ends in conflicts:
        ends = [e for e in ends if e in J.free]
        pairs = sorted((math.dist(a, b), a, b) for i, a in enumerate(ends) for b in ends[i + 1:])
        taken = set()
        for d, a, b in pairs:
            if a in taken or b in taken or d <= 0.05:
                continue
            ch = LineString([a, b])
            core = substring(ch, 0.01, d - 0.01)
            if not J.inside.contains(ch) or J.lines.intersects(core) or (laid is not None and laid.intersects(core)):
                continue
            if any(core.intersects(LineString(x)) for _w, x in new):
                continue
            da, db = J.end_dir.get((v, a)), J.end_dir.get((v, b))
            if da and db and max(_turn(da, (b[0] - a[0], b[1] - a[1])),
                                 _turn(db, (a[0] - b[0], a[1] - b[1]))) > CONFLICT_MAX_TURN_DEG:
                continue
            pa, pb = J.piece_of.get((v, a)), J.piece_of.get((v, b))
            if pa and pb and J.guard.thin_ring(v, pa[0], pb[0], ch):
                continue
            if pa and pb:
                J.guard.add(v, pa[0], pb[0], ch)
            taken |= {a, b}
            new.append((v, (a, b)))
    return new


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


class FlatEnds:
    """(T1296 ring analysis) What the flat-triangle rule reads of the joins (the free and retired line ends, rounded
    0.01, and the sheet's `unit_m`) and what it hands back: the conflicted regions' free ends (`conflicts`: [(level
    index, sorted ends)]) and its counts. Passed explicitly, one per triangulation."""

    def __init__(self, free=(), retired=(), unit_m: float = 1.0):
        self.free = set(free)
        self.retired = set(retired)
        self.unit_m = unit_m
        self.conflicts: List[Tuple[int, List[Tuple[float, float]]]] = []
        self.split_regions = 0
        self.long_splits = 0


def _flat_sides(simp, nb, lv, flat, cons, P, ends: Optional[FlatEnds] = None):
    """The side of every flat triangle (-1: the band above its level, +1: the band below), from its neighbours.

    Evidence on edge j of flat triangle t (level L): a non-flat neighbour u says sign(depth of u's far corner - L);
    through a FREE edge the flat triangle is on that side, through a stretch of a depth line (`cons`) on the other.
    Flat triangles joined by free edges are one region. (T1296 ring analysis, owner 2026-11-30 "Build it") A region
    whose evidence AGREES takes that side. One whose evidence DISAGREES leaks through a line's gap: each triangle takes
    the side of the NEAREST evidence (Dijkstra over the region's free edges, centroid distance), so the split falls in
    the gap; but only when the region touches at least two free (or retired) line ends and the cut is at most
    min(SPLIT_MAX_M, SPLIT_GAP_FACTOR x a nearest pairing of those ends' gaps + SPLIT_SLACK_M): else the whole region
    takes the majority of its evidence (weighted by edge length; the rule before VERSION 7). A conflicted region's free
    ends are handed back in `ends.conflicts` for the conflict joins. A region with no evidence takes the side opposite
    its neighbour across the line (nesting); a region nothing reaches is undecided (reported, never guessed). With no
    `ends` no region touches a free end, so a conflicted region takes its majority.
    Returns (side per flat triangle, per-edge evidence (n, 3) in {-1, 0, +1}, undecided mask)."""
    import heapq
    ends = FlatEnds() if ends is None else ends
    n = len(simp)
    parent = np.arange(n)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def key(v):
        return (round(float(P[v][0]), 2), round(float(P[v][1]), 2))

    direct = np.zeros((n, 3), dtype=np.int8)
    weight = np.zeros((n, 3))
    links = []                                  # (t, u): flat triangles on opposite sides of a line
    free_nb: Dict[int, List[int]] = defaultdict(list)       # flat t -> flat neighbours across a free edge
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
                    links.append((int(t), int(u)))
                else:
                    free_nb[int(t)].append(int(u))
                    ra, rb = find(t), find(u)
                    if ra != rb:
                        parent[max(ra, rb)] = min(ra, rb)
                continue
            far = [v for v in simp[u] if v != a and v != b][0]
            s = 1 if lv[far] > L else -1
            direct[t, j] = -s if on_line else s
            weight[t, j] = math.hypot(*(P[a] - P[b]))
    roots = np.array([find(t) for t in range(n)])
    own = (direct * weight).sum(axis=1)
    cen = P[simp].mean(axis=1)
    regions: Dict[int, List[int]] = defaultdict(list)
    for t in np.flatnonzero(flat):
        regions[int(roots[t])].append(int(t))
    split_max = SPLIT_MAX_M / ends.unit_m
    slack = SPLIT_SLACK_M / ends.unit_m
    side = np.zeros(n, dtype=np.int8)
    for r in sorted(regions):
        ts = regions[r]
        pos = any(own[t] > 0 for t in ts)
        neg = any(own[t] < 0 for t in ts)
        if pos and not neg:
            side[ts] = 1
        elif neg and not pos:
            side[ts] = -1
        elif pos and neg:
            ends.split_regions += 1
            vs = sorted({int(v) for t in ts for v in simp[t]})
            ce = sorted({key(v) for v in vs if key(v) in ends.free})
            if ce:
                ends.conflicts.append((int(lv[simp[ts[0], 0]]), ce))
            dist: Dict[int, float] = {}
            heap = [(0.0, t, 1 if own[t] > 0 else -1) for t in ts if own[t] != 0]
            heapq.heapify(heap)
            while heap:
                d, t, s = heapq.heappop(heap)
                if t in dist:
                    continue
                dist[t] = d
                side[t] = s
                for u in free_nb[t]:
                    if u not in dist:
                        heapq.heappush(heap, (d + float(np.hypot(*(cen[t] - cen[u]))), u, s))
            cut = 0.0
            for t in ts:
                for j in range(3):
                    u = int(nb[t, j])
                    if u > t and u in dist and side[u] != side[t] and flat[u] and roots[u] == roots[t]:
                        a, b = simp[t, (j + 1) % 3], simp[t, (j + 2) % 3]
                        cut += math.hypot(*(P[a] - P[b]))
            # a leak goes through a GAP: the region must touch free line ends, and the cut is no longer than about
            # those gaps (a nearest pairing of its free ends); else no split
            fe = sorted({key(v) for v in vs if key(v) in ends.free or key(v) in ends.retired})
            gaps, left = 0.0, list(fe)
            while len(left) >= 2:
                d, i, j = min((math.dist(left[i], left[j]), i, j) for i in range(len(left))
                              for j in range(i + 1, len(left)))
                gaps += d
                left = [x for m, x in enumerate(left) if m not in (i, j)]
            if len(fe) < 2 or cut > min(split_max, SPLIT_GAP_FACTOR * gaps + slack):
                side[ts] = 1 if sum(own[t] for t in ts) > 0 else -1
                ends.long_splits += 1
    # regions with no evidence of their own: opposite the triangle across the line (repeat until nothing changes)
    changed = True
    while changed:
        changed = False
        for t, u in links:
            for a, b in ((t, u), (u, t)):
                if side[a] != 0 and side[b] == 0:
                    side[regions[int(roots[b])]] = -side[a]
                    changed = True
    undecided = flat & (side == 0)
    return side, direct, undecided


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


def _absorb_small(bands: Dict[int, object], min_part: float = MIN_PART_M2, keep=None,
                  fold: Optional[int] = None) -> Tuple[Dict[int, object], int, float]:
    """Every band part under `min_part` (MIN_PART_M2 in the bands' own units2), and every part of band `fold`, given to
    the neighbour band it shares the most edge with (a part touching no other band stays). Never a part `keep(k, part)`
    holds: the deepest RINGS (`_deepest_rings`; owner 2026-11-30: "Always keep the deepest ring"; Croteau's 61 m2 was
    folded into the band round it and the lake's deepest stated water was not drawn). Returns (bands, parts moved, their
    area)."""
    import shapely
    from shapely.ops import unary_union
    parts = [(k, p) for k in sorted(bands) for p in _parts(bands[k])]
    geoms = np.array([p for _k, p in parts], dtype=object)
    tree = shapely.STRtree(geoms)
    kept: Dict[int, list] = defaultdict(list)
    moved, moved_area = 0, 0.0
    for i, (k, p) in enumerate(parts):
        if k != fold and (p.area >= min_part or (keep is not None and keep(k, p))):
            kept[k].append(p)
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
            kept[k].append(p)
            continue
        kept[best[1]].append(p)
        moved += 1
        moved_area += p.area
    out = {k: unary_union(v) for k, v in sorted(kept.items()) if v}
    return out, moved, moved_area


#: (ground m) an open (deepest) band no part of which is this wide (a part survives an inward buffer of half of it) is
#: drawn by no zoom: it is folded into the band round it and listed as not drawn (`levels_not_drawn`, why `hairline`).
#: Hobson Lake 00293101's 169 m band was three slivers 7 to 13 cm wide; the next thinnest open band, Nicomen 00158201's,
#: is 1.5 m wide and stays (review of the fix lane, finding 1)
HAIRLINE_M = 1.0


def _deepest_rings(band, deep_arcs, joins, level: float, min_part: float) -> set:
    """(Review of the fix lane, finding 2) The parts of the open band `band` that `_absorb_small` never folds, by their
    WKB: each part inside a RING the deepest level's own lines (and their joins) close, "the deepest ring" of the owner's
    ruling; when no part is in one and none reaches `min_part`, the largest part (a ring the shore closes). Any other
    small part of the band (a speck the triangulation leaves beside a line: Wedge Lake 00163601's 4 mm part 21.7 m from
    every 9 m line) folds as any band's does."""
    import shapely
    from shapely.geometry import LineString
    if band is None:
        return set()
    parts = _parts(band)
    lines = [LineString([(round(float(x), 2), round(float(y), 2)) for x, y in p]) for v, p in deep_arcs if v == level]
    lines += [LineString(ab) for v, ab in joins if v == level]
    faces = (shapely.union_all(shapely.get_parts(shapely.polygonize(shapely.get_parts(shapely.node(
        shapely.union_all(lines)))))) if lines else None)
    ringed = [p for p in parts if faces is not None and not faces.is_empty and faces.contains(p.representative_point())]
    if not ringed and all(p.area < min_part for p in parts):
        ringed = [max(parts, key=lambda p: (p.area, p.bounds))]
    return {p.wkb for p in ringed}


def _wider_than(part, width: float) -> bool:
    """Whether some of `part` is wider than `width` (it survives an inward buffer of half of it)."""
    import shapely
    return not shapely.buffer(part, -width / 2).is_empty


#: (T1296) (ground m; sheet units before VERSION 8) a vertex only ONE band has, lying within this (LONE_VERTEX_M /
#: `unit_m` sheet units) of the straight line between its two neighbours, is dropped: the output's own rounding after
#: placing (`ROUND`, 1 cm), so the shape moves by less than the rounding moves it anyway
LONE_VERTEX_M = 0.01


def _drop_lone_straight_vertices(bands: Dict[int, object], tol: float = LONE_VERTEX_M) -> Tuple[Dict[int, object], int]:
    """(T1296, Mayer Lake 00183701) A vertex ONE band has, within `LONE_VERTEX_M` of the straight line between its two
    neighbours (`tol`: LONE_VERTEX_M in the bands' own units), is dropped. Where a band's edge runs beside its neighbour's straight edge with a point only it has (a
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
            if seen[v] == 1 and off <= tol and inside:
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


def _open_shore_water(contours, soundings, deep_arcs, outline):
    """(T1296 ring analysis) An OPEN-SHORE chart's water, in placed metres: the faces of its own shore arcs and the FWA
    `outline` that hold more than OPEN_SHORE_FACE_LINE_M of its depth lines or a sounding (an island holding neither
    stays a hole). None when no face does."""
    import shapely
    from shapely.geometry import LineString, Point
    from pipeline.bathymetry import place
    shore = [LineString(p) for cv, fc, p in contours if place._is_shore(fc) and len(p) >= 2]
    deep = shapely.union_all([LineString(p) for _v, p in deep_arcs])
    faces = list(shapely.get_parts(shapely.polygonize(
        list(shapely.get_parts(shapely.union_all(shore + [shapely.boundary(outline)]))))))
    keep = {i for i, f in enumerate(faces) if shapely.intersection(f, deep).length > OPEN_SHORE_FACE_LINE_M}
    probes = [Point(x, y) for x, y, d in soundings if d not in (None, 0)]
    if probes and faces:
        tree = shapely.STRtree(faces)
        for q in probes:
            keep |= {int(i) for i in tree.query(q, predicate="within")}
    if not keep:
        return None
    return shapely.union_all([faces[i] for i in sorted(keep)])


def sheet_bands(contours, soundings=(), *, unit_m: float = 1.0, outline=None) -> Tuple[List[dict], dict]:
    """One sheet's bands in SHEET coordinates: ([{k, lo, hi, open, geom}], info). lo / hi are NATIVE depths (the
    sheet's unit). `unit_m` is ground metres per sheet unit (`metres_per_unit`): the ring analysis' ground-metre
    constants are divided by it. Raises `Refused` with the reason when the sheet cannot be banded.

    `outline` given (an OPEN-SHORE chart, `place_bands`): the contours are PLACED (unit_m 1) and `outline` is the row's
    FWA water; the water is `_open_shore_water` with the chart's own water (if any) joined on, and the bands are cut to
    the outline. Without it a chart whose shore does not close is `no_shore_ring`, and one whose shore leaves more than
    OPEN_SHORE_OUTSIDE_PCT of its depth lines outside is `lines_outside_shore`."""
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
    own = None
    for gap in GAPS:                    # the placer's own passes: the shore it fitted is the shore banded
        own, shore_info = place.shore_report(contours, soundings, max_gap=gap)
        if own is not None and own.area > 0:
            break
        own = None
    if outline is None:
        if own is None:
            raise Refused("no_shore_ring",
                          f"the shore arcs do not close into a ring (inlet gaps joined up to {gap:g} m)")
        out_pct = float(shore_info.get("depth_lines_outside_shore_pct") or 0.0)
        # measured with no tolerance, as the ring analysis chose its water (Albert Head: 1.5 % outside, 0 % within the
        # placer's INSIDE_TOL_M)
        strict = 100 * (place.outside_share(place.depth_lines(contours), own, 0.0) or 0.0)
        if strict > OPEN_SHORE_OUTSIDE_PCT:
            raise Refused("lines_outside_shore", f"{strict:.2f} % of the depth lines lie outside the chart's own shore")
        water = own
        how = "chart shore"
        outline_out_pct = None
    else:
        water = _open_shore_water(contours, soundings, deep_arcs, outline)
        if water is None:
            raise Refused("no_shore_ring", "no face of the shore arcs and the FWA outline holds a depth line")
        if own is not None:
            water = shapely.union_all([water, own])
        water = _polys(water)
        # the lines outside this water are refused past REFUSE_OUTSIDE_PCT as on any chart; the lines outside the
        # OUTLINE the bands are cut to lie on land beside the bands: counted in `lines_outside_outline_pct`, never
        # hidden (Johnston and Bear: about 5 %)
        lines = place.depth_lines(contours)
        out_pct = round(100 * (place.outside_share(lines, water, place.INSIDE_TOL_M) or 0.0), 2)
        if out_pct > REFUSE_OUTSIDE_PCT:
            raise Refused("lines_outside_shore", f"{out_pct} % of the depth lines lie outside the shore closed along "
                                                 "the FWA outline")
        outline_out_pct = round(100 * (place.outside_share(lines, outline, place.INSIDE_TOL_M) or 0.0), 2)
        shore_info = {"flags": ["open_shore"]}
        how = "open shore" + (" + the chart's own water" if own is not None else "")
    levels = sorted({v for v, _p in deep_arcs})
    step = interval_of(levels)
    B = [0.0] + levels + [levels[-1] + step]          # band k: B[k]..B[k+1]; the last one is open
    level_ix = {v: i + 1 for i, v in enumerate(levels)}
    J = ring_joins(deep_arcs, water, unit_m)
    water_area = water.area
    # (VERSION 8, review of the depth freeze finding 2) the surface's ground-metre constants in this sheet's units, as
    # the joins' are: the closed-shore path (sheet units) and the open-shore one (placed, unit_m 1) agree
    densify = DENSIFY_M / unit_m
    min_part = MIN_PART_M2 / unit_m ** 2

    def surface(chords):
        """the shore at 0, every line and join at its level, triangulated (conforming) and the flat sides decided"""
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
            add_line(shapely.segmentize(LineString(ring.coords), densify).coords, 0)
        for v, p in sorted(deep_arcs, key=lambda a: (a[0], a[1][0], a[1][-1], len(a[1]))):
            add_line(shapely.segmentize(LineString(p), densify).coords, level_ix[v])
        for v, (a, b) in chords:                   # (T1296 H) each gap closed along its line's own two ends
            add_line(shapely.segmentize(LineString([a, b]), densify).coords, level_ix[v])
        # a constraint is a stretch of ONE line: both ends on its level (a vertex shared with a shallower line is not)
        cons = sorted((a, b) for a, b in cons if lvl[a] == lvl[b])
        cons_m = sum(math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) for a, b in cons)
        # CONFORMING: a stretch of a line the triangulation does not follow is split at its middle (a new vertex on
        # the line, at its level) and the whole set triangulated again, up to CONFORM_ROUNDS times; what is left is
        # reported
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
        # every triangle is wholly in the water or wholly out of it (the shore's rings are constraints): its centre
        # says (a flat-as-a-line triangle, three points of one straight stretch on the hull, has no inside)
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
        fe = FlatEnds(J.free, J.retired, unit_m)
        side, _direct, undecided = _flat_sides(simp, nbw, lv, flat, cons, P, ends=fe)
        undecided &= mn > 0         # a flat triangle on the shore's level is the shallowest band's: nothing to decide
        return dict(P=P, lv=lv, simp=simp, inwater=inwater, area2=area2, L3=L3, mn=mn, mx=mx, flat=flat, side=side,
                    undecided=undecided, fe=fe, conflicts=conflicts, missing_m=missing_m, cons_m=cons_m, rounds=rounds)

    # (T1296 ring analysis) up to CONFLICT_ROUNDS times: a flat region that leaks through a gap hands back its free
    # ends; they are joined straight (`_conflict_joins`) and the sheet triangulated again
    conflict_rounds = 0
    while True:
        S = surface(J.all())
        if not S["fe"].conflicts or conflict_rounds == CONFLICT_ROUNDS:
            break
        new = _conflict_joins(J, [(levels[L - 1], ce) for L, ce in S["fe"].conflicts])
        if not new:
            break
        J.added += new
        J.free -= {p for _v, ab in new for p in ab}
        conflict_rounds += 1
    P, lv, simp, inwater, area2, L3 = S["P"], S["lv"], S["simp"], S["inwater"], S["area2"], S["L3"]
    mn, mx, flat, side, undecided = S["mn"], S["mx"], S["flat"], S["side"], S["undecided"]
    conflicts, missing_m, cons_m, rounds = S["conflicts"], S["missing_m"], S["cons_m"], S["rounds"]
    chords = J.chords
    area = 0.5 * np.abs(area2)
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
    deepest = len(B) - 2                                          # the open band, inside the deepest line
    # (owner 2026-11-30, "Always keep the deepest ring") a level the chart prints and the bands do not draw is never
    # silent: each band lost at a step below is named with that step (`levels_not_drawn`)
    lost: Dict[int, str] = {k: "no_water_beyond_the_line" for k in range(len(B) - 1) if k not in bands}
    tiny_before = sum(1 for g in bands.values() for p in _parts(g) if p.area < min_part)
    rings = _deepest_rings(bands.get(deepest), deep_arcs, J.all(), levels[-1], min_part)
    bands, moved, moved_area = _absorb_small(bands, min_part, keep=lambda k, p: k == deepest and p.wkb in rings)
    lost.update({k: "small_parts_moved" for k in range(len(B) - 1) if k not in bands and k not in lost})
    if deepest in bands and not any(_wider_than(p, HAIRLINE_M / unit_m) for p in _parts(bands[deepest])):
        # (review of the fix lane, finding 1) an open band no part of which is HAIRLINE_M wide is drawn by no zoom
        # (Hobson Lake 00293101: its 169 m level one open line, the band three slivers 7 to 13 cm wide): folded into the
        # band round it and NAMED as not drawn, never claimed drawn
        bands, m, a = _absorb_small(bands, 0.0, fold=deepest)
        moved, moved_area = moved + m, moved_area + a
        if deepest not in bands:
            lost[deepest] = "hairline"
    ks = sorted(bands)
    simple = shapely.coverage_simplify(np.asarray([bands[k] for k in ks], dtype=object), SIMPLIFY_M / unit_m)
    bands = {k: g for k, g in zip(ks, simple) if not g.is_empty and g.area > 0}
    lost.update({k: "simplified_away" for k in range(len(B) - 1) if k not in bands and k not in lost})
    bands, lone = _drop_lone_straight_vertices(bands, LONE_VERTEX_M / unit_m)
    covered = sum(g.area for g in bands.values())
    cover_pct = 100 * covered / water_area
    if cover_pct < REFUSE_COVER_PCT:
        raise Refused("low_cover", f"the bands cover {cover_pct:.2f} % of the chart's water")
    if outline is not None:
        # (T1296 ring analysis) an open-shore chart's bands are cut to the FWA outline: a straight join of the chart's
        # shore never pokes past it (Albert Head's wedge). On the output grid, so two bands' cuts meet to the bit
        cut_bands = {k: _polys(shapely.intersection(g, outline, grid_size=10 ** -ROUND)) for k, g in bands.items()}
        # what the cut takes is COUNTED, never dropped in silence (W46; review of the depth freeze finding 6): the band
        # area beyond the outline, and every band wholly outside it (its depth step then has no fill on this chart)
        outside = {"m2": round(sum(g.area for g in bands.values()) - sum(g.area for g in cut_bands.values()), 1),
                   "bands_dropped": [B[k] for k, g in sorted(cut_bands.items()) if g.is_empty or g.area <= 0]}
        bands = {k: g for k, g in cut_bands.items() if not g.is_empty and g.area > 0}
        lost.update({k: "outside_the_fwa_outline" for k in range(len(B) - 1) if k not in bands and k not in lost})
    else:
        outside = None
    tiny_after = sum(1 for g in bands.values() for p in _parts(g) if p.area < min_part)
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
            "small_parts": tiny_before, "small_parts_moved": moved,
            "small_moved_m2": round(moved_area * unit_m ** 2, 1),
            "small_parts_left": tiny_after,
            # every band the chart's levels make and the sheet does not draw: its shallow edge (native), whether it
            # is the open (deepest) band, and the step that lost it
            "levels_not_drawn": [_level_lost(B, k, deepest, lost[k], deep_arcs, unit_m) for k in sorted(lost)],
            "outside_shore_pct": out_pct, "shore_gap_m": gap,
            "shore_flags": list(shore_info.get("flags") or []), "water": how,
            "lines_outside_outline_pct": outline_out_pct,
            # (open shore) the band area the cut to the outline took, and the shallow edge of every band it took whole
            "cut_outside_outline_m2": None if outside is None else outside["m2"],
            "bands_outside_outline": None if outside is None else outside["bands_dropped"],
            "joins_refused_turning": J.refused["turning"], "joins_refused_self": J.refused["self"],
            "joins_refused_lens": J.refused["lens"], "conflict_rounds": conflict_rounds,
            "conflict_joins": len(J.added),
            "conflict_joins_m": round(sum(math.dist(a, b) for _v, (a, b) in J.added), 1),
            "flat_split_regions": S["fe"].split_regions, "flat_majority_regions": S["fe"].long_splits,
            "polygons": sum(len(_parts(g)) for g in bands.values()),
            "vertices": int(sum(shapely.get_num_coordinates(g) for g in bands.values()))}
    return out, info


def _level_lost(B: Sequence[float], k: int, deepest: int, why: str, deep_arcs, unit_m: float) -> dict:
    """One band the chart's levels make and the sheet does not draw (`levels_not_drawn`): its shallow edge (native),
    whether it is the open band, the step that lost it, and the lines at its shallow edge (how many, their ground
    metres, how many are closed rings). Bear Creek Reservoir 00096901, Beale 00229401, Euchiniko 00289801 and Jennings
    00293501 print their deepest level only as open strokes (two straight lines; ticks of 4 to 9 m) holding no water:
    no open band, named here, never invented."""
    from shapely.geometry import LineString
    mine = [p for v, p in deep_arcs if v == B[k]]
    return {"shallow": B[k], "open": k == deepest, "why": why, "lines": len(mine),
            "lines_m": round(sum(LineString(p).length for p in mine) * unit_m, 1),
            "closed_lines": sum(1 for p in mine if len(p) >= 4 and tuple(p[0]) == tuple(p[-1]))}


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


def open_shore_summary(band_info: Mapping[str, Mapping], titles: Mapping[str, Optional[str]]) -> List[dict]:
    """(Review of the depth freeze, finding 6) one line per OPEN-SHORE sheet for the report's summary, never only in
    `per_sheet`: why its shore is open, the share of its lines outside the FWA outline its bands are cut to (they lie on
    land beside the bands), the band area the cut took (m2) and the shallow edge (native) of every band it took whole.
    Sorted by sheet."""
    return [{"sheet": s, "title": titles.get(s), "open_shore": i["open_shore"],
             "lines_outside_outline_pct": i["lines_outside_outline_pct"],
             "cut_outside_outline_m2": i["cut_outside_outline_m2"],
             "bands_outside_outline": i["bands_outside_outline"]}
            for s, i in sorted(band_info.items()) if i.get("open_shore")]


def levels_not_drawn_summary(band_info: Mapping[str, Mapping], titles: Mapping[str, Optional[str]],
                             deepest: bool) -> List[dict]:
    """(Owner 2026-11-30, "Always keep the deepest ring"; review of lanes R and B finding 2) a level a chart prints and
    its bands do not draw is never silent: one line per band lost, for the report's summary (`deepest` True: the open
    bands, `deepest_level_not_drawn`; False: every other, `levels_not_drawn`), sorted by sheet and depth."""
    return [{"sheet": s, "title": titles.get(s), **e} for s, i in sorted(band_info.items())
            for e in i.get("levels_not_drawn") or () if e["open"] == deepest]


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


def metres_per_unit(row: Mapping, contours) -> float:
    """(T1296 ring analysis) Ground metres per sheet unit of a frozen row's placing: the square root of the placed area
    over the native area of the hull of the chart's DEPTH LINES' vertices (`place.depth_lines`: a warp's local stretch
    averaged over the water the bands fill). (VERSION 9, review of lanes R and B finding 1) never every arc's: a chart's
    roads (EN*) and streams (WA*) run far past its water, outside the area the warp was fitted on, and the warp there
    scaled Champion Lake #3 00024501 0.467 m per unit where its bands' own placed area says 1.09 (5 warped charts off by
    more than 25 %; its 24 m+ band, 738 m2, was folded away as a small part). Raises on a chart whose depth lines span no
    area (nothing to scale by)."""
    import shapely
    from pipeline.bathymetry import place
    from pipeline.bathymetry.placings import place_row
    pts = [xy for line in place.depth_lines(contours) for xy in line.coords]
    hull = shapely.convex_hull(shapely.MultiPoint(pts)) if pts else None
    if hull is None or hull.geom_type != "Polygon" or hull.area <= 0:
        raise ValueError(f"{row['sheet']}: its depth lines span no area, so no ground metres per sheet unit")
    ring = shapely.segmentize(hull.exterior, math.sqrt(hull.area) / 64)
    placed = shapely.Polygon(place_row(np.asarray(ring.coords, float), row))
    return math.sqrt(abs(placed.area) / hull.area)


def place_bands(row: Mapping, contours, soundings, outlines: Mapping[int, object], to_metres) -> Tuple[List[dict], dict]:
    """One frozen row's bands PLACED (EPSG:3005, its `placings.place_row`), each part given to one lake of the row, as
    features {item, wbk, sheet, band, shallow_m, deep_m (None on the open band), open, colour_m, geom}; raises
    `Refused`. `to_metres(native, units)` is
    the lines' own conversion (`placed_contours.depth_m`), so a band edge and its line carry the same number."""
    import shapely
    from shapely.ops import unary_union
    from pipeline.bathymetry.placings import place_row
    from pipeline.bathymetry import place
    contours = list(contours)
    lakes = [(lk["item"], int(lk["wbk"].split(":")[1])) for lk in row["lakes"]]
    wbk = {item: w for item, w in lakes}
    unit_m = metres_per_unit(row, contours)
    open_shore = None
    try:
        bands, info = sheet_bands(contours, soundings, unit_m=unit_m)
    except Refused as why:
        # (T1296 ring analysis; owner on the five hand-placed charts: "Try to close shore and draw bands") a chart whose
        # own shore does not close, or leaves lines outside, is banded PLACED, its shore closed along the FWA outline
        # and its bands cut to it. A chart with no shore arcs at all has nothing to close and stays refused
        has_shore = any(place._is_shore(fc) and len(p) >= 2 for _cv, fc, p in contours)
        if why.reason not in ("no_shore_ring", "lines_outside_shore") or not has_shore:
            raise
        open_shore = why.reason
        pc = [(cv, fc, [tuple(map(float, xy)) for xy in place_row(np.asarray(p, float), row)] if len(p) else [])
              for cv, fc, p in contours]
        ps = []
        if soundings:
            xy = place_row(np.asarray([(x, y) for x, y, _d in soundings], float), row)
            ps = [(float(a), float(b), d) for (a, b), (_x, _y, d) in zip(xy, soundings)]
        outline = shapely.union_all([outlines[w] for _item, w in lakes])
        bands, info = sheet_bands(pc, ps, unit_m=1.0, outline=outline)
    info["unit_m"] = round(unit_m, 4)
    info["levels_not_drawn"] = [dict(e, shallow_m=to_metres(e["shallow"], row["units"]))
                                for e in info["levels_not_drawn"]]
    info["open_shore"] = open_shore
    warped = (row.get("placement") or {}).get("warp") is not None and open_shore is None
    placed = []
    for b in bands:
        if open_shore is not None:       # banded already placed
            placed.append(b["geom"])
            continue
        # (T1289, 484-row freeze) a WARPED placing bends the chart, and a placed polygon's straight edge is a chord of
        # the bent one: Dahl, French and Diana Lakes' long simplified edges (up to 821 m) crossed their neighbours' bent
        # edges and the bands came out self-intersecting. Every edge is first cut to `PLACE_SEGMENT_M` (the same points
        # from both bands sharing it, `_densify`), so each piece of edge follows the warp. A rigid placing needs none.
        g = _densify(b["geom"], PLACE_SEGMENT_M / unit_m) if warped else b["geom"]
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
    if open_shore is None:
        placed, thin = _fill_thin_gaps(bands, placed, lakes, outlines)
    else:
        # (T1296 ring analysis) an open-shore chart's bands are the FWA outline's own water already, cut to it: there
        # is no gap between the chart and the outline to fill (Bear Lake: filling the outline's 2 m growth along an
        # edge the bands already follow overlapped them by square millimetres and was refused). Tried again for the
        # review's finding 5 (Johnston 00277301: 1,835 m2 of water under 5 m wide left along the outline): with the
        # growth Bear is refused `invalid_after_thin_fill`, without it Johnston is; the overlaps are the outline cut's
        # own rounding, so the open-shore charts stay unfilled until that is solved
        thin = {"m2": 0.0, "parts": 0, "unattached": 0}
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
