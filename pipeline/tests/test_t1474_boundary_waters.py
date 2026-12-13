"""T1474: BOUNDARY WATERS. A water touching a region line is not in the region across it; a water ON the line is in both.

The 0.12.0 candidate's binding diff (2026-12-09, maps in `tickets/T1474-files/`) gave waters lying in one region the
neighbour region's base rules. The T1399 edge rule (`border.ALONG_A_LINE_IS_IN_BOTH_SIDES`, 2026-12-04) counted any
5 m along a region line as "on the line", so three things a region line does near a water read as a boundary river:

  * a creek's MOUTH CROSSING (FWA edge 1450, drawn across the water it enters) lying on the line drawn down the river it
    enters: the Cheslatta (110 m of crossing on the 6 / 7A line), Contact Creek (86 m, 6 / 7B), a Region 2 tributary
    (119 m, 2 / 3). The crossing is the receiving water's place, not the creek's (`border.A_CROSSING_IS_NOT_ON_THE_LINE`);
  * a TOUCH: the 7A line meeting the Rainbow for 7 m in the middle of a 22 km piece. Along a unit line means a stretch
    of `clean_cut.MIN_PIECE_M` or half the piece (`border.A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE`);
  * a CHANNEL takes every region its river's pieces are in (T1240, RULINGS Z15), so the Rainbow's channels went with
    the touched piece. With the touch no longer "on the line", they take nothing.

The West Road and the Wolverine, drawn on the 5 / 7A and 5 / 6 lines, stay in both. Synthetic geometry first; then the
owner's named waters from their real geometry (`fixtures/t1474_boundary_waters.json`,
`python -m pipeline.tools.audit.boundary_waters_fixture`).

        Region 5 (WEST)        x = 1000        Region 7A (EAST)
"""
from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from shapely import wkt
from shapely.geometry import LineString, Point, box
from shapely.ops import substring

from pipeline.atlas.splits import border as BD
from pipeline.atlas.splits import straddle as ST
from pipeline.common.models.graph import node_with
from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode

WEST, EAST = box(0, 0, 1000, 5000), box(1000, 0, 2000, 5000)
REGIONS = {"area:region:5": WEST, "area:region:7a": EAST}
FIXTURE = Path(__file__).parent / "fixtures" / "t1474_boundary_waters.json"


def _world(pieces, edges=(), wsc="500"):
    """`pieces`: (blk, lo, coords, edge types); a node per piece, `blk:lo`, measures by length from `lo`."""
    nodes, geoms = {}, {}
    for blk, lo, coords, types in pieces:
        g = LineString(coords)
        nid = f"{blk}:{lo}"
        nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, wsc=wsc, down_m=lo, up_m=lo + g.length,
                                length_m=g.length, edge_types=tuple(types))
        geoms[nid] = g
    return _graph(nodes, edges), geoms


def _graph(nodes, edges):
    fe = [FlowEdge(a, b, 0.0) for a, b in edges]
    g = StreamGraph(nodes=nodes, edges=fe)
    for i, e in enumerate(fe):
        g.down_adj.setdefault(e.from_node, []).append(i)
        g.up_adj.setdefault(e.to_node, []).append(i)
    return g


def _regions(g, nid):
    return {a[len("area:region:"):] for a in g.nodes[nid].in_areas if a.startswith("area:region:")}


# ============================================================================ the four shapes, synthetic

def test_a_line_inside_one_region_ending_on_the_line_is_in_that_region_only():
    g, geoms = _world([("P", 0, [(500, 500), (1000, 500)], ["1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "P:0") == {"5"}


@pytest.mark.parametrize("x", [1000 - 0.0003, 1000.0, 1000 + 0.0003])
def test_a_boundary_river_is_in_both_regions(x):
    """The West Road on the 5 / 7A line, whichever side a millimetre of rounding puts it."""
    g, geoms = _world([("R", 0, [(x, 100), (x, 3100)], ["1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "R:0") == {"5", "7a"}


def test_a_line_crossing_the_line_is_in_each_region_on_its_own_side():
    """Cut where it crosses (the atlas cuts every region crossing): each piece in the region it lies in."""
    g, geoms = _world([("C", 0, [(500, 700), (1000, 700)], ["1000"]), ("C", 500, [(1000, 700), (1500, 700)], ["1000"])],
                      edges=[("C:500", "C:0")])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "C:0") == {"5"} and _regions(g, "C:500") == {"7a"}


@pytest.mark.parametrize("x", [1000 - 0.003, 1000 + 0.003])
def test_a_creek_whose_mouth_crossing_lies_on_the_line_is_in_its_own_region(x, monkeypatch):
    """The Cheslatta: FWA draws its 110 m mouth crossing (1450) across the Nechako on the 6 / 7A line; the creek above
    lies wholly in Region 6. The crossing is the river's water, not the creek on the line. The switch off: both."""
    piece = [(x, 1000), (x, 1110), (600, 1400)]                     # 110 m of crossing on the line, then west
    g, geoms = _world([("K", 0, piece, ["1450", "1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={"K": 110.0})
    assert _regions(g, "K:0") == {"5"}
    monkeypatch.setattr(BD, "A_CROSSING_IS_NOT_ON_THE_LINE", False)
    g, geoms = _world([("K", 0, piece, ["1450", "1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={"K": 110.0})
    assert _regions(g, "K:0") == {"5", "7a"}


@pytest.mark.parametrize("x", [1000 - 0.0005, 1000 + 0.0005])
def test_a_crossing_piece_lying_on_the_line_takes_the_region_of_the_creek_above_it(x):
    """Contact Creek: its mouth crossing is a piece of its own (86 m), wholly on the 6 / 7B line and millimetres inside
    Region 6; the creek above lies in 7B. The crossing takes the creek's region, whichever side rounding puts it."""
    g, geoms = _world([("Q", 0, [(x, 1000), (x, 1086)], ["1450"]),
                       ("Q", 86, [(x, 1086), (1400, 1300)], ["1000"])], edges=[("Q:86", "Q:0")])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={"Q": 86.0})
    assert _regions(g, "Q:86") == {"7a"} and _regions(g, "Q:0") == {"7a"}


def test_a_crossing_a_few_millimetres_short_of_its_piece_is_still_the_whole_piece():
    """Contact Creek on the atlas: FWA's crossing top is 86.790 m, the piece cut at 86.795 m. Within a cut (1 m) of
    its top, the piece is its crossing: it still takes the creek's region (the first side atlas run gave it Region 6
    by the share of its length, T1520's claim)."""
    x = 1000 - 0.0005
    g, geoms = _world([("Q", 0, [(x, 1000), (x, 1086)], ["1450"]),
                       ("Q", 86, [(x, 1086), (1400, 1300)], ["1000"])], edges=[("Q:86", "Q:0")])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={"Q": 85.995})
    assert _regions(g, "Q:0") == {"7a"}


def test_a_piece_whose_only_region_is_a_touch_keeps_it():
    """A line outside the regions (past B.C.'s border, which no region lies across) running 50 m along a region's
    edge: the touch is its only region and it keeps it, as before T1474, never left in none ("outside B.C.")."""
    only = {"area:region:5": WEST}
    g, geoms = _world([("B", 0, [(1100, 2000), (1000.2, 2010), (1000.2, 2060), (1100, 2070), (1200, 2300)], ["1000"])])
    BD.mark_inside_areas(g, geoms, only, crossings={})
    assert _regions(g, "B:0") == {"5"}


def test_a_touch_in_the_middle_of_a_long_piece_is_not_along_the_line(monkeypatch):
    """The Rainbow: the 7A line meets a 22 km piece in 7B for 7 m. A touch, not a boundary river. The switch off:
    both again (any 5 m)."""
    touch = [(1800, 0), (1000.3, 2000), (1000.3, 2007), (1800, 4000)]
    g, geoms = _world([("T", 0, touch, ["1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "T:0") == {"7a"}
    monkeypatch.setattr(BD, "A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE", False)
    g, geoms = _world([("T", 0, touch, ["1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "T:0") == {"5", "7a"}


def test_a_short_piece_mostly_along_the_line_is_on_it():
    """A 60 m piece of a boundary river, 50 m of it along the line: on it, in both (half the piece is enough)."""
    g, geoms = _world([("S", 0, [(1010, 2000), (1000.2, 2002), (1000.2, 2052)], ["1000"])])
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "S:0") == {"5", "7a"}


def test_a_channel_takes_its_rivers_regions_at_any_distance_and_nothing_from_a_touch(monkeypatch):
    """RULINGS Z15 (T1240) stands: a channel of a river on the line is in both regions however far from the line it
    lies (the West Road's and Wolverine's channels, 0.3-7.6 km from the 5 / 7A line). A river that only TOUCHES the
    line is in one region, so its channel takes nothing (the Rainbow's two channels). The touch switch off: the touched
    river is in both again and so is its channel."""
    on_line = [(1000.0003, 0), (1000.0003, 3000)]
    channel_far = [(1000.0003, 500), (1600, 700), (1000.0003, 900)]      # 600 m out
    touched = [(1800, 0), (1000.3, 2000), (1000.3, 2007), (1800, 4000)]
    channel_t = [(1700, 400), (1900, 500), (1700, 600)]

    def _other_water(g):
        for nid in ("T:0", "C:0"):                                   # the touched river is another water
            g.nodes[nid] = node_with(g.nodes[nid], wsc="600")

    def world():
        return _world([("R", 0, on_line, ["1250"]), ("F", 0, channel_far, ["1350"]),
                       ("T", 0, touched, ["1250"]), ("C", 0, channel_t, ["1350"])],
                      edges=[("R:0", "F:0"), ("F:0", "R:0"), ("T:0", "C:0"), ("C:0", "T:0")])
    g, geoms = world()
    _other_water(g)
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "R:0") == {"5", "7a"} and _regions(g, "F:0") == {"5", "7a"}
    assert _regions(g, "T:0") == {"7a"} and _regions(g, "C:0") == {"7a"}
    monkeypatch.setattr(BD, "A_TOUCH_IS_NOT_ALONG_A_UNIT_LINE", False)
    g, geoms = world()
    _other_water(g)
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={})
    assert _regions(g, "C:0") == {"5", "7a"}


def test_a_park_line_keeps_the_five_metre_mark():
    """Only the unit lines (regions, MU groups) read a touch differently: a park still takes 50 m along its line
    (T1399, `test_edge_membership`), and so a 7 m touch along it."""
    touch = [(1800, 0), (1000.3, 2000), (1000.3, 2007), (1800, 4000)]
    g, geoms = _world([("T", 0, touch, ["1000"])])
    BD.mark_inside_areas(g, geoms, {"area:park:p": WEST}, crossings={})
    assert "area:park:p" in g.nodes["T:0"].in_areas


# ============================================================================ the straddle, a to b (owner 2026-12-13)

def _chain(blk, lo, g):
    return SimpleNamespace(blk=blk, geometry=g, mouth_measure=float(lo), waterbody_runs=())


def _cut(nodes, geoms, edges, polys, crossings):
    """What the atlas does, on a few pieces: `straddle.resolve_straddles` on each piece as its own line, the piece cut at
    a and b, each edge to a cut piece moved to the part its other end meets. Returns (graph, geoms, spans)."""
    spans: dict = {}
    out_nodes, out_geoms, part_of = {}, {}, {}
    for nid in sorted(nodes):
        n, g = nodes[nid], geoms[nid]
        pts, sp = ST.resolve_straddles(polys, [_chain(n.blk, n.down_m, g)], crossings, existing={})
        for name, by in sp.items():
            for blk, iv in by.items():
                spans.setdefault(name, {}).setdefault(blk, []).extend(iv)
        cuts = sorted({p.route_measure - n.down_m for p in pts})
        bounds = [0.0] + [c for c in cuts if 0 < c < g.length] + [g.length]
        part_of[nid] = []
        for lo, hi in zip(bounds, bounds[1:]):
            pid = f"{n.blk}:{int(n.down_m + lo)}" if lo else nid
            out_nodes[pid] = node_with(n, node_id=pid, down_m=n.down_m + lo, up_m=n.down_m + hi, length_m=hi - lo)
            out_geoms[pid] = substring(g, lo, hi)
            part_of[nid].append(pid)

    def nearest(nid, pt):
        return min(part_of[nid], key=lambda q: out_geoms[q].distance(pt))
    new_edges = []
    for u, v in edges:
        # the water flows u -> v: it leaves u at u's mouth end and enters v at v's top end
        pu, pv = Point(geoms[u].coords[0]), Point(geoms[v].coords[-1])
        new_edges.append((nearest(u, pv), nearest(v, pu)))
    return _graph(out_nodes, new_edges), out_geoms, spans, part_of


def _units(g, nid):
    got = set()
    for a in g.nodes[nid].in_areas:
        if a.startswith("area:region:"):
            got.add(a[len("area:region:"):])
        elif a.startswith("area:mu_group:"):
            got.add(a[len("area:"):])
    return got


def _straddle_world(extra=(), edges=()):
    """A river R in Region 7A drawn ON the x = 1000 line from y = 1000 to 2000 (a to b), in 7A below and above it."""
    river = [(1300, 0), (1000.0003, 1000), (1000.0003, 2000), (1300, 3000)]
    return _world([("R", 0, river, ["1250"])] + list(extra), edges=edges)


def test_the_straddle_is_cut_at_a_and_b_and_only_it_is_in_both(monkeypatch):
    g0, geoms0 = _straddle_world()
    g, geoms, spans, parts = _cut(g0.nodes, geoms0, [], dict(REGIONS), {})
    assert len(parts["R:0"]) == 3
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={}, straddles=spans)
    lower, mid, upper = sorted(parts["R:0"], key=lambda p: g.nodes[p].down_m)
    assert _regions(g, mid) == {"5", "7a"} and abs(g.nodes[mid].length_m - 1000) < 10     # a and b, +-the 1 m zone
    assert _regions(g, lower) == {"7a"} and _regions(g, upper) == {"7a"}
    monkeypatch.setattr(ST, "A_STRADDLE_IS_CUT_AT_A_AND_B", False)
    g, geoms, spans, parts = _cut(g0.nodes, geoms0, [], dict(REGIONS), {})
    assert parts["R:0"] == ["R:0"], "the switch off: no cut"


def test_a_channel_between_a_and_b_is_in_both_and_one_outside_is_in_its_own():
    """The owner: "A straddle should also have the side channels in the straddling section considered straddled too".
    IN leaves and rejoins R between a and b (300 m off the line, in 7A); OUT leaves and rejoins below a."""
    inside = [(1000.0003, 1200), (1300, 1500), (1000.0003, 1800)]
    outside = [(1200, 300), (1500, 500), (1240, 700)]
    g0, geoms0 = _straddle_world([("IN", 0, inside, ["1350"]), ("OUT", 0, outside, ["1350"])])
    edges = [("R:0", "IN:0"), ("IN:0", "R:0"), ("R:0", "OUT:0"), ("OUT:0", "R:0")]
    # each channel's ends lie on R: IN's top at y 1800, mouth at 1200
    geoms0["IN:0"] = LineString(list(reversed(inside)))
    geoms0["OUT:0"] = LineString(list(reversed(outside)))
    g, geoms, spans, parts = _cut(g0.nodes, geoms0, edges, dict(REGIONS), {})
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={}, straddles=spans)
    assert _regions(g, "IN:0") == {"5", "7a"}
    assert _regions(g, "OUT:0") == {"7a"}


def test_a_river_wandering_off_the_line_within_the_band_has_not_left_it():
    """West Road-like: on the line, 20 m off it for 300 m, on it again: one straddle, not three pieces."""
    river = [(1300, 0), (1000.0003, 1000), (1000.0003, 1500), (1020, 1520), (1020, 1800), (1000.0003, 1820),
             (1000.0003, 2400), (1300, 3000)]
    g0, geoms0 = _world([("W", 0, river, ["1250"])])
    g, geoms, spans, parts = _cut(g0.nodes, geoms0, [], dict(REGIONS), {})
    assert len(parts["W:0"]) == 3
    BD.mark_inside_areas(g, geoms, dict(REGIONS), crossings={}, straddles=spans)
    mid = sorted(parts["W:0"], key=lambda p: g.nodes[p].down_m)[1]
    assert _regions(g, mid) == {"5", "7a"} and g.nodes[mid].length_m > 1400


def test_no_straddle_for_a_touch_or_a_crossing():
    """The Rainbow's 7 m touch and the Cheslatta's 110 m crossing on the line cut nothing."""
    touch = [(1800, 0), (1000.3, 2000), (1000.3, 2007), (1800, 4000)]
    creek = [(1000 - 0.003, 1000), (1000 - 0.003, 1110), (600, 1400)]
    g0, geoms0 = _world([("T", 0, touch, ["1000"]), ("K", 0, creek, ["1450", "1000"])])
    g, geoms, spans, parts = _cut(g0.nodes, geoms0, [], dict(REGIONS), {"K": 110.0})
    assert parts == {"T:0": ["T:0"], "K:0": ["K:0"]} and spans == {}


# ============================================================================ the owner's named waters, real geometry

def _cases():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))["cases"]


@pytest.mark.parametrize("case", _cases(), ids=lambda c: c["case"].split(":")[0] + " " + next(iter(c["expect"])))
def test_the_named_boundary_waters(case):
    nodes, geoms = {}, {}
    for n in case["nodes"]:
        nid = f"{n['blk']}:{n['lo']}"
        g = wkt.loads(n["wkt"])
        nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk=n["blk"], wsc=n["wsc"], down_m=float(n["lo"]),
                                up_m=float(n["lo"]) + g.length, length_m=g.length, edge_types=tuple(n["edge_types"]))
        geoms[nid] = g
    polys = {k: wkt.loads(v) for k, v in case["regions"].items()}
    graph, cut_geoms, spans, parts = _cut(nodes, geoms, case["edges"], polys, case["crossings"])
    BD.mark_inside_areas(graph, cut_geoms, polys, crossings=case["crossings"], straddles=spans)
    for nid, want in case["expect"].items():
        if isinstance(want, list):
            assert parts[nid] == [nid], f"{case['case']}: {nid} is cut, expected whole"
            assert sorted(_units(graph, nid)) == want, f"{case['case']}: {nid}"
            continue
        along = [p for p in parts[nid] if any(a - 5 <= graph.nodes[p].down_m and graph.nodes[p].up_m <= b + 5
                                              for iv in spans.values() for a, b in iv.get(nid.split(":")[0], ()))]
        assert along, f"{case['case']}: {nid} has no straddle"
        for p in parts[nid]:
            exp = want["along"] if p in along else want["rest"]
            if exp is not None:
                assert sorted(_units(graph, p)) == exp, f"{case['case']}: {p} ({graph.nodes[p].length_m:.0f} m)"
