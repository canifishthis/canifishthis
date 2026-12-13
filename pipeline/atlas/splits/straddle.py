"""THE STRADDLE (T1474, owner 2026-12-13; docs/OWNER-RULINGS.md "A river on a unit or region line is in both").

"Cut everywhere? But we just need to make sure straddling is handled properly. Like when straddling it gets both. A
straddle should also have the side channels in the straddling section considered straddled too (like everything
between a and b is straddling)."

A unit line (a region's or an MU group's edge) is often drawn ON a river for a while and then leaves it: the 6 / 7B
line runs 687 m along the Liard and crosses it; the 5 / 7A line runs 2.5 km along the West Road and turns north. The
STRADDLE is the stretch from where the line meets the river (a) to where it leaves (b). The atlas cuts the river at a
and b (`resolve_straddles`, in the first/last area cut stage); the piece between is in both units, the pieces outside
are in their own (`border.mark_inside_areas(straddles=)`), and a channel leaving and rejoining between a and b is a
channel of the straddle, in both (T1240, RULINGS Z15, `border.A_CHANNEL_TAKES_ITS_RIVERS_UNITS`); one outside a-b is
in its own.

What a straddle is, on one blue line and one unit's edge:
  * the line is ON the edge where it lies within `tolerances.AREA_ON_EDGE_M` (1 m) of it (`clean_cut.on_edge`, T1392);
  * a mouth crossing (FWA 1450, `coast.edge1450_tops`) is the receiving river's water, never the creek on the line
    (`border.A_CROSSING_IS_NOT_ON_THE_LINE`);
  * two stretches on the edge are one straddle when the river between them stays within `clean_cut.EDGE_M` (50 m) of
    the edge, or the gap is under `clean_cut.MIN_PIECE_M` (100 m): a river wandering a few metres off a line drawn on
    it has not left it;
  * a straddle is at least `clean_cut.MIN_PIECE_M` long: the 7 m the 7A line touches the Rainbow is a touch
    (`border.A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`).
A cut that would leave a sliver (under `sliver_gate.SLIVER_M` from a line end, a lake edge, a boundary already on the
line or another cut) is not made, as for every area cut (`area_splits.resolve_area_splits`).
"""
from __future__ import annotations

from typing import Mapping

#: POLICY (T1474, owner 2026-12-13 "everything between a and b is straddling"): a river is cut where a unit line meets
#: and leaves it, and the stretch between is in both units. False = the mutation pin: no straddle cut, no span (the
#: membership pass's own edge rule alone, which puts a whole piece in both when any 100 m of it runs on the line).
A_STRADDLE_IS_CUT_AT_A_AND_B = True


def straddle_spans(line, chunks, skip_m: float = 0.0) -> list[tuple[float, float]]:
    """The straddles of `line` (mouth first) on the unit edge whose chunks near it are `chunks`: [(a, b)] in metres
    from the line's mouth, ascending. `skip_m`: the line's first metres are its mouth crossing (not on the line)."""
    from shapely.geometry import MultiLineString
    from shapely.ops import substring

    from pipeline.atlas.splits.clean_cut import DIP_M, EDGE_M, MIN_PIECE_M, edge_zone, on_edge
    if not chunks:
        return []
    edge = MultiLineString(list(chunks))
    marks = [(max(a, skip_m), b) for a, b in on_edge(line, edge_zone(edge)) if b - max(a, skip_m) >= DIP_M]
    if not marks:
        return []
    band = edge.buffer(EDGE_M)
    merged = [list(marks[0])]
    for a, b in marks[1:]:
        lo = merged[-1][1]
        if a - lo < MIN_PIECE_M or band.covers(substring(line, lo, a)):
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    return [(a, b) for a, b in merged if b - a >= MIN_PIECE_M]


def resolve_straddles(polys_by_name: Mapping, chains, crossings: Mapping[str, float], *, existing=None,
                      label=None) -> tuple[list, dict]:
    """(cut points, {name: {blk: [(lo, hi) route measures]}}) for every straddle of every chain on each unit polygon's
    edge. `label(name, chain, m)` names a cut (`area_splits._neighbour_label` in the build); `existing` is
    {blk: [measures]} of the boundaries already on the graph. Sorted; no clock."""
    from shapely.strtree import STRtree

    from pipeline.atlas.splits.border import outline_chunks
    from pipeline.atlas.splits.clean_cut import EDGE_M
    from pipeline.common.models import AnchorType, SplitPoint
    from pipeline.atlas.splits.sliver_gate import SLIVER_M

    spans: dict[str, dict[str, list]] = {}
    if not A_STRADDLE_IS_CUT_AT_A_AND_B:
        return [], spans
    keep = [c for c in chains if c.geometry is not None and not c.geometry.is_empty]
    if not keep:
        return [], spans
    tree = STRtree([c.geometry for c in keep])
    cands: dict[str, list] = {}
    for name in sorted(polys_by_name):
        poly = polys_by_name[name]
        if poly is None or poly.is_empty:
            continue
        chunks = outline_chunks(poly)
        if not chunks:
            continue
        q = tree.query(chunks, predicate="dwithin", distance=EDGE_M)
        near: dict[int, list] = {}
        for ci, li in sorted(zip(q[0].tolist(), q[1].tolist()), key=lambda t: (t[1], t[0])):
            near.setdefault(li, []).append(chunks[ci])
        for li in sorted(near):
            c = keep[li]
            top = crossings.get(str(c.blk))
            skip = max(0.0, top - c.mouth_measure) if top is not None else 0.0
            for a, b in straddle_spans(c.geometry, near[li], skip):
                spans.setdefault(name, {}).setdefault(str(c.blk), []).append(
                    (c.mouth_measure + a, c.mouth_measure + b))
                for m in (a, b):
                    cands.setdefault(str(c.blk), []).append((c.mouth_measure + m, name, m, c))
    out: list = []
    for blk in sorted(cands):
        got = sorted(cands[blk], key=lambda t: (t[0], t[1]))
        c = got[0][3]
        ends = [c.mouth_measure, c.mouth_measure + c.geometry.length]
        ends += [e for r in (c.waterbody_runs or ()) for e in (r.down_m, r.up_m)]
        ends += list((existing or {}).get(blk, ()))
        placed: list[float] = []
        for M, name, m, ch in got:
            if any(abs(e - M) < SLIVER_M for e in ends + placed):
                continue                       # a line end, a boundary standing, or the other unit's same cut
            placed.append(M)
            out.append(SplitPoint(split_id=f"area:{name}", blk=ch.blk, route_measure=M, fid="",
                                  label=label(name, ch, m) if label else f"{name} straddle",
                                  anchor_type=AnchorType.area_boundary, source="area"))
    for name in spans:
        for blk in spans[name]:
            spans[name][blk] = sorted(spans[name][blk])
    return out, spans


def in_a_span(spans_of_blk, lo: float, hi: float, tol: float) -> bool:
    """Does a piece [lo, hi] of a blue line lie within one of its straddles (`tol` either side)?"""
    return any(a - tol <= lo and hi <= b + tol for a, b in spans_of_blk or ())
