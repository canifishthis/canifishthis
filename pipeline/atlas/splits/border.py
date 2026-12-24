"""Provincial-boundary handling: split cross-border BLKs at the BC outline + flag out-of-BC pieces.

A handful of BC fishing-reg streams (Kootenay, Columbia, …) physically leave BC and re-enter —
FWA carries the full geometry, so a single BLK can dip into the US and come back (verified on the
Kootenay: blk 356570348 crosses the 49th parallel at m≈168733 and m≈431761). We treat the
out-of-BC portions like under-lake reaches BUT DIFFERENT: the geometry is **kept** (so the client
can draw it dotted) and the piece is **not** a barrier — BC regs simply don't apply there.

Mechanically this is "lakes but via splits, after the merge": generate a `border` SplitPoint at
every crossing of a BLK with the BC outline, run them through the normal `sectionizer`, then flag
each resulting piece whose representative point falls outside the outline. A curated point near a
border split (e.g. Kootenay "Idaho border") later reuses it via the sectionizer's proximity pickup.

The BC outline is the EXACT union of the WMU polygons (a valid coverage: they tile the province),
the same polygons the regions are dissolved from — see ``pipeline.atlas.splits.bc_boundary``.
"""

from __future__ import annotations

# (T1493 step 13) `replace` for the graph's nodes without the trip through __init__; other dataclasses go to
# dataclasses.replace
from pipeline.common.models.graph import node_with as replace
from pathlib import Path
from typing import Mapping, Optional

from shapely.geometry import Point
from shapely.ops import unary_union

from pipeline.atlas.splits.anchors import _points
from pipeline.common.models import AnchorType, BlkChain, NodeKind, SplitPoint, StreamGraph


def bc_outline(fwa):
    """The B.C. outline: the EXACT union of the `wildlife_management_units` the regions are dissolved from
    (`bc_boundary.load_outline`, cached at the source tree's root as WKB). Its edge is the regions' outer
    edge, vertex for vertex, so a river leaving the province through a region's edge is cut ONCE
    (`sectionizer` aliases the region cut onto the border cut at the same place). None without
    the layer."""
    from pipeline.atlas.splits.bc_boundary import load_outline

    return load_outline(fwa.tree)


#: THE BORDER'S CROSSING ZONE (BOUND round, 2026-10-06). FWA draws a stream on past the province
#: — tens of metres on the U.S. line, 70-90 m (p10-p50) on the Alberta 120th meridian — and then
#: stops, so a line leaving B.C. usually ENDS a little beyond the outline. Measured over the 1,402
#: blue lines crossing the exact outline (1,644 crossings): 61 cross it within 5 m of the line's own
#: end and 123 within 10 m (the U.S. 49th and the Alaska panhandle hold most: Elmer Creek's ends
#: 0.21 m past the line). Cut there, each left a stub of 0.2-4.7 m "outside B.C." that is not a
#: stretch of anything: the two datasets agree on the border only to about their 1:20,000 mapping
#: accuracy. So the border is cut by the clean-cut rule (`clean_cut.decide_chain`): crossings under
#: 10 m apart are one zone (one cut at its median when the side changes, none for a graze), and a
#: zone within 10 m of a stretch's end — the line's own end, or a lake edge (a border cut 0.86 m
#: below a lake on 359342465) — takes no side there: the end goes with the water it is attached to.
#: Real crossings are untouched: the Kootenay's two (168,733 and 431,761 m) and the Tatshenshini's
#: keep their ids (`border:{blk}:{i}`, numbered over the CUTS in measure order).
BORDER_CROSSING_ZONE_M = 10.0


#: Vertices per outline chunk in the prefilter's STRtree.
_CHUNK = 64


def outline_chunks(outline):
    """The outline's rings cut into short runs of `_CHUNK` vertices — a spatial index can then
    return only the stretch of the 54,000-vertex B.C. outline near a line."""
    import shapely
    from shapely.geometry import LineString

    out = []
    for ring in shapely.get_rings(shapely.get_parts(outline)):
        xy = list(ring.coords)
        for i in range(0, len(xy) - 1, _CHUNK):
            out.append(LineString(xy[i:i + _CHUNK + 1]))
    return out


def candidates(arr, outline):
    """Which lines can cross the outline: those meeting its edge, and those lying wholly outside.

    THE SAME SET THE OLD PREFILTER GAVE (`not covered_by(line, outline)`), minus nothing a cut can
    come from: a line that does not meet the edge lies wholly inside or wholly outside, and its first
    vertex says which. A line inside that merely touches the edge is now examined too; it has no
    crossing that changes side, so it yields no cut. FAST because the edge test runs against the
    outline in 64-vertex chunks through an STRtree (one bulk query) instead of 1.2 million
    covered_by tests against a 54,000-vertex polygon — 593 s before, seconds now; the cuts are
    unchanged (`test_border.py::test_the_fast_prefilter_finds_the_same_cuts`)."""
    import numpy as np
    import shapely
    from shapely.strtree import STRtree

    tree = STRtree(outline_chunks(outline))
    hit = np.zeros(len(arr), dtype=bool)
    q = tree.query(arr, predicate="intersects")
    hit[np.unique(q[0])] = True
    first = shapely.get_point(arr, 0)
    shapely.prepare(outline)
    outside = ~shapely.contains_xy(outline, shapely.get_x(first), shapely.get_y(first))
    return hit | outside


def border_split_points(chains: list[BlkChain], outline, prof=None,
                        inside_out: Optional[dict] = None) -> list[SplitPoint]:
    """One `border` SplitPoint per crossing of each BLK with the outline boundary.

    Province-scale fast path: only a chain that is NOT fully inside BC can cross the boundary, so a
    single **vectorized, prepared** ``covered_by`` (shapely 2.x auto-prepares the scalar outline)
    prunes the hundreds of thousands of fully-inland chains in one C-level call. Only the handful of
    near-border candidates then pay the expensive per-geometry boundary intersection — turning a
    province-wide O(N·boundary) sweep (the old ~27 min bottleneck) into O(candidates)."""
    if outline is None:
        return []
    import numpy as np
    import shapely
    from pipeline.common.utils.profiling import Profiler
    prof = prof or Profiler()

    with prof.phase("  gather chain geometries"):
        valid = [c for c in chains
                 if getattr(c, "geometry", None) is not None and not c.geometry.is_empty]
    if not valid:
        return []
    with prof.phase("  edge/outside prefilter (STRtree over outline chunks)"):
        arr = np.fromiter((c.geometry for c in valid), dtype=object, count=len(valid))
        covered = ~candidates(arr, outline)        # True = cannot cross the border

    import time

    from pipeline.atlas.splits.clean_cut import decide_chain
    boundary = outline.boundary
    shapely.prepare(boundary)
    out: list[SplitPoint] = []
    _t = time.perf_counter()
    for c, cov in zip(valid, covered):
        if cov:
            continue                               # fully inland: skip the intersection entirely
        g = c.geometry
        # THE BORDER IS CUT CLEAN (BOUND round, 2026-10-06): the same rule as a reserve's edge, with
        # the border's own crossing zone — see BORDER_CROSSING_ZONE_M.
        cuts, inside, _grazes = decide_chain(c, outline, boundary, BORDER_CROSSING_ZONE_M)
        if inside_out is not None:                  # the stretches in B.C. (regions cut only these)
            inside_out[c.blk] = inside
        for i, (M, *_rest) in enumerate(cuts):
            out.append(SplitPoint(
                split_id=f"border:{c.blk}:{i}", blk=c.blk,
                route_measure=M, fid="",
                label="BC boundary", anchor_type=AnchorType.border, source="border"))
    prof.add("  crossing intersection loop", time.perf_counter() - _t)
    return out


def _midpoint(g) -> Optional[Point]:
    """A representative interior point for any piece geometry (LineString or MultiLineString)."""
    if g is None or g.is_empty:
        return None
    if g.geom_type == "LineString":
        return g.interpolate(0.5, normalized=True)
    return g.representative_point()             # MultiLineString / other: guaranteed on the geom


def _pieces_in_polygon(graph: StreamGraph, geoms: dict, poly, blks=None, inside: bool = True):
    """Node ids of the stream pieces whose representative midpoint is INSIDE (``inside=True``) or
    OUTSIDE (``inside=False``) ``poly``. Shared core of the border/out-of-BC flag and the area
    closure flag (same midpoint + point-in-polygon test, opposite polarity). ``blks`` (optional)
    restricts the scan — only those blks can have a piece on the relevant side — avoiding a
    province-wide sweep."""
    if poly is None:
        return
    import shapely
    shapely.prepare(poly)
    for nid, node in list(graph.nodes.items()):
        if node.kind != NodeKind.stream or (blks is not None and node.blk not in blks):
            continue
        mp = _midpoint(geoms.get(nid))
        if mp is not None and poly.contains(mp) == inside:
            yield nid


def mark_out_of_bc(graph: StreamGraph, geoms: dict, outline, blks=None) -> int:
    """Set ``out_of_bc=True`` on every stream piece (midpoint) outside the BC outline. Returns the
    count flagged. ``blks`` (optional) restricts the scan to the blks that actually crossed the
    border — only those can have an out-of-BC piece — which avoids a province-wide point-in-polygon
    sweep on a big build."""
    n = 0
    for nid in _pieces_in_polygon(graph, geoms, outline, blks, inside=False):
        graph.nodes[nid] = replace(graph.nodes[nid], out_of_bc=True)
        n += 1
    n += _mark_measure_beyond_the_data(graph, geoms)
    return n


#: T679 #1 (prepared 2026-11-20; ON since the wave-4 atlas build, owner 2026-11-20 11:11 "Turn both on"): ONE "OUTSIDE B.C." FLAG. The
#: reach counted a section outside when it is `out_of_bc` OR in no region polygon (`reach.outside.outside_bc`), while
#: the tiles and the tributary walk read `out_of_bc` alone, so the border slivers no region claims were drawn,
#: tappable, ruleless and "outside B.C." on a tap. On: the atlas stamps `out_of_bc` on every node in no region too
#: (`mark_regionless`, once the registry's regions exist, before graph.pkl is written), and the reach reads the flag
#: alone (refusing an atlas that left one regionless node unstamped). Flipping it changes output: a rebuild + a
#: binding diff by place (AGENTS 63) + the tiles' drawn set against `undrawn.json`.
ONE_OUTSIDE_FLAG = True


def regionless(graph: StreamGraph, registry) -> frozenset[str]:
    """The nodes in no region polygon by the one membership (`regions.area_family_sections(..., "region")`); empty when
    the registry holds no region item (a unit-test registry: no claim either way)."""
    from pipeline.atlas.registry import regions as _regions
    inside = _regions.area_family_sections(registry, "region", graph)
    if inside is None:
        return frozenset()
    return frozenset(nid for nid in graph.nodes if nid not in inside)


def mark_regionless(graph: StreamGraph, registry) -> int:
    """T679 #1: stamp `out_of_bc=True` on every node in no region polygon (`regionless`) not stamped already. Returns
    the count stamped."""
    n = 0
    for nid in sorted(regionless(graph, registry)):
        node = graph.nodes[nid]
        if not node.out_of_bc:
            graph.nodes[nid] = replace(node, out_of_bc=True)
            n += 1
    return n


#: A piece has to claim this many metres of route before its missing geometry means anything —
#: below it, a zero-length piece is a cut-point artifact, not a river leaving the province.
_NO_GEOM_MIN_M = 250.0
#: ...and to draw less than this share of it (T1686): the line and its measure differ by about a millimetre, so a creek of
#: 250.0 m drawn as 249.998 m is all there. The real cases draw under 1 m.
_DRAWN_SHARE = 0.5


def _mark_measure_beyond_the_data(graph: StreamGraph, geoms: dict) -> int:
    """Flag pieces whose ROUTE runs on after the province's geometry stops.

    The midpoint test cannot see this case, and it is the one that matters most on a river
    leaving the country. FWA's route measure is a property of the whole blue line, including the
    part outside British Columbia; the geometry is only what B.C. holds. Where a river crosses
    out, the last piece inherits a measure span that reaches the far end and a geometry clipped
    to the border — and a zero-length line has its midpoint exactly ON the outline, which
    `contains` answers False for, so it is marked neither inside nor out.

    The CHILLIWACK is the case: its top piece reads ``down=60407 up=82832`` — a claim on 22.4 km
    — with ``geomlen=0.0``, because the river above the reserve is in Washington. The ladder drew
    those 22 km as B.C. water with no rules on it, which reads as "fish freely" on a river that
    is not in the country.

    A piece that claims kilometres and draws nothing is not a stretch. Whatever it measures is
    somewhere the province has no line for, and that is the definition of out of B.C.
    """
    n = 0
    for nid, node in list(graph.nodes.items()):
        if node.out_of_bc:
            continue
        span = (node.up_m or 0.0) - (node.down_m or 0.0)
        if span < _NO_GEOM_MIN_M:
            continue
        g = geoms.get(nid)
        drawn = getattr(g, "length", 0.0) if g is not None else 0.0
        if drawn >= _NO_GEOM_MIN_M or drawn >= _DRAWN_SHARE * span:
            continue
        graph.nodes[nid] = replace(node, out_of_bc=True)
        n += 1
    return n


def mark_inside_area(graph: StreamGraph, geoms: dict, poly, area_label: str, blks=None) -> int:
    """Append ``area_label`` to ``in_areas`` on every stream piece (midpoint) INSIDE ``poly`` —
    the inverse of ``mark_out_of_bc``, sharing ``_pieces_in_polygon``. Purely geometric (rule-
    agnostic): records which admin/park polygon a piece falls inside; Phase-5 matching maps that
    area to its closure reg. Idempotent (won't double-add). ``blks`` scopes the flag to the named
    water's WSC-descendant blks so only THAT system's in-park pieces are marked, not every stream
    inside the polygon. Returns the count flagged."""
    n = 0
    for nid in _pieces_in_polygon(graph, geoms, poly, blks, inside=True):
        node = graph.nodes[nid]
        if area_label not in node.in_areas:
            graph.nodes[nid] = replace(node, in_areas=node.in_areas + (area_label,))
            n += 1
    return n


_AREA_MIN_OVERLAP_M = 1.0   # a piece merely TOUCHING the polygon at a cut point overlaps by 0

#: A WATERBODY is tested by its OUTLINE, and an outline drawn along a boundary leaves a sliver on
#: the far side: Williston's Zone A part lies 91.7 m² in Region 7B, its Zone B part 312 m² in 7A,
#: against 1,415 and 305 km². A share of a lake counts when it is real water — at least 0.1 ha, or
#: a tenth of the lake (so half of a 0.06 ha pond counts). Measured on the promoted build (2026-09-25)
#: over the 303,940 noded lakes: the outline keeps 418,001 of the route's 418,047 flags, drops 46
#: shoreline slivers (the two Williston zones; Intata Reach in Tweedsmuir by 933 m², Pitt Lake in
#: Pinecone Burke by 374 m²) and adds 110 where the lake reaches into an area its route does not
#: (Shuswap Lake into Cinnemousun Narrows Park by 130 ha, Stuart Lake's marine park by 106 ha).
_WATERBODY_MIN_OVERLAP_M2 = 1_000.0
_WATERBODY_MIN_SHARE = 0.10


def _waterbody_overlap_counts(part_area: float, poly_area: float) -> bool:
    """Is `part_area` of a waterbody of `poly_area` inside an area real water, not a sliver?"""
    return part_area > 0 and part_area >= min(_WATERBODY_MIN_OVERLAP_M2,
                                              _WATERBODY_MIN_SHARE * poly_area)


def _membership_geoms(graph: StreamGraph, geoms: dict, extra: dict) -> tuple[list, list, set]:
    """(node ids, geometries, indexes that are waterbody OUTLINES) for a membership pass.

    A LAKE OR WETLAND is tested by its outline whenever `extra` has it, noded or not. A noded lake's
    sidecar geometry is its under-lake ROUTE, and a route can wander across a line the lake itself
    does not cross: the Peace's route under Williston ran along the 7A/7B line near Finlay Forks, so
    both parts were in both zones and every Zone B rule bound the Zone A lake (user ruling
    2026-09-24: a noded lake's region and area membership is its polygon's). A stream piece keeps its
    line; a waterbody with no outline keeps its route."""
    from pipeline.common.models import NodeKind

    nids: list = []
    gs: list = []
    outline: set = set()
    for nid, node in graph.nodes.items():
        g = None
        if node.kind in (NodeKind.lake, NodeKind.wetland):
            g = extra.get(nid)
            if g is not None and not g.is_empty:
                outline.add(len(nids))
            else:
                g = geoms.get(nid)
        else:
            g = geoms.get(nid)
            if g is None:
                g = extra.get(nid)
        if g is not None and not g.is_empty:
            nids.append(nid)
            gs.append(g)
    return nids, gs, outline


#: POLICY (T1240 class 1, owner 2026-11-26 "yes to all 3", on the 2026-11-25 ruling "campbell river is correct it
#: straddles so is included in mu 1-10 and 1-6 so is in closure"; RULINGS Z15): A CHANNEL OF A RIVER TAKES ITS
#: RIVER'S UNITS (narrowed by T1474, owner 2026-12-13: the river is cut where the line meets and leaves it,
#: `splits.straddle`, so only a channel leaving and rejoining the straddle a-b is in both). A unit line is administrative
#: geography drawn ON the river (the Campbell is the 1-6 / 1-10 line, the
#: Cottonwood the 5 / 7A line, the West Road the 5 / 6 line), so the river is in both units; a loop of the same water
#: (leaving its main line and rejoining it) lying wholly on one side is still that river, and is in every region and
#: MU group that EVERY main-line piece it leaves or rejoins is in (`UNIT_LINE_LABELS`: both cut where a river crosses
#: them). A park, a reserve or a WMA is a place on the ground and keeps its polygon's answer. A single management unit
#: (`mus`, never cut, stamped by touch) is NOT taken: a PROPOSED default awaiting the owner (his words name single MUs,
#: "in mu 1-10 and 1-6"), because a long main-line piece crosses MU lines anywhere along it (taking them reached 2,894
#: loop pieces, 2,624 km, on the live atlas); no rule binds by a single MU today, so it changes no answer.
#: A spur (flowing out only, or in only) is not a loop and keeps its own. False = the mutation pin: membership by
#: polygon only (the 331 m Campbell channel below Ladore Dam reads open Jul 15-Aug 31).
A_CHANNEL_TAKES_ITS_RIVERS_UNITS = True
#: the `in_areas` labels that are administrative unit lines (the `regions` and `mu_group` defs of `areas.json`)
UNIT_LINE_LABELS = ("area:region:", "area:mu_group:")


def river_loops(graph: StreamGraph) -> dict[str, tuple[str, ...]]:
    """{loop piece: (the main-line pieces its loop leaves and rejoins, sorted)} (`_loops`)."""
    return {x: at for x, (at, _) in _loops(graph).items()}


def _loops(graph: StreamGraph) -> dict[str, tuple[tuple[str, ...], tuple[tuple[str, float], ...]]]:
    """{loop piece: (at, joins)}: `at` as `river_loops`; `joins`, each (main-line piece, the measure on its blue line
    where the loop leaves or rejoins it: a piece flowing into the loop at its lower end, one the loop flows into at its
    top), sorted. {loop piece: (the main-line pieces its loop leaves and rejoins, sorted)} for every LOOP of a water: a connected
    group of stream pieces of one water off the water's main line (`common.main_line`, the one main line
    the bundle's `off_stem` is measured against) that takes water from that main line AND gives water back to it. The
    water is the registry's own grouping (`registry.build.item_id`, with `split_distinct_names` and `drop_ditches`: a
    channel named otherwise and a ditch are not the river's). A water on one blue line has none. Sorted iteration."""
    from pipeline.atlas.registry.build import _wsc_gnis_map, drop_ditches, item_id, split_distinct_names
    from pipeline.common.main_line import main_line

    wsc_gnis = _wsc_gnis_map(graph)
    groups: dict[str, list] = {}
    for nid in sorted(graph.nodes):
        n = graph.nodes[nid]
        if n.kind != NodeKind.stream or not n.blk:
            continue
        groups.setdefault(item_id(n, wsc_gnis), []).append(n)
    by_water = {k: [n.node_id for n in ns] for k, ns in drop_ditches(split_distinct_names(groups)).items()
                if k.startswith(("gnis:", "wsc:"))}
    out: dict = {}
    for k in sorted(by_water):
        nids = sorted(by_water[k])
        if len({graph.nodes[n].blk for n in nids}) < 2:
            continue
        main = main_line((graph.nodes[n].blk, graph.nodes[n].length_m or 0.0) for n in nids)
        off = {n for n in nids if graph.nodes[n].blk != main}
        stem = set(nids) - off
        seen: set[str] = set()
        for s in sorted(off):
            if s in seen:
                continue
            comp, todo = {s}, [s]
            takes: set[str] = set()
            gives: set[str] = set()
            while todo:
                x = todo.pop()
                for i in graph.up_adj.get(x, ()):
                    f = graph.edges[i].from_node
                    if f in off and f not in comp:
                        comp.add(f)
                        todo.append(f)
                    elif f in stem:
                        takes.add(f)                # the main line flows into the loop
                for i in graph.down_adj.get(x, ()):
                    t = graph.edges[i].to_node
                    if t in off and t not in comp:
                        comp.add(t)
                        todo.append(t)
                    elif t in stem:
                        gives.add(t)                # the loop flows back into the main line
            seen |= comp
            if takes and gives:
                at = tuple(sorted(takes | gives))
                joins = tuple(sorted({(f, float(graph.nodes[f].down_m)) for f in takes}
                                     | {(t, float(graph.nodes[t].up_m)) for t in gives}))
                for x in comp:
                    out[x] = (at, joins)
    return out


#: The graph attribute the class-1 record is held under (`river_units_record`): every (loop piece, label gained, the
#: main-line pieces it came from), so the atlas says what the rule changed (AGENTS rule 12: the builder reports). It
#: rides in graph.pkl; `python -m pipeline.atlas.splits.border river-units --atlas DIR` writes it as RIVER_UNITS_FILE.
_RIVER_UNITS_ATTR = "_river_unit_gains"
RIVER_UNITS_FILE = "river_units.json"


def river_units_record(graph: StreamGraph) -> list[dict]:
    """The class-1 record held on `graph` (`_river_units`), sorted by piece and label. RAISES when the graph carries
    none: a graph built before T1240, or by code that did not run the membership pass, is no record of nothing."""
    got = getattr(graph, _RIVER_UNITS_ATTR, None)
    if got is None:
        raise SystemExit("border: this graph carries no river-units record (built before T1240, or without the area "
                         "membership pass): rebuild the atlas")
    return sorted(got, key=lambda r: (r["piece"], r["label"]))


def write_river_units(graph: StreamGraph, out_dir) -> Path:
    """Write `river_units_record` as `RIVER_UNITS_FILE` in `out_dir` (sorted, no clock)."""
    import json
    p = Path(out_dir) / RIVER_UNITS_FILE
    rows = river_units_record(graph)
    p.write_text(json.dumps({"_about": "T1240 (RULINGS Z15): each loop piece that took a region or MU group (T1474: or an MU, joining an MU straddle a-b) from the "
                             "main-line pieces it leaves and rejoins (`border.A_CHANNEL_TAKES_ITS_RIVERS_UNITS`). "
                             "Written by `python -m pipeline.atlas.splits.border river-units`; read by people.",
                             "pieces": len({r["piece"] for r in rows}), "rows": rows}, indent=1) + "\n",
                 encoding="utf-8")
    return p


def _river_units(graph: StreamGraph, field: str, keep, straddles: Mapping[str, Mapping] | None = None,
                 own: bool = True) -> int:
    """`A_CHANNEL_TAKES_ITS_RIVERS_UNITS` on one node field (`in_areas`, `mus`): every loop piece gains the values `keep`
    admits that the river holds at every place the loop leaves or rejoins it: the main-line piece's own (`own`), and
    (T1474) each unit whose straddle a-b the place lies in (`straddles`: {unit: {blk: [(a, b)]}},
    `straddle.join_in_a_span`: within `sliver_gate.SLIVER_M` of a or b is between). Returns the number added."""
    from pipeline.atlas.splits.straddle import join_in_a_span
    if not A_CHANNEL_TAKES_ITS_RIVERS_UNITS:
        return 0
    n = 0
    for nid, (at, joins) in sorted(_loops(graph).items()):
        held = [set(v for v in getattr(graph.nodes[a], field) if keep(v)) if own else set() for a, _ in joins]
        if straddles:
            for h, (a, m) in zip(held, joins):
                h.update(u for u, by in straddles.items()
                         if keep(u) and join_in_a_span(by.get(str(graph.nodes[a].blk)), m))
        common = set.intersection(*held) if held else set()
        node = graph.nodes[nid]
        more = tuple(sorted(common - set(getattr(node, field))))
        if more:
            graph.nodes[nid] = replace(node, **{field: getattr(node, field) + more})
            n += len(more)
            rec = graph.__dict__.setdefault(_RIVER_UNITS_ATTR, [])
            rec.extend({"piece": nid, "label": lab, "from": list(at)} for lab in more)
    if A_CHANNEL_TAKES_ITS_RIVERS_UNITS:
        graph.__dict__.setdefault(_RIVER_UNITS_ATTR, [])
    return n


#: POLICY (T1399, owner 2026-12-04, answer A: "so if i understand right A is correct so items like west road straddling
#: get bioth but one end touching like kluskoil or mu touch only get one ?"): ONE EDGE RULE FOR EVERY MEMBERSHIP TEST
#: THAT IS NOT THE CLOSURE CUTTER (regions, MU groups, membership-only areas: `mark_inside_areas`; single MUs:
#: `mark_mus`). A line piece is in an area when it lies in it (`covers`), when it runs ALONG the area's line (the T1392
#: mark, `clean_cut.on_edge`: 5 m or more within `tolerances.AREA_ON_EDGE_M` of it, whichever side rounding puts it),
#: or when more than the area's threshold of it lies inside BEYOND that 1 m zone. A piece touching the line only at its
#: end, or reaching under the threshold past the zone, is not in the other side. So membership no longer moves when an
#: outline is re-rounded by millimetres (T1333 step 6: the West Road on the 7A / 5 line lost 18 km of Region 7A; a
#: 23 km piece was in Kluskoil Lake Park by 4 m; 11,560 MU changes were a piece ending on an MU line). Waterbody
#: outlines keep their area test. False = the mutation pin: the millimetre-exact overlap (and a bare `intersects` for
#: MUs) as before.
ALONG_A_LINE_IS_IN_BOTH_SIDES = True

#: POLICY (T1474, owner 2026-12-09 maps and 2026-12-13 "find data issue"; the T1399 answer A read on a UNIT line: "west
#: road straddling get bioth but one end touching ... only get one"). Since T1399 any 5 m along a region line counted as
#: "on the line", so the 0.12.0 candidate gave waters lying in one region the neighbour region's base rules. Two
#: readings of the edge rule for a UNIT line (`UNIT_LINE_LABELS`: regions and MU groups; a park keeps T1399's 5 m):
#:
#: A CROSSING IS NOT ON THE LINE. FWA draws a creek on across the river it enters (its mouth crossing, edge 1450,
#: `coast.edge1450_tops`); where a unit line runs down that river the crossing lies on the line: the Cheslatta's 110 m
#: on the 6 / 7A line, Contact Creek's 86 m on 6 / 7B, a Region 2 tributary's 119 m on 2 / 3. That is the receiving
#: river's water. A piece's stretch along the line inside its crossing does not count, and a piece that IS its crossing,
#: on the line, takes the units of the creek above it (the piece above on its blue line). False = the mutation pin.
A_CROSSING_IS_NOT_ON_THE_LINE = True
#: A TOUCH IS NOT ALONG A UNIT LINE. A boundary river runs along the line; the 7A line meeting the Rainbow for 7 m in
#: the middle of a 22 km piece is a touch. Along a unit line = one stretch of at least `clean_cut.MIN_PIECE_M` (100 m,
#: the length T1399 already reads as "a river drawn on the edge", `clean_cut.A_SHORT_MARK_SEEDS_NO_BAND`, and the
#: shortest straddle, `splits.straddle`: review 2026-12-13, no longer "or half the piece", which put a 150 m piece with
#: 90 m on the line wholly in both). A piece shorter than that lying wholly on the line is on it (`_edge_member`). Single
#: MU lines read it the same (`mark_mus`). False = the mutation pin: any 5 m.
A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE = True
#: A LONE CROSSING KEEPS ITS SIDE (T1474 review 2026-12-13). A crossing piece on a unit line with no creek piece above
#: it (the creek ends there, or was pruned) is in the units whose polygon holds its middle, not in none
#: (`_claim_unheld_pieces` gives regions back; an MU group or MU it would lose). False = the mutation pin: none.
A_LONE_CROSSING_KEEPS_ITS_SIDE = True


def is_unit_line(area_id: str) -> bool:
    """Is `area_id` a unit line (a region or an MU group: `UNIT_LINE_LABELS`)?"""
    return str(area_id).startswith(UNIT_LINE_LABELS)


def crossing_m(node, crossings: Mapping[str, float] | None) -> float:
    """(T1474) How much of a stream piece, from its lower end, lies in its blue line's mouth crossing (`crossings`:
    {blk: the crossing's top measure}, `coast.edge1450_tops`). RAISES when the piece carries a crossing (edge 1450) and
    no crossings were given: a build that forgot them would read every crossing on a line as a boundary river."""
    from pipeline.common.fwa_edge_types import WATER_CROSSING
    if crossings is None:
        if WATER_CROSSING in (node.edge_types or ()):
            raise ValueError(f"border: {node.node_id} carries a water crossing (edge {WATER_CROSSING}) but no "
                             "crossings were given (`mark_inside_areas(crossings=coast.edge1450_tops(fids))`)")
        return 0.0
    top = crossings.get(str(node.blk))
    if top is None or node.down_m >= top:
        return 0.0
    return min(top, node.up_m) - node.down_m


def _lineal(g) -> bool:
    return g.geom_type in ("LineString", "MultiLineString")


def _near_the_line(tree, poly) -> dict[int, list]:
    """{index in `tree`: the chunks of `poly`'s edge within `AREA_ON_EDGE_M` of that geometry}: every geometry that
    reaches the polygon without lying in it, and every one lying just outside it. The edge is read in `outline_chunks`
    (a region's edge is huge), so the zone of one piece is built from the edge near it only."""
    from pipeline.common.tolerances import AREA_ON_EDGE_M
    chunks = outline_chunks(poly)
    if not chunks:
        return {}
    q = tree.query(chunks, predicate="dwithin", distance=AREA_ON_EDGE_M)
    out: dict[int, list] = {}
    for c, i in sorted(zip(q[0].tolist(), q[1].tolist()), key=lambda t: (t[1], t[0])):
        out.setdefault(i, []).append(chunks[c])
    return out


def _edge_member(g, poly, chunks, holds, skip_m: float = 0.0, along_m: float = 0.0) -> bool:
    """`ALONG_A_LINE_IS_IN_BOTH_SIDES` for a line `g` not lying in `poly` (prepared), whose edge near it is `chunks`:
    on the edge (`clean_cut.on_edge`), lying wholly in the edge zone and longer than twice it, or `holds(length
    inside beyond the edge zone)`. A part of `g` beyond the zone
    lies wholly on one side (it is more than the zone from the edge), so one point of it says which.

    T1474, for a unit line: `skip_m`, the piece's first metres that are its mouth crossing, are no water along the line
    (`A_CROSSING_IS_NOT_ON_THE_LINE`); `along_m`, one stretch along the line must be this long
    (`A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`)."""
    from shapely.geometry import MultiLineString

    from pipeline.atlas.splits.clean_cut import DIP_M, edge_zone, on_edge
    from pipeline.common.tolerances import AREA_ON_EDGE_M
    zone = edge_zone(MultiLineString(chunks))
    marks = [(max(a, skip_m), b) for a, b in on_edge(g, zone)]
    if any(b - a >= max(DIP_M, along_m) for a, b in marks):
        return True
    # A SHORT PIECE ON THE LINE (T1399 review): a piece under the mark lying WHOLLY within the zone flipped side with
    # 1 mm. Longer than twice the zone, it cannot be a crossing (a line across stays in the zone no longer than that):
    # it lies on the line, in both sides, whatever its length. A 1.8 m piece across the line is not. (T1474: its mouth
    # crossing is not counted in that length.)
    if g.length - skip_m > 2.0 * AREA_ON_EDGE_M and zone.covers(g):
        return True
    rest = g.difference(zone)
    beyond = sum(p.length for p in (rest.geoms if hasattr(rest, "geoms") else [rest])
                 if not p.is_empty and p.length > 0 and poly.contains(p.interpolate(0.5, normalized=True)))
    return holds(beyond)


def mark_inside_areas(graph: StreamGraph, geoms: dict, polys_by_name: dict,
                      extra: dict | None = None, cutter: dict | None = None,
                      straddlers: list | None = None, crossings: Mapping[str, float] | None = None,
                      straddles: Mapping[str, Mapping] | None = None) -> int:
    """Batch membership: flag ``in_areas`` for every water piece that lies inside — or reaches into —
    each polygon, using ONE STRtree over the piece geometries. Returns the number of flags added.

    Two passes per polygon, because the cheap test is not the whole answer:

      1. ``covers`` — pieces wholly inside, and the normal case (18,691 of 18,909 province-wide):
         ``area_splits`` has already cut every stream crossing the polygon, so a cut water is fully in
         or fully out. It must be ``covers``, NOT ``contains``: the cut puts the piece's ENDPOINT
         exactly on the polygon boundary, which ``contains`` rejects — 1,453 fully-inside pieces fail
         that test purely because they were cut correctly.
      2. ``intersects`` minus pass 1 — the STRADDLERS, 218 streams + 44 lakes. Cutting does not reach
         everything: ``area_splits`` cuts at first-enter/last-exit only, an ``area_boundary`` split in
         splits.json is scoped to ONE named water via ``applies_to``, and a lake is never cut at all.
         Those pieces are flagged too — "within the park" means the water in the park, and dropping a
         half-inside piece loses real regulated water. Cutting is what makes the flag precise;
         intersection is what makes it complete.

    The overlap is measured, not merely tested: two pieces cut at the boundary both *touch* the
    polygon there, so a bare ``intersects`` would flag the outside neighbour of every cut. A shared
    point has zero length and zero area and is excluded; anything with real extent inside is kept —
    for a REGION, more than `SLIVER_M` of a line (`registry.regions.holds`, T183: a straddler carries
    both regions' rules, so a piece a metre or two over the line is positional error, not membership).
    A LINE PIECE goes by the one edge rule (`ALONG_A_LINE_IS_IN_BOTH_SIDES`, T1399): in it, along its line (the
    T1392 mark), or the threshold of it inside beyond the 1 m edge zone; a piece just outside the line is examined too.

    Covers lake and wetland nodes as well as stream pieces. The old midpoint pass tested
    ``kind == stream`` only, so 1,750 lakes lying wholly inside a park — plus 44 straddling one — were
    invisible to every ``within(area)`` rule, though a lake inside a park is closed by the same
    regulation. A MINTED waterbody (isolated lake, marsh) has no sidecar geometry at all, so ``extra``
    supplies its FWA polygon keyed by node id; without it exactly the waters that most need an area
    closure — a pond or marsh sitting inside a park — would be the ones the pass could not see.
    Idempotent (won't double-add).

    A CLEAN-CUT AREA (`cutter`: {area name: {blk: [(lo, hi), …]}} — the inside measure intervals
    `clean_cut.resolve_clean_cuts` decided) is NOT tested by overlap for its stream pieces: the cutter
    already said which stretches are inside, and a piece is a member exactly when it lies in one of
    them. A first_last area keeps the overlap test (both sides). A piece that straddles an interval end means a cut the cutter asked for did not happen; it
    is not flagged, it is appended to `straddlers` (area, node id) for the build's gate to refuse.
    Lakes and wetlands are never cut and keep the outline test.

    UNIT LINES (T1474, regions and MU groups): `crossings` ({blk: top of its mouth crossing}, `coast.edge1450_tops`)
    keeps a creek's crossing off the line (`A_CROSSING_IS_NOT_ON_THE_LINE`), a touch is not water along the line
    (`A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`), and a stream piece lying in a STRADDLE of the unit (`straddles`: {area id:
    {blk: [(lo, hi)]}}, `straddle.resolve_straddles`, cut at a and b in the area cut stage) is in it. None = no crossing known: RAISES on a piece carrying one (`crossing_m`).
    """
    import shapely
    from shapely.strtree import STRtree

    from pipeline.atlas.registry import regions as _regions

    extra = extra or {}
    cutter = cutter or {}
    by_blk: dict[str, list[str]] = {}
    if cutter:
        for nid, node in graph.nodes.items():
            if node.kind == NodeKind.stream and node.blk:
                by_blk.setdefault(node.blk, []).append(nid)
    nids, gs, outline = _membership_geoms(graph, geoms, extra)
    if not polys_by_name or (not gs and not cutter):
        return 0
    tree = STRtree(gs) if gs else None
    n = 0

    def _flag(nid: str, name: str) -> int:
        node = graph.nodes[nid]
        if name in node.in_areas:
            return 0
        graph.nodes[nid] = replace(node, in_areas=node.in_areas + (name,))
        return 1

    # (T1493 s13) THE POLYGON LOOP'S FLAGS HELD, then each node replaced once: 2.7 M node copies were one per flag.
    # The same names in the same order (a node's names in flag order, after the ones it had); nothing in the loop
    # reads `in_areas`, and both passes after it (`_claim_unheld_pieces`, `_river_units`) run on the flushed graph.
    pending: dict[str, list[str]] = {}

    def _flag_later(nid: str, name: str) -> int:
        if name in graph.nodes[nid].in_areas:
            return 0
        got = pending.get(nid)
        if got is None:
            pending[nid] = [name]
        elif name in got:
            return 0
        else:
            got.append(name)
        return 1

    from pipeline.atlas.splits.clean_cut import MIN_PIECE_M, SAME_PLACE_M
    from pipeline.common.tolerances import AT_CUT_M

    _stream_by_blk: dict[str, list] = {}

    def by_unit_blk(on):
        """(T1474) the stream pieces of the blue lines a unit's straddles name, sorted."""
        if not _stream_by_blk:
            for nid_, node_ in graph.nodes.items():
                if node_.kind == NodeKind.stream and node_.blk:
                    _stream_by_blk.setdefault(str(node_.blk), []).append(nid_)
        return [(x, graph.nodes[x]) for blk in sorted(on) for x in sorted(_stream_by_blk.get(blk, ()))]

    # (T1474) the pieces that ARE their mouth crossing, lying on a unit line: (index, unit), given the units of the
    # creek above them once the polygon loop is done
    on_line_crossings: list[tuple[int, str]] = []
    # (T1474) {piece: regions} a region line reached only by T1399's 5 m: kept by a piece no region holds otherwise
    touched: dict[str, list[str]] = {}

    for name, poly in polys_by_name.items():
        if poly is None or poly.is_empty:
            continue
        if name in cutter:
            for blk, spans in sorted(cutter.get(name, {}).items()):
                for nid in by_blk.get(blk, ()):
                    node = graph.nodes[nid]
                    lo_, hi_ = node.down_m, node.up_m
                    if any(lo - SAME_PLACE_M <= lo_ and hi_ <= hi + SAME_PLACE_M for lo, hi in spans):
                        n += _flag_later(nid, name)
                    elif any(lo_ < e - SAME_PLACE_M and e + SAME_PLACE_M < hi_
                             for lo, hi in spans for e in (lo, hi)) and straddlers is not None:
                        straddlers.append((name, nid, lo_, hi_, tuple(spans)))
            if tree is None:
                continue
            covered = set(tree.query(poly, predicate="covers"))
            for i in tree.query(poly, predicate="intersects"):     # waterbodies, as for any area
                if graph.nodes[nids[i]].kind == NodeKind.stream:
                    continue
                if i in covered:
                    n += _flag_later(nids[i], name)
                    continue
                part = poly.intersection(gs[i])
                if part.is_empty:
                    continue
                if (_waterbody_overlap_counts(part.area, gs[i].area) if i in outline
                        else part.length > _AREA_MIN_OVERLAP_M or part.area > 0
                        or poly.covers(gs[i])):
                    n += _flag_later(nids[i], name)
            continue
        if tree is None:
            continue
        inside = set(tree.query(poly, predicate="covers"))
        unit = is_unit_line(name)
        near = _near_the_line(tree, poly) if ALONG_A_LINE_IS_IN_BOTH_SIDES else {}
        skip: dict[int, float] = {}
        if unit and ALONG_A_LINE_IS_IN_BOTH_SIDES:
            from shapely.geometry import MultiLineString

            from pipeline.atlas.splits.clean_cut import edge_zone
            for i in sorted(near):
                node = graph.nodes[nids[i]]
                if i in outline or node.kind != NodeKind.stream or not _lineal(gs[i]):
                    continue
                c = crossing_m(node, crossings) if A_CROSSING_IS_NOT_ON_THE_LINE else 0.0
                if c <= 0:
                    continue
                # FWA's crossing top and the piece's cut differ by millimetres (Contact Creek: 86.790 / 86.795)
                if c >= node.up_m - node.down_m - AT_CUT_M and edge_zone(MultiLineString(near[i])).covers(gs[i]):
                    on_line_crossings.append((i, name))      # the piece is its crossing, on the line: not by polygon
                    inside.discard(i)
                    near.pop(i)
                    continue
                skip[i] = c
        for i in inside:
            n += _flag_later(nids[i], name)
        if unit and straddles and straddles.get(name):
            # T1474: the stretch a unit line runs along, a to b, is in both units ("everything between a and b")
            from pipeline.atlas.splits.straddle import in_a_span
            from pipeline.atlas.splits.sliver_gate import SLIVER_M
            on = straddles[name]
            for nid, node in by_unit_blk(on):
                if in_a_span(on.get(str(node.blk)), node.down_m, node.up_m, SLIVER_M):
                    n += _flag_later(nid, name)
        edge: dict = {}
        if ALONG_A_LINE_IS_IN_BOTH_SIDES:
            # a stream piece by the one edge rule (T1399): along the line = both sides, a touch at its end = its own
            shapely.prepare(poly)
            edge = {i: ch for i, ch in near.items()
                    if i not in inside and i not in outline and _lineal(gs[i])}
            for i in sorted(edge):
                along = MIN_PIECE_M if unit and A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE else 0.0
                holds = (lambda m: _regions.holds(name, m, _AREA_MIN_OVERLAP_M))
                if _edge_member(gs[i], poly, edge[i], holds, skip_m=skip.get(i, 0.0), along_m=along):
                    n += _flag_later(nids[i], name)
                elif _regions.is_region(name) and (along or skip.get(i)) and _edge_member(gs[i], poly, edge[i], holds):
                    touched.setdefault(nids[i], []).append(name)
        held_back = {i for i, nm in on_line_crossings if nm == name}
        for i in tree.query(poly, predicate="intersects"):
            if i in inside or i in edge or i in held_back:
                continue
            if ALONG_A_LINE_IS_IN_BOTH_SIDES and i not in outline and _lineal(gs[i]):
                raise RuntimeError(f"border.mark_inside_areas: {nids[i]} reaches {name} but no edge chunk lies near it "
                                   "(outline_chunks missed part of the polygon's edge)")
            part = poly.intersection(gs[i])
            if part.is_empty:
                continue
            if i in outline:
                if _waterbody_overlap_counts(part.area, gs[i].area):
                    n += _flag_later(nids[i], name)
            elif _regions.holds(name, part.length, _AREA_MIN_OVERLAP_M) or part.area > 0:
                n += _flag_later(nids[i], name)   # a REGION needs > SLIVER_M inside (T183)
    for nid, names in pending.items():
        node = graph.nodes[nid]
        graph.nodes[nid] = replace(node, in_areas=node.in_areas + tuple(names))
    # T1474: a crossing on a unit line takes that unit when the creek above it holds it
    n += _crossings_take_the_creeks_units(graph, [(nids[i], nm) for i, nm in on_line_crossings], _flag,
                                          side=lambda nid, nm, i=None: _side(polys_by_name[nm], geoms.get(nid)))
    # T1474: a piece in B.C. whose only region was a touch keeps it (a line along B.C.'s border, which no region is
    # across: never "outside B.C." for it)
    for nid, names in sorted(touched.items()):
        node = graph.nodes[nid]
        if not node.out_of_bc and not any(_regions.is_region(a) for a in node.in_areas):
            for name in names:
                n += _flag(nid, name)
    # T1520: a stream piece inside B.C. that no region holds goes to the region holding most of it
    n += _claim_unheld_pieces(graph, nids, gs, polys_by_name, _flag)
    # T1240: a loop of a river on a unit line is in both units (`A_CHANNEL_TAKES_ITS_RIVERS_UNITS`)
    return n + _river_units(graph, "in_areas", is_unit_line, straddles)


def _crossings_take_the_creeks_units(graph: StreamGraph, pieces: list[tuple[str, str]], flag,
                                     field: str = "in_areas", side=None) -> int:
    """(T1474, `A_CROSSING_IS_NOT_ON_THE_LINE`) each (crossing piece, unit) the polygon loop held back: flagged in the
    unit when the piece above it on its blue line (the creek reaching the shore) holds it in `field`. A crossing with
    no piece above keeps the units `side(piece, unit)` says its middle lies in (`A_LONE_CROSSING_KEEPS_ITS_SIDE`)."""
    n = 0
    for nid, name in sorted(pieces):
        node = graph.nodes[nid]
        above = [graph.edges[k].from_node for k in graph.up_adj.get(nid, ())]
        above = [a for a in above if graph.nodes[a].blk == node.blk and abs(graph.nodes[a].down_m - node.up_m) < 1.0]
        if any(name in getattr(graph.nodes[a], field) for a in above):
            n += flag(nid, name)
        elif not above and A_LONE_CROSSING_KEEPS_ITS_SIDE and side is not None and side(nid, name):
            n += flag(nid, name)
    return n


def _side(poly, g) -> bool:
    """Does `poly` hold the middle of line `g`?"""
    mid = _midpoint(g)
    return mid is not None and poly is not None and poly.covers(mid)




def _claim_unheld_pieces(graph: StreamGraph, nids: list, gs: list, polys_by_name: dict, flag) -> int:
    """(T1520, `regions.UNHELD_PIECE_TO_LARGEST_SHARE`) every stream piece left in no region by the membership pass
    whose midpoint a region polygon covers: flagged in the region(s) holding the most of its length
    (`regions.unheld_claim`). A piece outside every region (outside B.C.) is left alone, for `mark_regionless`."""
    from shapely.strtree import STRtree

    from pipeline.atlas.registry import regions as _regions
    names = sorted(k for k, p in polys_by_name.items() if _regions.is_region(k) and p is not None and not p.is_empty)
    if not names or not gs:
        return 0
    polys = [polys_by_name[k] for k in names]
    rtree = STRtree(polys)
    n = 0
    for i, g in enumerate(gs):
        node = graph.nodes[nids[i]]
        # a piece already outside B.C. (`mark_out_of_bc`) stays outside: a midpoint ON the outline is covered by a
        # region but not contained in the outline, and must not end up in a region and out of B.C. at once
        if node.kind != NodeKind.stream or node.out_of_bc or not _lineal(g) \
                or any(_regions.is_region(a) for a in node.in_areas):
            continue
        hits = [int(j) for j in rtree.query(g, predicate="intersects")]
        mid = _midpoint(g)
        if not hits or mid is None:
            continue
        shares = {names[j]: polys[j].intersection(g).length for j in hits}
        for name in _regions.unheld_claim(shares, any(polys[j].covers(mid) for j in hits)):
            n += flag(nids[i], name)
    return n


def mark_mus(graph: StreamGraph, geoms: dict, mu_polys: dict,
             extra: dict | None = None, stats: dict | None = None,
             crossings: Mapping[str, float] | None = None, straddles: Mapping[str, Mapping] | None = None) -> int:
    """Stamp ``mus`` on every water piece from the wildlife-management-unit polygons.

    The mirror of ``mark_inside_areas``, and deliberately a separate function because the two
    mean different things. ``in_areas`` is membership of a REGULATED area — a park, a reserve,
    a watershed a rule names — and exists only where somebody wrote a regulation. ``mus`` is
    administrative geography: every square metre of BC is in a management unit whether or not
    anything there is regulated.

    That distinction is load-bearing downstream. `mus` may ride on a public tile feature (it
    leaks nothing); `in_areas` may not, because we only carry the areas that are regulated, so
    "this section is in area 7" would be a regulation fact wearing a geometry costume.

    Zone regulations ("in MU 4-5, no bait") resolve through this and nothing else. Before it
    existed, MU came from the synopsis entry, so only named REGULATED water knew its MU —
    precisely the water that does not need a zone rule, since it has its own. Every unnamed
    stream had no MU at all and no zone rule could reach it.

    ``intersects``, not ``covers``: a section is not cut at MU boundaries (they are drawn by a
    ministry and get redrawn; baking one into the geometry would re-cut the atlas on every
    revision), so a section that straddles legitimately belongs to both. Measured province-wide:
    99.14% touch exactly one MU, 16,505 touch two, 196 touch three or more; every piece in B.C. has one (T1399:
    a piece outside B.C. ending on its line has none).
    Where they disagree the app shows the most restrictive and says so.

    A LINE PIECE goes by the one edge rule (`ALONG_A_LINE_IS_IN_BOTH_SIDES`, T1399): in the MU, along its line (the
    T1392 mark), or more than `_AREA_MIN_OVERLAP_M` of it inside beyond the 1 m edge zone; a piece ending on an MU line
    is in its own MU only. A polygon (a minted waterbody) keeps `intersects`. A piece the rule leaves in no MU it
    reaches keeps the MU holding most of its length when it lies in B.C. (`stats["kept_the_mu_holding_most"]`), and
    none when it lies outside B.C. (`node.out_of_bc`, set by the border pass; `A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE`,
    `stats["outside_every_mu"]`). Each is recorded in `stats["mu_fallback"]` (`write_mu_fallback` writes it as
    `MU_FALLBACK_FILE`): no silent pick, no silent drop.

    AN MU LINE IS A UNIT LINE (T1474 review 2026-12-13, owner "cut everywhere"): its mouth crossing is not on the line
    (`crossings`, `A_CROSSING_IS_NOT_ON_THE_LINE`; a crossing piece takes the MU of the creek above it, or of its side,
    `A_LONE_CROSSING_KEEPS_ITS_SIDE`), a touch is not along it (`A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`), and a river the
    line runs along is cut at a and b (`build._cut_mu_straddles`): the stretch between, and a channel joining between a
    and b, is in both MUs (`straddles`: {MU id: {blk: [(a, b)]}}). An MU is not cut where a river crosses its line, so a
    piece crossing it is still in both. None crossings: RAISES on a piece carrying one (`crossing_m`).
    """
    from pipeline.atlas.splits.clean_cut import MIN_PIECE_M
    from pipeline.atlas.splits.sliver_gate import SLIVER_M
    from pipeline.atlas.splits.straddle import in_a_span
    from pipeline.common.tolerances import AT_CUT_M
    from shapely.strtree import STRtree

    extra = extra or {}
    nids: list = []
    gs: list = []
    for nid, node in graph.nodes.items():
        g = geoms.get(nid)
        if g is None:
            g = extra.get(nid)
        if g is not None and not g.is_empty:
            nids.append(nid)
            gs.append(g)
    if not gs or not mu_polys:
        return 0
    import shapely

    tree = STRtree(gs)
    n = 0

    def _stamp(i: int, mu: str) -> int:
        node = graph.nodes[nids[i]]
        if mu in node.mus:
            return 0
        graph.nodes[nids[i]] = replace(node, mus=node.mus + (mu,))
        return 1
    reached: dict[int, list[str]] = {}         # a line piece the edge rule left out of an MU it reaches
    index = {nid: i for i, nid in enumerate(nids)}
    held_back: list[tuple[str, str]] = []      # (T1474) crossing pieces on an MU line: (node, MU)
    by_blk: dict[str, list[int]] = {}
    if straddles:
        for i, nid in enumerate(nids):
            node = graph.nodes[nid]
            if node.kind == NodeKind.stream and node.blk:
                by_blk.setdefault(str(node.blk), []).append(i)
    for mu, poly in mu_polys.items():
        if poly is None or poly.is_empty:
            continue
        if not ALONG_A_LINE_IS_IN_BOTH_SIDES:
            for i in tree.query(poly, predicate="intersects"):
                n += _stamp(i, mu)
            continue
        shapely.prepare(poly)
        inside = set(tree.query(poly, predicate="covers").tolist())
        near = _near_the_line(tree, poly)
        skip: dict[int, float] = {}
        held: set[int] = set()
        if A_CROSSING_IS_NOT_ON_THE_LINE:
            from shapely.geometry import MultiLineString

            from pipeline.atlas.splits.clean_cut import edge_zone
            for i in sorted(near):
                node = graph.nodes[nids[i]]
                if node.kind != NodeKind.stream or not _lineal(gs[i]):
                    continue
                c = crossing_m(node, crossings)
                if c <= 0:
                    continue
                if c >= node.up_m - node.down_m - AT_CUT_M and edge_zone(MultiLineString(near[i])).covers(gs[i]):
                    held.add(i)
                    held_back.append((nids[i], mu))
                    if poly.intersects(gs[i]):
                        reached.setdefault(i, []).append(mu)
                    continue
                skip[i] = c
        inside -= held
        edge = {i: ch for i, ch in near.items() if i not in inside and i not in held and _lineal(gs[i])}
        for i in sorted(inside):
            n += _stamp(i, mu)
        for blk, spans in sorted((straddles or {}).get(mu, {}).items()):
            for i in by_blk.get(str(blk), ()):
                node = graph.nodes[nids[i]]
                if in_a_span(spans, node.down_m, node.up_m, SLIVER_M):
                    n += _stamp(i, mu)
        for i in sorted(edge):
            along = MIN_PIECE_M if A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE else 0.0
            if _edge_member(gs[i], poly, edge[i], lambda m: m > _AREA_MIN_OVERLAP_M, skip_m=skip.get(i, 0.0),
                            along_m=along):
                n += _stamp(i, mu)
            elif poly.intersects(gs[i]):
                reached.setdefault(i, []).append(mu)
        for i in tree.query(poly, predicate="intersects").tolist():
            if i in inside or i in edge or i in held:
                continue
            if _lineal(gs[i]):
                raise RuntimeError(f"border.mark_mus: {nids[i]} reaches MU {mu} but no edge chunk lies near it "
                                   "(outline_chunks missed part of the polygon's edge)")
            n += _stamp(i, mu)                  # a polygon keeps `intersects`
    # T1474: a crossing on an MU line takes the creek's MU (or its side's, when no creek piece lies above it)
    n += _crossings_take_the_creeks_units(
        graph, held_back, lambda nid, mu: _stamp(index[nid], mu), field="mus",
        side=lambda nid, mu: _side(mu_polys[mu], gs[index[nid]]))
    # A PIECE THE RULE LEAVES IN NO MU keeps the MU holding most of its length (the first by id on a tie) when it lies
    # in B.C., however much of it lies past every MU (a mouth past the coast line): no zone rule drops in B.C. A piece
    # the border pass put outside B.C. keeps none (`A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE`). Every one is recorded.
    for i in sorted(reached):
        if graph.nodes[nids[i]].mus:
            continue
        held = sorted(((mu_polys[mu].intersection(gs[i]).length, mu) for mu in reached[i]), key=lambda t: (-t[0], t[1]))
        outside = max(0.0, gs[i].length - sum(m for m, _ in held))     # MUs tile B.C. without overlap
        best = None if A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE and graph.nodes[nids[i]].out_of_bc else held[0][1]
        if best is not None:
            n += _stamp(i, best)
        if stats is not None:
            key = "kept_the_mu_holding_most" if best is not None else "outside_every_mu"
            stats[key] = stats.get(key, 0) + 1
            stats.setdefault("mu_fallback", []).append({
                "node": nids[i], "kept": best, "length_m": round(gs[i].length, 3),
                "in_each_mu_m": {mu: round(m, 3) for m, mu in sorted(held, key=lambda t: t[1])},
                "outside_every_mu_m": round(outside, 3),
                "tie_by_id": best is not None and len(held) > 1 and held[1][0] == held[0][0]})
    # T1240: NOT the single management units by their pieces (a PROPOSED default, `A_CHANNEL_TAKES_ITS_RIVERS_UNITS`):
    # they are not cut where a river crosses them, so a long main-line piece crossing an MU line holds both and its
    # loops would take an MU they do not lie in (2,894 loop pieces, 2,624 km on the live atlas). T1474 (owner
    # 2026-12-13, "the side channels in the straddling section"): a loop joining the river between a and b of an MU
    # straddle takes that MU; otherwise a loop's MUs stay by touch.
    return n + _river_units(graph, "mus", lambda v: True, straddles, own=False)


#: POLICY (T1399, owner answer A 2026-12-04: "one end touching like kluskoil or mu touch only get one", its own side):
#: a piece the one edge rule leaves in no MU it reaches keeps NONE when the border pass put it outside B.C.
#: (`out_of_bc`, where B.C. rules do not apply): it only ends on the province's line, and its own side has no MU. One
#: in B.C. always keeps the MU holding most of it, so no zone rule drops there (review: geometry alone cannot tell). Measured on the side atlas t1399 (2026-12-04): all 434
#: such pieces were `out_of_bc` and in no region (the Kootenay's 263 km U.S. loop, the Tatshenshini in Alaska); live
#: gave 238 of them the MU they touch and 196 none, by millimetre rounding. False = the mutation pin: every such
#: piece keeps the MU holding most of it.
A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE = True

#: The record of every piece the one edge rule left in no MU it reaches, and what `mark_mus` gave it (T1399): the
#: builder says what it decided (AGENTS rule 12). Written into the atlas's out dir by the build.
MU_FALLBACK_FILE = "mu_fallback.json"


def write_mu_fallback(out_dir, rows: list[dict]) -> Path:
    """Write `mark_mus`'s `stats["mu_fallback"]` rows as `MU_FALLBACK_FILE` in `out_dir` (sorted by node, no clock)."""
    import json
    p = Path(out_dir) / MU_FALLBACK_FILE
    rows = sorted(rows, key=lambda r: r["node"])
    p.write_text(json.dumps({"_about": "T1399: each piece the one edge rule (`border.ALONG_A_LINE_IS_IN_BOTH_SIDES`) "
                             "left in no management unit it reaches: it keeps the MU holding most of its length, "
                             "or none when it lies outside B.C. (`kept` null, `out_of_bc`; "
                             "`border.A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE`); `tie_by_id` true = equal lengths, the "
                             "first MU id kept. Written by the atlas build (`border.write_mu_fallback`); read by people.",
                             "pieces": len(rows), "rows": rows}, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    return p


def load_mu_polys(source, bbox=None) -> dict:
    """{"2-8": (Multi)Polygon} from the source tree's `wildlife_management_units` layer. 225 units province-wide."""
    import geopandas as gpd
    kw: dict = {"engine": "pyogrio"}
    if bbox is not None:
        kw["bbox"] = tuple(bbox)
    path, layer = source.require("wildlife_management_units")
    g = gpd.read_file(path, layer=layer, **kw)
    out: dict = {}
    for _, row in g.iterrows():
        mu = str(row.get("WILDLIFE_MGMT_UNIT_ID") or "").strip()
        geom = row.geometry
        if mu and geom is not None and not geom.is_empty:
            out[mu] = geom.union(out[mu]) if mu in out else geom
    return out


def apply_border(fwa, graph: StreamGraph, geoms: dict, chains: list[BlkChain],
                 fid_index: Optional[dict] = None, prof=None,
                 cuts_out: Optional[dict] = None,
                 inside_out: Optional[dict] = None) -> tuple[int, int]:
    """Full border pass: outline -> split cross-border BLKs -> flag out-of-BC pieces.
    Returns (n_border_splits, n_pieces_flagged). Call BEFORE curated splits so their points can
    pick up the border boundaries. Meaningful on province-scale builds; on a small inland bbox
    no BLK reaches the border so it is a no-op.

    ``prof`` (optional Profiler) attributes the ~28-min stage to outline load / split-point search /
    graph cut / out-of-BC flag; pass one or set env ``PIPELINE_PROFILE=1``."""
    from pipeline.atlas.splits.sectionizer import split_graph_at
    from pipeline.common.utils.profiling import Profiler
    prof = prof or Profiler()

    with prof.phase("bc_outline (load/union)"):
        outline = bc_outline(fwa)
    if outline is None:
        return 0, 0
    with prof.phase("border_split_points"):
        pts = border_split_points(chains, outline, prof=prof, inside_out=inside_out)
    with prof.phase("split_graph_at"):
        if pts:
            split_graph_at(graph, geoms, pts, fid_index)
    if cuts_out is not None:          # {blk: [measures]} — the region cutter defers to these
        for p in pts:
            cuts_out.setdefault(p.blk, []).append(p.route_measure)
    with prof.phase("mark_out_of_bc"):
        flagged = mark_out_of_bc(graph, geoms, outline, blks={p.blk for p in pts})
    prof.report("border")
    return len(pts), flagged


def main(argv: list[str] | None = None) -> None:
    """`river-units --atlas DIR [--out DIR]`: write the class-1 record a built atlas's graph carries."""
    import argparse

    from pipeline.common.io.serialize import read_artifact
    ap = argparse.ArgumentParser(description="T1240: the loops that took their river's unit lines, from graph.pkl")
    ap.add_argument("what", choices=["river-units"])
    ap.add_argument("--atlas", required=True, type=Path)
    ap.add_argument("--out", type=Path, help="where to write river_units.json (default: --atlas)")
    a = ap.parse_args(argv)
    print(write_river_units(read_artifact(str(a.atlas / "graph.pkl")), a.out or a.atlas))


if __name__ == "__main__":
    main()
