"""The area-cut gate (T1199): each closure area's built stream pieces against its polygon — asserts, never repairs.

G1 a member with more than floor - band of line beyond the band; G2 an open piece with line deeper than 5 m inside;
G3 a piece under the floor an area cut made; G4 a non-member partly inside, or a member the geometry does not
confirm; G5 a run of member pieces with no real inside water; G6 an open line hugging the edge with grazes on it.
Synthetic pieces and polygons, no gpkg.
"""
from __future__ import annotations

import json

import pytest
from shapely.geometry import LineString, box

from pipeline.atlas.splits import area_cut_gate as G
from pipeline.common.models import BoundaryKind, NodeKind, SectionBoundary, StreamGraph, StreamNode

RESERVE = box(1000, 0, 2000, 1000)          # west edge x = 1000
AID, NAME = "area:ecological_reserves:r", "R"
CUT = SectionBoundary(f"split:area:{NAME}", BoundaryKind.area, None, NAME, source="area")
OTHER = SectionBoundary("split:some_curated_cut", BoundaryKind.split, None, "", source="curated")


def _graph(*pieces):
    """pieces: (node id, x0, x1, in the area?, lower bound, upper bound) along y = 500."""
    g, geoms = StreamGraph(), {}
    for nid, x0, x1, member, lo, hi in pieces:
        g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk="X", down_m=x0, up_m=x1, length_m=x1 - x0,
                                  in_areas=(AID,) if member else (), lower_bound=lo, upper_bound=hi)
        geoms[nid] = LineString([(x0, 500), (x1, 500)])
    return g, geoms


def _run(g, geoms, tmp_path=None):
    return G.check(g, geoms, [(AID, NAME, RESERVE)], tmp_path)


def test_a_clean_cut_passes_and_writes_its_numbers(tmp_path):
    """Out to 1000, in from there (the cut ON the edge): every check passes, and the file says so."""
    g, geoms = _graph(("X:0", 0, 1000, False, None, CUT), ("X:1000", 1000, 1600, True, CUT, None))
    res = _run(g, geoms, tmp_path)
    assert res["counts"] == {"G1": 0, "G2": 0, "G3": 0, "G4": 0, "G5": 0, "G6": 0, "G6_stale": 0}
    got = json.loads((tmp_path / G.FILENAME).read_text())
    assert got["worst"]["shortest_area_piece_m"] == 600.0 and got["allowed_beyond_band_m"] == 50.0


def test_g1_a_member_may_hold_at_most_floor_minus_band_beyond_the_band(tmp_path):
    """The member starts 140 m outside the edge: 90 m of it lie beyond the 50 m band (the 1,000 m rejoin rule's
    shape). 95 m out leaves 45 m beyond: allowed (the floor grew a short piece that far)."""
    g, geoms = _graph(("X:0", 0, 860, False, None, CUT), ("X:860", 860, 1600, True, CUT, None))
    with pytest.raises(SystemExit, match="G1 1"):
        _run(g, geoms, tmp_path)
    g, geoms = _graph(("X:0", 0, 905, False, None, CUT), ("X:905", 905, 1600, True, CUT, None))
    assert _run(g, geoms)["counts"]["G1"] == 0


def test_g2_an_open_piece_deeper_than_5m_inside_stops_the_build():
    g, geoms = _graph(("X:0", 0, 1000, False, None, CUT), ("X:1000", 1000, 1600, False, CUT, None))
    with pytest.raises(SystemExit, match="G2 1"):
        _run(g, geoms)


def test_g3_a_piece_under_the_floor_an_area_cut_made_stops_the_build():
    """A 60 m piece between the area's cut and a curated cut. The same piece whose bounds are both another
    cutter's (the area only an alias there) is not the area's."""
    g, geoms = _graph(("X:0", 0, 940, False, None, OTHER), ("X:940", 940, 1000, False, OTHER, CUT),
                      ("X:1000", 1000, 1600, True, CUT, None))
    with pytest.raises(SystemExit, match="G3 1"):
        _run(g, geoms)
    g, geoms = _graph(("X:0", 0, 940, False, None, OTHER), ("X:940", 940, 1000, False, OTHER, OTHER),
                      ("X:1000", 1000, 1600, True, OTHER, None))
    assert _run(g, geoms)["counts"]["G3"] == 0
    assert G.FLOOR_SLACK_M == 1.0
    g, geoms = _graph(("X:0", 0, 900.5, False, None, CUT), ("X:900.5", 900.5, 1000, True, CUT, OTHER),
                      ("X:1000", 1000, 1600, True, OTHER, None))
    assert _run(g, geoms)["counts"]["G3"] == 0, "99.5 m: at the floor (route measure against geometry)"


def test_g4_a_non_member_partly_inside_or_a_member_far_from_the_area():
    """A 60 m open piece with 6 m inside (10 %, a run over 5 m) is not wholly out. A member 500 m beyond the edge
    is not confirmed by the geometry."""
    g, geoms = _graph(("X:0", 0, 946, False, None, OTHER), ("X:946", 946, 1006, False, OTHER, CUT),
                      ("X:1006", 1006, 1600, True, CUT, None))
    res = G.measure(g, geoms, [(AID, NAME, RESERVE)])
    assert res["counts"]["G4"] == 1 and res["checks"]["G4"][0]["node"] == "X:946"
    g, geoms = _graph(("X:0", 0, 400, True, None, OTHER), ("X:400", 400, 1000, False, OTHER, CUT),
                      ("X:1000", 1000, 1600, True, CUT, None))
    res = G.measure(g, geoms, [(AID, NAME, RESERVE)])
    assert [r["why"] for r in res["checks"]["G4"]] == ["member with no line within the band"]


def test_g4_a_dip_under_5m_is_positional_error():
    """An open piece reaching 4 m in: under the dip, so neither G2 nor G4."""
    g, geoms = _graph(("X:0", 0, 1004, False, None, None))
    assert G.measure(g, geoms, [(AID, NAME, RESERVE)])["counts"] == {"G1": 0, "G2": 0, "G3": 0, "G4": 0, "G5": 0, "G6": 0, "G6_stale": 0}


def test_g5_a_member_run_with_no_real_inside_water_stops_the_build():
    """Review of T1199: a creek beside the edge, 20 m out, that touches the polygon by a 2 m graze is a line that never
    crosses. Made inside (the band joined from the graze), its member run holds no inside run of 5 m: G5. The same
    run reaching 6 m in passes."""
    def graph_along(x_in):
        g, geoms = StreamGraph(), {}
        line = LineString([(980, 100), (980, 500), (x_in, 501), (980, 502), (980, 1600)])
        for nid, lo, hi, geom in (("Y:0", 0, 401, LineString(list(line.coords)[:3])),
                                  ("Y:401", 401, 1500, LineString(list(line.coords)[2:]))):
            g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk="Y", down_m=lo, up_m=hi,
                                      length_m=hi - lo, in_areas=(AID,), lower_bound=CUT if lo else None)
            geoms[nid] = geom
        return g, geoms
    res = G.measure(*graph_along(1001.0), [(AID, NAME, RESERVE)])
    assert res["counts"]["G5"] == 1 and res["checks"]["G5"][0]["from_m"] == 0
    assert G.measure(*graph_along(1003.0), [(AID, NAME, RESERVE)])["counts"]["G5"] == 0


def test_g5_a_short_line_wholly_inside_is_inside():
    """The side build of 2026-11-27 stopped on four: FWA's own lines 1.5-3.8 m long lying wholly inside a park (between
    two lakes). A run wholly inside is inside however short; G5 is for a run the polygon only brushes."""
    g, geoms = _graph(("X:1500", 1500, 1502.9, True, None, None))
    assert G.measure(g, geoms, [(AID, NAME, RESERVE)])["counts"]["G5"] == 0


def _one_piece(nid, coords, member, aid=AID):
    g, geoms = StreamGraph(), {}
    line = LineString(coords)
    g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid.split(":")[0], down_m=0.0, up_m=line.length,
                              length_m=line.length, in_areas=(aid,) if member else ())
    geoms[nid] = line
    return g, geoms


def test_g5_a_graze_then_a_hug_just_outside_is_refused():
    """Review round 2: an 800 m member run that grazes the edge once and then runs 1.5 m OUTSIDE it is not a line lying
    wholly inside; only a run whose inside part is its whole length (within `RUN_WHOLLY_INSIDE_M`) is. (It ran 0.9 m out
    until T1392: within the 1 m on-edge mark that is edge water, `test_g5_water_on_the_edge_is_inside_water`.)"""
    g, geoms = _one_piece("H:0", [(990, 100), (1001, 101), (998.5, 103), (998.5, 900)], member=True)
    assert G.measure(g, geoms, [(AID, NAME, RESERVE)])["counts"]["G5"] == 1
    from pipeline.common import tolerances as T
    assert G.RUN_WHOLLY_INSIDE_M == T.RUN_WHOLLY_INSIDE_M == 0.5


TALL = box(1000, 0, 3000, 3000)


def _wiggle(amp=1.2, step=4.0, length=2000.0, x=1000.0):
    """The reviewer's probe: a boundary river DRAWN wiggling across the edge, +-1.2 m, a crossing every 4 m (each run in
    or out under the dip), for 2 km. Past the 1 m on-edge mark (T1392); within it, `amp=0.5`, it is edge water."""
    pts, y, k = [], 100.0, 0
    while y <= 100.0 + length:
        pts.append((x + (amp if k % 2 else -amp), y))
        y += step
        k += 1
    return pts


def test_g6_a_boundary_river_drawn_wiggling_across_the_edge_stops_the_build():
    """Every crossing is under the dip, so the cutter leaves the line open (grazes are not crossings); the owner's rule
    is that edge water stays closed. The builder does not decide it: G6 names it."""
    from pipeline.atlas.splits import clean_cut as CC
    line = LineString(_wiggle())
    assert CC.decide_area(line, TALL, TALL.boundary)[1] == [], "the cutter leaves it open"
    g, geoms = _one_piece("W:0", _wiggle(), member=False)
    res = G.measure(g, geoms, [(AID, NAME, TALL)])
    assert res["counts"]["G6"] == 1 and res["checks"]["G6"][0]["grazes"] > 100
    assert {k: v for k, v in res["counts"].items() if k != "G6"} == {"G1": 0, "G2": 0, "G3": 0, "G4": 0, "G5": 0, "G6_stale": 0}


def test_water_on_the_edge_is_closed_by_the_cutter_whatever_side_rounding_puts_it():
    """T1392 (owner 2026-12-03): the edge drawn ON the river. The same river wiggling +-0.5 m across the edge, and
    the same river 0.3 m to either side of it, are closed whole: the crossings on it are rounding. G6 has nothing to
    name and every check passes. Off the mark (+-1.2 m) the cutter leaves it open, as above."""
    from pipeline.atlas.splits import clean_cut as CC
    for coords in (_wiggle(amp=0.5), [(999.7, 100), (999.7, 2100)], [(1000.3, 100), (1000.3, 2100)]):
        line = LineString(coords)
        assert CC.decide_area(line, TALL, TALL.boundary)[1] == [(0.0, line.length)], coords[:2]
        g, geoms = _one_piece("W:0", coords, member=True)
        res = G.measure(g, geoms, [(AID, NAME, TALL)])
        assert set(res["counts"].values()) == {0}, res["counts"]
    assert CC.decide_area(LineString(_wiggle(amp=1.2)), TALL, TALL.boundary)[1] == []


def test_g5_water_on_the_edge_is_inside_water():
    """T1392: an 800 m member run 0.9 m outside the edge is ON it (the 1 m mark): the cutter's edge water, not a line
    made inside by error. G5 passes it; at 1.5 m out it refuses it (`test_g5_a_graze_then_a_hug_just_outside_...`)."""
    g, geoms = _one_piece("H:0", [(990, 100), (1001, 101), (999.1, 103), (999.1, 900)], member=True)
    assert G.measure(g, geoms, [(AID, NAME, RESERVE)])["counts"]["G5"] == 0


def test_g6_a_line_beside_the_edge_with_one_graze_or_none_is_never_inside_and_passes():
    """Owner 2026-11-26, "Never inside": beside the edge 20 m out, with no graze or one, is an approach, not a boundary
    river drawn on the edge. A hug shorter than the floor with two grazes passes too."""
    for coords in ([(980, 100), (980, 2100)], [(990, 100), (1001, 101), (980, 110), (980, 2100)],
                   [(990, 100), (1001, 101), (999, 102), (1001, 103), (990, 110), (0, 110)]):
        g, geoms = _one_piece("B:0", coords, member=False)
        assert G.measure(g, geoms, [(AID, NAME, TALL)])["counts"]["G6"] == 0, coords


def test_the_gate_reads_the_cut_rules_numbers():
    from pipeline.atlas.splits import clean_cut as CC
    from pipeline.common import tolerances as T
    assert G.DEEP_M == T.SLIVER_M and G.SHARE == 0.05
    res = G.measure(StreamGraph(), {}, [(AID, NAME, RESERVE)])
    assert (res["edge_m"], res["min_piece_m"]) == (CC.EDGE_M, CC.MIN_PIECE_M)


def test_closure_areas_are_the_clean_defs_polygons():
    defs = [{"id": "ecological_reserves", "cut": "clean"}, {"id": "regions", "kind": "region", "cut": "first_last",
                                                            "membership": "both_sides"},
            {"id": "provincial_parks", "kind": "park", "cut": False}]
    polys = {"ecological_reserves": {"R": RESERVE}, "regions": {"7B": RESERVE}, "provincial_parks": {"P": RESERVE}}
    assert G.closure_areas(defs, polys) == [("area:ecological_reserves:r", "R", RESERVE)]
