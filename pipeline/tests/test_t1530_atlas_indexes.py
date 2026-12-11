"""T1530 (data build speed round 2), the atlas lane: every index or shortcut kept to save time gives what the plain
computation gives, in the same order. Synthetic, no data.

  * N5 `added_lakes.ingest.apply_to_fids`: one bulk tree query, regrouped per fid == one query per fid.
  * N5 `added_streams.ingest._fwa_node_for_measure` / `_mouth_node` / `_head_node` with the node index == the scan.
  * N4 `shore.LowestLines` == the lowest chain per blk of `shore.graph_lines`; `clean_cut.on_edge` with the prepared
    "never meets" test == the overlay alone.
"""
from __future__ import annotations

import random

import shapely
from shapely.geometry import LineString, Polygon

from pipeline.atlas.graph.blk_chains import FidRow
from pipeline.atlas.splits import clean_cut as CC
from pipeline.atlas.splits import shore as SH
from pipeline.atlas.waters.added_lakes import ingest as lakes_ingest
from pipeline.atlas.waters.added_streams import ingest as streams_ingest
from pipeline.common.models import NodeKind, StreamGraph, StreamNode


# ---------------------------------------------------------------- N5: added lakes


def _fid(i, geom, blk="B"):
    return FidRow(fid=str(i), blk=blk, wsc="w", edge_type="", wbk="", gnis_id="", gnis_name="",
                  stream_order=1, stream_magnitude=1, down_m=float(i), up_m=float(i + 1), geometry=geom,
                  down_node="", up_node="")


def _old_apply(fids, shapes):
    """`apply_to_fids` as it was before T1530: one tree query per fid (its majority loop, verbatim)."""
    import geopandas as gpd
    claimed: dict = {}
    idx = gpd.GeoSeries([g for _w, _k, _n, g in shapes], crs=3005).sindex
    for row in fids:
        geom = getattr(row, "geometry", None)
        if geom is None or geom.is_empty:
            continue
        for j in idx.query(geom, predicate="intersects"):
            wbk, _kind, _name, poly = shapes[j]
            if geom.intersection(poly).length > geom.length / 2:
                row.wbk = wbk
                claimed.setdefault(wbk, []).append(row.fid)
                break
    return claimed


def _lake_world(seed):
    rnd = random.Random(seed)
    # OVERLAPPING lakes on purpose: a fid with a majority in two of them is claimed by the first the query lists,
    # so the order of the hits is what is pinned
    shapes = []
    for k in range(25):
        x, y, r = rnd.uniform(0, 1000), rnd.uniform(0, 1000), rnd.uniform(20, 120)
        shapes.append((f"-{k + 1}", "lake", f"L{k}", shapely.Point(x, y).buffer(r)))
    shapes.append(("-99", "lake", "big", Polygon([(300, 300), (700, 300), (700, 700), (300, 700)])))
    shapes.append(("-98", "lake", "big twin", Polygon([(300, 300), (700, 300), (700, 700), (300, 700)])))
    fids = []
    for i in range(3000):
        x, y = rnd.uniform(0, 1000), rnd.uniform(0, 1000)
        dx, dy = rnd.uniform(-60, 60), rnd.uniform(-60, 60)
        g = None if i % 97 == 0 else LineString() if i % 89 == 0 else LineString([(x, y), (x + dx, y + dy)])
        fids.append(_fid(i, g))
    return fids, shapes


def test_n5_the_bulk_query_claims_what_the_one_by_one_query_claimed(monkeypatch):
    for seed in range(4):
        fids_old, shapes = _lake_world(seed)
        fids_new, _ = _lake_world(seed)
        want = _old_apply(fids_old, shapes)
        monkeypatch.setattr(lakes_ingest, "_shapes", lambda lakes, _s=shapes: _s)
        got = lakes_ingest.apply_to_fids(fids_new, [{"wbk": w, "props": {}} for w, *_ in shapes])
        assert got == want and list(got) == list(want), seed
        assert [r.wbk for r in fids_new] == [r.wbk for r in fids_old], seed
        assert want, "the world claims nothing: the test proves nothing"
        # the twins tie on every fid in them: which wins is the order of the hits
        assert any(r.wbk in ("-99", "-98") for r in fids_old), "the twin lakes never tie: the order is not exercised"


def test_n5_the_bulk_query_lists_hits_in_the_single_query_order():
    """The bulk tree query, regrouped by input, lists each input's hits in the order the single query lists them."""
    import geopandas as gpd
    import numpy as np
    fids, shapes = _lake_world(7)
    idx = gpd.GeoSeries([g for *_x, g in shapes], crs=3005).sindex
    geoms = [r.geometry for r in fids if r.geometry is not None and not r.geometry.is_empty]
    qi, ti = idx.query(np.array(geoms, dtype=object), predicate="intersects")
    bulk: dict = {}
    for q, t in zip(qi.tolist(), ti.tolist()):
        bulk.setdefault(q, []).append(t)
    single = {q: idx.query(g, predicate="intersects").tolist() for q, g in enumerate(geoms)}
    assert bulk == {q: v for q, v in single.items() if v}
    assert list(bulk) == sorted(bulk)


# ---------------------------------------------------------------- N5: added streams


def _node(nid, blk, down, up, kind=NodeKind.stream):
    return StreamNode(node_id=nid, kind=kind, blk=blk, down_m=float(down), up_m=float(up), length_m=float(up - down))


def _stream_graph():
    g = StreamGraph()
    rnd = random.Random(3)
    for b in range(40):
        blk = str(1000 + b)
        cuts = sorted(rnd.sample(range(10, 990), rnd.randint(0, 5)))
        ms = [0, *cuts, 1000]
        order = list(zip(ms, ms[1:]))
        rnd.shuffle(order)                                       # graph order is not measure order
        for d, u in order:
            if rnd.random() < 0.1:
                continue                                         # a gap: a measure no piece holds
            g.nodes[f"{blk}:{d}"] = _node(f"{blk}:{d}", int(blk) if b % 5 == 0 else blk, d, u)
        g.nodes[f"lake{b}"] = _node(f"lake{b}", blk, 0, 1000, kind=NodeKind.lake)
    return g


def test_n5_the_node_index_answers_what_the_scan_answered():
    g = _stream_graph()
    idx = streams_ingest._stream_nodes_by_blk(g)
    for b in range(-1, 42):
        blk = str(1000 + b)
        for m in (-5.0, 0.0, 3.0, 10.0, 500.0, 777.7, 999.999999, 1000.0, 1200.0):
            assert (streams_ingest._fwa_node_for_measure(g, blk, m, idx)
                    == streams_ingest._fwa_node_for_measure(g, blk, m)), (blk, m)
        assert streams_ingest._mouth_node(g, blk, idx) == streams_ingest._mouth_node(g, blk)
        assert streams_ingest._head_node(g, blk, idx) == streams_ingest._head_node(g, blk)


# ---------------------------------------------------------------- N4: the coast cut's lines


def _shore_world():
    g = StreamGraph()
    geoms = {}
    rnd = random.Random(11)
    for b in range(30):
        blk = f"S{b:02d}"
        ms = [0.0]
        while ms[-1] < 900:
            ms.append(ms[-1] + rnd.choice([50.0, 120.0, 300.0]))
        pieces = list(zip(ms, ms[1:]))
        if b % 3 == 0 and len(pieces) > 2:
            pieces[1] = (pieces[1][0] + 40.0, pieces[1][1])       # a lake run: a gap between two groups
        names = [f"{blk}:{int(d)}" for d, _u in pieces]
        for nid, (d, u) in sorted(zip(names, pieces), key=lambda p: rnd.random()):
            g.nodes[nid] = _node(nid, blk, d, u)
            r = rnd.random()
            if r < 0.1:
                continue                                          # no geometry
            geoms[nid] = (LineString() if r < 0.15 else
                          LineString([(b * 10.0, d), (b * 10.0 + 1, (d + u) / 2), (b * 10.0, u)]))
    g.nodes["W:0"] = _node("W:0", "S03", 0, 10, kind=NodeKind.lake)
    return g, geoms


def test_n4_the_lazy_lines_are_the_lowest_of_graph_lines():
    g, geoms = _shore_world()
    want: dict = {}
    for c in SH.graph_lines(g, geoms):
        if not c.geometry.is_empty and (c.blk not in want or c.mouth_measure < want[c.blk].mouth_measure):
            want[c.blk] = c
    lazy = SH.LowestLines(g, geoms)
    for blk in [*sorted({n.blk for n in g.nodes.values()}), "nope"]:
        assert (blk in lazy) == (blk in want), blk
        a, b = lazy.get(blk), want.get(blk)
        assert (a is None) == (b is None), blk
        if a is not None:
            assert vars(a).keys() == vars(b).keys()
            assert {k: v for k, v in vars(a).items() if k != "geometry"} == \
                   {k: v for k, v in vars(b).items() if k != "geometry"}, blk
            assert shapely.equals_exact(a.geometry, b.geometry, 0.0) and a.geometry.wkb == b.geometry.wkb
            assert lazy[blk] is a
    assert len(want) > 20 and any(c.lo_end is not None for c in want.values())


def _old_on_edge(g, zone, min_m=CC.DIP_M):
    """`clean_cut.on_edge` before T1530 (the overlay alone, no prepared test), verbatim."""
    if g.geom_type == "MultiLineString":
        got, at = [], 0.0
        for p in g.geoms:
            got += [(at + a, at + b) for a, b in _old_on_edge(p, zone, min_m)]
            at += p.length
        return got
    part = g.intersection(zone)
    if part.is_empty:
        return []
    out = []
    for p in (part.geoms if hasattr(part, "geoms") else [part]):
        if p.is_empty or p.geom_type != "LineString":
            continue
        a, b = sorted(g.project(shapely.Point(xy)) for xy in (p.coords[0], p.coords[-1]))
        out.append((a, b))
    L = g.length

    def along(a, b):
        return b - a >= min_m and g.interpolate(a).distance(g.interpolate(b)) >= min_m
    keep = []
    for a, b in CC._merge(out):
        if not along(a, b):
            continue
        at_mouth, at_source = a <= CC.SAME_PLACE_M, b >= L - CC.SAME_PLACE_M
        if CC.AN_APPROACH_IS_NOT_ON_EDGE and at_mouth != at_source:
            if not (along(a + min_m, b) if at_mouth else along(a, b - min_m)):
                continue
        keep.append((a, b))
    return keep


def test_n4_on_edge_with_the_prepared_test_marks_what_the_overlay_marked():
    rnd = random.Random(5)
    park = Polygon([(0, 0), (400, 0), (400, 300), (200, 320), (0, 300)])
    zone = CC.edge_zone(park.boundary)
    lines = []
    for _ in range(400):
        x, y = rnd.uniform(-100, 500), rnd.uniform(-100, 420)
        pts = [(x, y)]
        for _k in range(rnd.randint(1, 6)):
            x, y = x + rnd.uniform(-80, 80), y + rnd.uniform(-80, 80)
            pts.append((x, y))
        lines.append(LineString(pts))
    lines += [LineString([(0, -0.5), (0, 50), (0.3, 120)]),        # along the edge
              LineString([(50, 50), (60, 60)]),                    # inside, never near
              LineString([(-50, 150), (50, 150)]),                 # across
              shapely.MultiLineString([[(0, -0.5), (0, 50)], [(50, 50), (60, 60)]])]
    assert [CC.on_edge(ln, zone) for ln in lines] == [_old_on_edge(ln, zone) for ln in lines]
    assert sum(1 for ln in lines if CC.on_edge(ln, zone)) >= 2
    assert sum(1 for ln in lines if not zone.intersects(ln)) > 50
