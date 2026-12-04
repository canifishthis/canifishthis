"""CLEAN CUT, one place per boundary, and the assert-only sliver gate (BOUND round, 2026-10-06).

The user's rulings: the B.C. border's crossings that cluster along the edge collapse to ONE cut at the
median crossing when the side changes, none when it does not (a graze). Ecological reserves and parks get
the closure rule (T1199, owner 2026-11-26, rule C2): cuts at the real crossings, edge water within the
band closed with the area, an excursion cut open, no piece under the floor; the cutter assigns
membership. The B.C. border and a region edge are one geometry and one cut. Slivers are prevented at the
source; the build gates only assert. Synthetic geometry, no gpkg.
"""
from __future__ import annotations

import pytest
from shapely.geometry import LineString, box

from pipeline.atlas.splits import clean_cut as CC
from pipeline.atlas.splits.area_splits import cut_mode
from pipeline.common.models import (AnchorType, BlkChain, BoundaryKind, NodeKind, SplitPoint,
                                    StreamGraph, StreamNode)

RESERVE = box(1000, 0, 2000, 1000)          # its west edge is x = 1000

# ---- THE ZONE RULE (`CC.decide`) — the B.C. border's (border.BORDER_CROSSING_ZONE_M) --------------


def _wander_then_through():
    """Along y = 500 from x = 0. At the west edge it wanders across it five times within a few metres
    (x 990..1012), then runs straight through the reserve and leaves by the east edge."""
    pts = [(0, 500), (990, 500), (1004, 503), (996, 506), (1008, 509), (995, 512), (1006, 515),
           (1012, 518), (1500, 518), (2500, 518)]
    return LineString(pts)


def test_a_graze_is_neither_cut_nor_member():
    """Trout Creek's shape: the creek dips 4 m into the reserve and comes back."""
    g = LineString([(0, 500), (998, 500), (1002, 504), (998, 508), (0, 508)])
    cuts, inside, grazes = CC.decide(g, RESERVE, RESERVE.boundary, zone_m=50.0)
    assert cuts == [] and inside == [] and len(grazes) == 1


def test_wander_then_through_gives_exactly_an_entry_and_an_exit_cut():
    g = _wander_then_through()
    ms = CC.crossings(g, RESERVE.boundary)
    assert len(ms) == 6, "five along the west edge, one at the east edge"
    cuts, inside, grazes = CC.decide(g, RESERVE, RESERVE.boundary, zone_m=50.0)
    assert len(cuts) == 2, cuts
    assert cuts[0] == CC.representative(ms[:5]), "the entry is the straddle's middle crossing"
    assert cuts[1] == ms[5]
    assert inside == [(cuts[0], cuts[1])]
    assert grazes == []


def test_every_crossing_would_cut_without_the_zone():
    """MUTATION: a zone narrower than the wander cuts at all six crossings (today's slivers)."""
    cuts, _inside, _ = CC.decide(_wander_then_through(), RESERVE, RESERVE.boundary, zone_m=1.0)
    assert len(cuts) == 6


def test_an_odd_zone_cuts_at_its_middle_crossing():
    g = LineString([(0, 500), (995, 500), (1005, 503), (995, 506), (1005, 509), (1500, 509)])
    ms = CC.crossings(g, RESERVE.boundary)
    cuts, inside, _ = CC.decide(g, RESERVE, RESERVE.boundary, zone_m=50.0)
    assert len(ms) == 3 and cuts == [ms[1]]
    assert inside == [(ms[1], g.length)]


def test_a_crossing_inside_the_zone_of_a_blue_lines_end_is_no_cut():
    """The Ospika's shape: the reserve's edge 1.9 m above the mouth. The mouth has no side, so the
    whole line takes the side above the zone — here outside — and nothing is cut."""
    g = LineString([(1001.9, 500), (0, 500)])               # mouth 1.9 m inside, runs west
    cuts, inside, grazes = CC.decide(g, RESERVE, RESERVE.boundary, zone_m=50.0)
    assert cuts == [] and inside == []
    g2 = LineString([(998.1, 500), (1900, 500)])            # mouth 1.9 m outside, runs in
    cuts, inside, _ = CC.decide(g2, RESERVE, RESERVE.boundary, zone_m=50.0)
    assert cuts == [] and inside == [(0.0, g2.length)]


def test_a_line_wholly_inside_is_inside_and_uncut():
    g = LineString([(1100, 100), (1900, 900)])
    assert CC.decide(g, RESERVE, RESERVE.boundary, 50.0) == ([], [(0.0, g.length)], [])


def test_resolve_emits_area_points_and_absolute_inside_intervals():
    g = _wander_then_through()
    chain = BlkChain(blk="X", fwa_watershed_code="100", fids=(), geometry=g, mouth_measure=10_000.0,
                     length_m=g.length, name_tuples=())
    res = CC.resolve_clean_cuts({"R": RESERVE}, [chain])
    assert [p.split_id for p in res.points] == ["area:R", "area:R"]
    assert all(p.anchor_type == AnchorType.area_boundary for p in res.points)
    (lo, hi), = res.inside["R"]["X"]
    assert (lo, hi) == (res.points[0].route_measure, res.points[1].route_measure)


# ---- the cutter assigns membership ---------------------------------------------------------------
def _piece(nid, blk, lo, hi):
    return StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, down_m=lo, up_m=hi, length_m=hi - lo)


def test_membership_of_a_clean_area_is_the_cutters_inside_not_an_overlap_test():
    """The Ospika widening (2026-10-05): a piece reaching 1.9 m into a reserve was flagged by the
    overlap test and the reserve's closure covered all 329 m of it. For a clean-cut area the overlap
    test is not run on stream pieces; the cutter's intervals are. (Here 3 m in: since T1399 the overlap test counts
    only the length beyond the 1 m edge zone, so 1.9 m in is 0.9 m and no longer widens it.)"""
    from pipeline.atlas.splits.border import mark_inside_areas
    g = StreamGraph()
    for n in (_piece("X:0", "X", 0, 100), _piece("X:100", "X", 100, 429), _piece("X:429", "X", 429, 900)):
        g.nodes[n.node_id] = n
    geoms = {"X:0": LineString([(0, 0), (100, 0)]), "X:100": LineString([(100, 0), (429, 0)]),
             "X:429": LineString([(429, 0), (900, 0)])}
    reserve = box(-50, -5, 103.0, 5)               # X:100 reaches 3 m in
    strad: list = []
    mark_inside_areas(g, geoms, {"reserve": reserve}, cutter={"reserve": {"X": [(0.0, 100.0)]}},
                      straddlers=strad)
    assert g.nodes["X:0"].in_areas == ("reserve",)
    assert g.nodes["X:100"].in_areas == () and g.nodes["X:429"].in_areas == ()
    assert strad == []
    # a cut the cutter asked for that did not happen: reported, never guessed
    g.nodes["X:0"] = g.nodes["X:0"].__class__(**{**g.nodes["X:0"].__dict__, "in_areas": ()})
    mark_inside_areas(g, geoms, {"reserve": reserve}, cutter={"reserve": {"X": [(0.0, 50.0)]}},
                      straddlers=strad)
    assert [x[:2] for x in strad] == [("reserve", "X:0")] and g.nodes["X:0"].in_areas == ()
    # MUTATION: the overlap test (no cutter) widens the reserve onto X:100
    g2 = StreamGraph()
    g2.nodes.update({k: _piece(k, "X", v.down_m, v.up_m) for k, v in g.nodes.items()})
    mark_inside_areas(g2, geoms, {"reserve": reserve})
    assert "reserve" in g2.nodes["X:100"].in_areas


# ---- one place, one cut ---------------------------------------------------------------------------
def _sp(sid, m, anchor):
    return SplitPoint(sid, "X", m, "", sid, anchor, source=sid.split(":")[0])


def test_a_region_cut_at_the_border_cut_is_its_alias_and_the_border_keeps_the_name():
    from pipeline.atlas.splits.sectionizer import split_graph_at
    from pipeline.deliver.bundle.spans import end_token
    from pipeline.tests.test_sectionizer import _graph

    for order in ("border_first", "region_first"):
        g, _ = _graph()
        n0 = sum(1 for n in g.nodes.values() if n.blk == "X")
        b = _sp("border:X:0", 120.0, AnchorType.border)
        r = _sp("area:7B", 120.0 + 3e-9, AnchorType.area_boundary)     # the same point, computed twice
        for sp in ((b, r) if order == "border_first" else (r, b)):
            split_graph_at(g, {}, [sp])
        xs = sorted((n for n in g.nodes.values() if n.blk == "X"), key=lambda n: n.down_m)
        assert len(xs) == n0 + 1, (order, "one cut, not two")
        bd = xs[0].upper_bound
        assert bd.boundary_id == "split:border:X:0" and bd.kind == BoundaryKind.border, order
        assert "split:area:7B" in bd.aliases and xs[1].lower_bound == bd
        assert end_token(bd, "up", lake_item=lambda _: None) == "bc_border"


def test_a_millimetre_is_two_places():
    """The identity is float noise on ONE point, not a tolerance: 1 mm apart is cut twice."""
    from pipeline.atlas.splits.sectionizer import split_graph_at
    from pipeline.tests.test_sectionizer import _graph
    g, _ = _graph()
    n0 = sum(1 for n in g.nodes.values() if n.blk == "X")
    split_graph_at(g, {}, [_sp("border:X:0", 120.0, AnchorType.border),
                           _sp("area:7B", 121.5, AnchorType.area_boundary)])
    assert sum(1 for n in g.nodes.values() if n.blk == "X") == n0 + 2


# ---- the gate asserts ------------------------------------------------------------------------------
def test_the_gate_names_a_sliver_a_cut_made_and_spares_fwas_own(tmp_path):
    from pipeline.atlas.splits import sliver_gate as SG
    from pipeline.atlas.splits.sectionizer import split_graph_at
    from pipeline.tests.test_sectionizer import _graph
    g, _ = _graph()
    before = SG.short_pieces(g)
    SG.check(g, before, [], tmp_path)                           # clean graph passes
    split_graph_at(g, {}, [_sp("border:X:0", 120.0, AnchorType.border),
                           _sp("area:5", 121.5, AnchorType.area_boundary)])
    with pytest.raises(SystemExit, match="sliver gate"):
        SG.check(g, before, [], tmp_path)
    got = (tmp_path / "sliver_gate.json").read_text()
    assert "X:120" in got and "split:border:X:0" in got and "split:area:5" in got
    assert SG.slivers(g, before | {"X:120"}) == [], "a piece FWA drew short is not a sliver"
    with pytest.raises(SystemExit):
        SG.check(StreamGraph(), set(), [("reserve", "X:0")], tmp_path)


def test_cut_mode_is_explicit():
    assert cut_mode({"id": "a", "cut": "clean"}) == "clean"
    assert cut_mode({"id": "a", "cut": "first_last", "membership": "both_sides"}) == "first_last"
    assert cut_mode({"id": "a", "cut": False}) is None
    for bad in ({"cut": True}, {}, {"cut": "first_last"}, {"cut": "every"},
                {"cut": "first_last", "membership": "both_sides", "crossing_zone_m": 60},
                {"cut": "first_last", "membership": "both_sides", "rejoin_m": 1000}):
        with pytest.raises(ValueError):
            cut_mode({"id": "a", **bad})


@pytest.mark.parametrize("key", ["rejoin_m", "edge_m", "min_piece_m", "crossing_zone_m"])
def test_a_closure_area_states_no_distance_of_its_own(key):
    """T1199: the edge band and the floor are declared once (`tolerances.AREA_EDGE_M` / `AREA_MIN_PIECE_M`) for every
    closure area; the retired `rejoin_m`, or a per-area copy of either, would read as a setting the cutter honours."""
    with pytest.raises(ValueError, match="tolerances.AREA_EDGE_M"):
        cut_mode({"id": "a", "cut": "clean", key: 50})


def test_areas_json_declares_the_ruled_modes():
    """User ruling 2026-10-06: reserves and parks clean, regions keep in/out marking. T1199: no area states a
    distance; the clean cut's are the tolerances module's."""
    from pipeline.atlas.splits.area_splits import RETIRED_CUT_KEYS, load_area_split_defs
    defs = load_area_split_defs()
    modes = {a["id"]: cut_mode(a) for a in defs}
    assert modes["ecological_reserves"] == modes["national_parks"] == modes["chilkoot_trail"] == "clean"
    assert modes["regions"] == "first_last"
    assert not [(a["id"], k) for a in defs for k in RETIRED_CUT_KEYS if k in a]


def test_a_stretch_shorter_than_its_zone_lies_on_its_majority_side():
    """A 75 m creek crossing a line 39 m above its mouth: both ends are inside the 60 m zone, so no
    place on it can be the edge. It is not cut, and it lies where most of it lies — it is never
    left in NO area (which, for a region, reads as outside B.C.)."""
    g = LineString([(960.7, 500), (1035.7, 500)])           # 39.3 m out, 35.7 m in
    assert CC.decide(g, RESERVE, RESERVE.boundary, 60.0) == ([], [], [])
    g2 = LineString([(964.3, 500), (1039.3, 500)])          # 35.7 m out, 39.3 m in
    assert CC.decide(g2, RESERVE, RESERVE.boundary, 60.0) == ([], [(0.0, g2.length)], [])


# ---- the representative crossing (user ruling 2026-10-06) -------------------------------------------
def _zig(x0, n, step=10.0, amp=6.0, y0=0.0):
    """n crossings of the west edge (x = 1000) between y0 and y0 + n*step, alternating sides."""
    return [(1000 + (amp if i % 2 else -amp), y0 + step * i) for i in range(1, n + 1)]


def test_a_long_straddle_then_through_is_one_cut_at_its_middle_crossing():
    """Out for 500 m, straddling the edge with 9 crossings 10 m apart (no run on either side longer
    than the zone), then in for good: one entry cut, at the crossing nearest the straddle's middle."""
    pts = [(500, 0), (994, 0)] + _zig(1000, 9) + [(1006, 100), (1500, 100)]
    g = LineString(pts)
    ms = CC.crossings(g, RESERVE.boundary)
    cuts, inside, _ = CC.decide(g, RESERVE, RESERVE.boundary, 50.0)
    mid = (ms[0] + ms[-1]) / 2
    assert len(cuts) == 1 and cuts[0] == min(ms, key=lambda x: abs(x - mid))
    assert inside == [(cuts[0], g.length)]


def test_a_long_straddle_that_returns_is_no_cut():
    pts = [(500, 0), (994, 0)] + _zig(1000, 8) + [(994, 90), (500, 90)]
    g = LineString(pts)
    assert CC.decide(g, RESERVE, RESERVE.boundary, 50.0)[0] == []


def test_out_long_in_long_out_long_in_is_entry_exit_entry():
    """A real leave-then-re-enter: out, in for 300 m, out for 300 m, in again. Each long run bounds
    the straddles; each straddle between runs on different sides is exactly one cut."""
    pts = [(700, 0), (1300, 0), (1300, 20), (700, 20), (700, 40), (1300, 40)]
    g = LineString(pts)
    cuts, inside, _ = CC.decide(g, RESERVE, RESERVE.boundary, 50.0)
    assert len(cuts) == 3
    assert [round(x) for x in cuts] == [300, 920, 1540]
    assert len(inside) == 2


def test_bunched_crossings_cut_at_the_distance_middle_not_the_count_median():
    """Seven crossings bunched in the first 12 m of a 60 m straddle, then two more: the count-median
    would sit in the bunch; the representative crossing is the one nearest the span's middle."""
    zm = [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 31.0, 60.0]
    assert CC.representative(zm) == 31.0
    assert zm[(len(zm) - 1) // 2] == 8.0, "the count-median it replaces"
    assert CC.representative([0.0, 10.0, 20.0]) == 10.0
    assert CC.representative([0.0, 10.0]) == 0.0, "a tie takes the crossing nearer the mouth"


# ---- THE CLOSURE RULE (`CC.decide_area`, T1199 rule C2) ------------------------------------------------------------
# TALL's west edge is x = 1000 (inside: x > 1000), as RESERVE's, 3 km tall. EDGE_M 50, MIN_PIECE_M 100.
TALL = box(1000, 0, 3000, 3000)


def _area(g, poly=TALL, **kw):
    return CC.decide_area(g, poly, poly.boundary, **kw)


def _len(iv):
    return sum(b - a for a, b in iv)


def test_the_edge_band_and_floor_are_the_tolerances_modules():
    from pipeline.common import tolerances as T
    assert (CC.EDGE_M, CC.MIN_PIECE_M) == (T.AREA_EDGE_M, T.AREA_MIN_PIECE_M) == (50.0, 100.0)
    assert CC.EDGE_WATER_IS_INSIDE and CC.NO_PIECE_UNDER_THE_FLOOR and CC.A_CUT_NEAR_A_BOUNDARY_MOVES_ONTO_IT
    assert CC.GRAZES_ARE_NOT_CROSSINGS and CC.ON_EDGE_IS_EDGE_WATER


def _hug(out_m, along=1500.0):
    """In, out across the west edge to `out_m` outside, `along` metres parallel to it, back in, and on."""
    return LineString([(1500, 100), (1000 - out_m, 100), (1000 - out_m, 100 + along), (1500, 100 + along)])


def test_edge_water_within_the_band_stays_inside_however_long():
    """Carmanah Creek's shape along Pacific Rim: out 30 m, 1.5 km along the edge, back in. Edge water, closed like a
    boundary river: one inside interval, no cut."""
    g = _hug(30.0)
    assert len(CC.crossings(g, TALL.boundary)) == 2
    cuts, inside, _ = _area(g)
    assert cuts == [] and inside == [(0.0, g.length)]


def test_mutation_without_the_band_edge_water_is_cut_open(monkeypatch):
    monkeypatch.setattr(CC, "EDGE_WATER_IS_INSIDE", False)
    g = _hug(30.0)
    cuts, inside, _ = _area(g)
    assert cuts == CC.crossings(g, TALL.boundary) and len(inside) == 2


def test_the_band_is_fifty_metres_the_skeena_island_bank_channel():
    """The Skeena reserve's p4 channel runs 38.8 m off the island bank: closed at 50 m; MUTATION: a 25 m band (the
    other option the owner saw) cuts it open."""
    g = _hug(38.8, along=426.0)
    assert _area(g)[0] == []
    cuts, inside, _ = _area(g, band=CC.edge_band(TALL, 25.0), edge_m=25.0)
    assert cuts == CC.crossings(g, TALL.boundary) and len(inside) == 2


def test_an_excursion_beyond_the_band_is_cut_open_at_its_crossings():
    """The Skeena's loop 186 m out, and a run only 60 m out for 20 m: each is cut open at its two crossings,
    however short. (The Beaverfoot's 968 m off Yoho, 180 m out.)"""
    for out_m, along in ((186.0, 400.0), (60.0, 20.0)):
        g = _hug(out_m, along)
        ms = CC.crossings(g, TALL.boundary)
        cuts, inside, _ = _area(g)
        assert cuts == ms, (out_m, cuts, ms)
        assert inside == [(0.0, ms[0]), (ms[1], g.length)]
        assert g.length - _len(inside) == pytest.approx(2 * out_m + along)


def test_a_straddle_along_the_edge_is_one_inside_run():
    """A wander along the edge (five crossings within a few metres), through the reserve and out the far side: the
    wander is edge water, so the cuts are its first crossing and the far edge."""
    g = _wander_then_through()
    ms = CC.crossings(g, RESERVE.boundary)
    cuts, inside, _ = _area(g, poly=RESERVE)
    assert cuts == [ms[0], ms[-1]] and inside == [(ms[0], ms[-1])]


@pytest.mark.parametrize("tail, inside_to_end", [(4.0, True), (30.0, True), (99.0, True), (101.0, False),
                                                  (1500.0, False)])
def test_an_outside_tail_straight_out_exits_at_the_floor(tail, inside_to_end):
    """A tail running straight out to the line's source: under 5 m it is positional error; under the floor (100 m)
    no cut may leave it, so it joins the inside; from the floor on it strays past the band and exits at the
    crossing."""
    g = LineString([(1500, 500), (1000 - tail, 500)])           # mouth 500 m inside, source `tail` out
    cuts, inside, _ = _area(g)
    if inside_to_end:
        assert cuts == [] and inside == [(0.0, g.length)]
    else:
        assert cuts == [500.0] and inside == [(0.0, 500.0)]


def test_an_outside_tail_hugging_the_edge_is_inside_however_long():
    """A tail out 20 m and 600 m along the edge to the source: edge water, inside to the end."""
    g = LineString([(1500, 500), (980, 500), (980, 1100)])
    assert _area(g)[:2] == ([], [(0.0, g.length)])


def test_an_outside_tail_to_a_lake_edge_is_read_on_its_stretch():
    """The stretch ends at a lake edge (`stretches`): a 300 m tail straight out to the lake is an exit at the
    crossing, in absolute measures."""
    from pipeline.common.models import WaterbodyRun
    line = LineString([(1500, 500), (700, 500), (0, 500)])      # mouth inside; lake from 800 to 1500 m
    ch = BlkChain(blk="L", fwa_watershed_code="100", fids=(), geometry=line, mouth_measure=0.0,
                  length_m=line.length, name_tuples=(),
                  waterbody_runs=(WaterbodyRun(wbk="1", down_m=800.0, up_m=1500.0, kind="lake"),))
    cuts, inside, _ = CC.decide_chain(ch, RESERVE, RESERVE.boundary, 0.0, band=CC.edge_band(RESERVE))
    assert [c[:2] for c in cuts] == [(500.0, "exit")]
    assert inside == [(float("-inf"), 500.0)]


def test_a_short_inside_piece_grows_to_the_floor():
    """Kiyu Creek's mouth crossing the Nimpkish River reserve's strip in 5.1 m: the piece grows outward, evenly, to
    100 m. MUTATION: without the floor it stays 5.1 m."""
    strip = box(1000, 0, 1005.1, 1000)
    g = LineString([(0, 500), (3000, 500)])
    cuts, inside, _ = _area(g, poly=strip)
    assert inside == [(pytest.approx(952.55), pytest.approx(1052.55))] and len(cuts) == 2


def test_mutation_without_the_floor_a_sliver_piece_is_left(monkeypatch):
    monkeypatch.setattr(CC, "NO_PIECE_UNDER_THE_FLOOR", False)
    strip = box(1000, 0, 1005.1, 1000)
    cuts, inside, _ = _area(LineString([(0, 500), (3000, 500)]), poly=strip)
    assert _len(inside) == pytest.approx(5.1)


def test_an_isolated_dip_under_the_positional_error_is_ignored():
    """Trout Creek's shape: 2.8 m in and back, nothing else near. No entry, no cut, no membership — not grown to the
    floor. And the Ospika's: its mouth 1.9 m inside the edge — no cut, the line is outside."""
    dip = LineString([(0, 500), (999, 500), (1001, 502), (999, 504), (0, 504)])
    cuts, inside, dips = _area(dip)
    assert cuts == [] and inside == [] and len(dips) == 1
    assert _area(LineString([(1001.9, 500), (0, 500)]))[:2] == ([], [])
    mouth_out = LineString([(998.1, 500), (1900, 500)])         # 1.9 m outside at the mouth, then in
    assert _area(mouth_out)[:2] == ([], [(0.0, mouth_out.length)])


def test_a_line_that_never_crosses_is_never_inside():
    """Owner 2026-11-26, "Never inside": McNeil and the Illecillewaet run beside the edge, 3-25 m out, for
    kilometres without crossing it: no cut, no membership. A line wholly inside is inside."""
    beside = LineString([(997, 0), (997, 2000)])
    assert _area(beside) == ([], [], [])
    within = LineString([(1100, 100), (1900, 900)])
    assert _area(within) == ([], [(0.0, within.length)], [])


#: Beside TALL's west edge 20 m out for 2 km, after one graze 2.2 m long (1 m deep) near its start: positional error.
_GRAZE_THEN_HUG = LineString([(500, 100), (999, 100), (1001, 101), (999, 102), (980, 110), (980, 2100)])


def test_a_graze_then_a_hug_is_a_line_that_never_crosses():
    """Review of T1199: a run inside under the dip is dropped BEFORE the band joins anything, so a creek beside the
    edge that grazes it once by positional error stays outside its whole length ("Never inside")."""
    cuts, inside, dips = _area(_GRAZE_THEN_HUG)
    assert cuts == [] and inside == [] and len(dips) == 1


def test_mutation_joining_before_the_dip_closes_the_hugging_creek(monkeypatch):
    monkeypatch.setattr(CC, "GRAZES_ARE_NOT_CROSSINGS", False)
    cuts, inside, _ = _area(_GRAZE_THEN_HUG)
    assert len(cuts) == 1 and _len(inside) > 1900.0, "the 2 km the reviewer's probe closed"


def test_two_grazes_with_a_hug_between_stay_outside():
    """Two 2 m grazes 1.5 km apart, 20 m out between them: neither is an entry, so the band has nothing to join."""
    g = LineString([(500, 100), (999, 100), (1001, 101), (999, 102), (980, 110), (980, 1600), (999, 1610),
                    (1001, 1611), (999, 1612), (500, 1612)])
    cuts, inside, dips = _area(g)
    assert cuts == [] and inside == [] and len(dips) == 2


def test_a_cut_near_another_boundary_moves_outward_onto_it():
    """An entry 40 m above another boundary (a curated cut) moves onto it: the 40 m between closes. An entry 40 m
    below one (it lies inside) moves out to the floor from it: the inside piece between is 100 m. The inside never
    shrinks. MUTATION: without the move the 40 m piece is left."""
    g = LineString([(0, 500), (1500, 500)])                     # in from 1000 m
    assert _area(g, others=[960.0])[1] == [(960.0, 1500.0)]
    assert _area(g, others=[1040.0])[1] == [(940.0, 1500.0)]
    assert _area(g, others=[700.0])[1] == [(1000.0, 1500.0)], "300 m away: nothing moves"


def test_mutation_without_the_move_a_piece_under_the_floor_is_left(monkeypatch):
    monkeypatch.setattr(CC, "A_CUT_NEAR_A_BOUNDARY_MOVES_ONTO_IT", False)
    g = LineString([(0, 500), (1500, 500)])
    assert _area(g, others=[960.0])[1] == [(1000.0, 1500.0)]


def test_the_floor_joins_gaps_and_tails_and_grows_pieces():
    F = CC.floor_pieces
    assert F([(100, 300), (350, 600)], 1000) == [(100, 600)], "a 50 m gap joins"
    assert F([(100, 300), (450, 600)], 1000) == [(100, 300), (450, 600)], "150 m does not"
    assert F([(40, 300)], 1000) == [(0.0, 300)], "a 40 m tail joins"
    assert F([(500, 520)], 1000) == [(460.0, 560.0)], "grows evenly"
    assert F([(970, 990)], 1000) == [(900.0, 1000)], "the 10 m tail joins, then it grows to the floor inward"
    assert F([(20, 40)], 60) == [(0.0, 60)], "a stretch shorter than the floor holding inside is inside whole"
    assert F([], 1000) == []


def test_resolve_moves_a_cut_onto_an_existing_boundary_exactly():
    """Through `resolve_clean_cuts`: the moved cut takes the existing boundary's own measure, so the sectionizer
    makes the area its alias (`sectionizer._coincident`)."""
    g = LineString([(0, 500), (1500, 500)])
    chain = BlkChain(blk="X", fwa_watershed_code="100", fids=(), geometry=g, mouth_measure=10_000.0,
                     length_m=g.length, name_tuples=())
    res = CC.resolve_clean_cuts({"R": RESERVE}, [chain], existing={"X": [10_960.123456]})
    assert [p.route_measure for p in res.points] == [10_960.123456]
    assert res.inside["R"]["X"] == [(10_960.123456, float("inf"))]
    assert res.stats.get("cuts_moved_onto_a_boundary") == 1


def test_two_areas_on_one_line_leave_no_piece_under_the_floor_between_them():
    """Two reserves 60 m apart along one creek: the second (in name order) sees the first's exit as a boundary and
    moves its entry onto it."""
    a, b = box(0, 0, 1000, 1000), box(1060, 0, 2000, 1000)
    g = LineString([(500, 500), (1500, 500)])
    chain = BlkChain(blk="X", fwa_watershed_code="100", fids=(), geometry=g, mouth_measure=0.0,
                     length_m=g.length, name_tuples=())
    res = CC.resolve_clean_cuts({"A": a, "B": b}, [chain])
    assert res.inside["A"]["X"] == [(float("-inf"), 500.0)]
    assert res.inside["B"]["X"] == [(500.0, float("inf"))]
    assert sorted({p.route_measure for p in res.points}) == [500.0]


# ---- first/last areas (regions): as before, plus the outline and the sliver -------------------------
def _chain(line, blk="X"):
    return BlkChain(blk=blk, fwa_watershed_code="100", fids=(), geometry=line, mouth_measure=0.0,
                    length_m=line.length, name_tuples=())


def test_regions_cut_first_enter_last_exit_as_before():
    """A river weaving the line between two regions is cut at its first entry and last exit, and
    the straddle between keeps both regions by overlap (unchanged by this round)."""
    from pipeline.atlas.splits.area_splits import resolve_area_splits
    A, B = box(-1000, -500, 1000, 500), box(1000, -500, 3000, 500)
    line = LineString([(500, 0)] + [(1000 + (15 if i % 2 else -15), 40 * i) for i in range(1, 12)]
                      + [(1500, 440), (2500, 440)])
    pts = resolve_area_splits({"A": A, "B": B}, [_chain(line)], term="Region")
    ms = CC.crossings(line, A.boundary)
    got = sorted((p.split_id, round(p.route_measure, 6)) for p in pts)
    assert got == [("area:A", round(ms[-1], 6)), ("area:B", round(ms[0], 6))], \
        "A's last exit and B's first entry: the 11-crossing straddle between lies in both"


def test_a_region_dip_that_would_leave_a_sliver_is_not_cut():
    """Contact Creek dips 2.8 m into Region 6; a region line meets the West Road 0.3 m below its
    source. Neither is cut: each would leave a piece under the gate."""
    from pipeline.atlas.splits.area_splits import resolve_area_splits
    A, B = box(-1000, -500, 1000, 500), box(1000, -500, 3000, 500)
    dip = LineString([(500, 0), (998.6, 0), (1001.4, 1), (998.6, 2), (500, 2)])      # 2.8 m in B
    assert resolve_area_splits({"A": A, "B": B}, [_chain(dip)], term="Region") == []
    end = LineString([(500, 0), (1000.3, 0)])                                       # 0.3 m into B
    assert resolve_area_splits({"A": A, "B": B}, [_chain(end)], term="Region") == []
    ok = LineString([(500, 0), (1300, 0)])                                          # a real crossing
    assert len(resolve_area_splits({"A": A, "B": B}, [_chain(ok)], term="Region")) == 2


def test_a_region_crossing_on_the_outline_follows_the_border():
    """A region's edge on the B.C. outline IS the border: where the border cut there, the region's
    cut takes that measure (it becomes the border's alias); where the border cut nothing, neither
    does the region."""
    from pipeline.atlas.splits.area_splits import resolve_area_splits
    bc = box(-1000, -500, 2000, 500)
    B = box(1000, -500, 2000, 500)
    line = LineString([(1500, 0), (2500, 0)])               # leaves B (and B.C.) at x = 2000
    out_bd = bc.boundary
    pts = resolve_area_splits({"B": B}, [_chain(line)], border=(out_bd, {"X": [500.0 + 1e-9]}))
    assert [p.route_measure for p in pts] == [500.0 + 1e-9], "the border's own measure"
    pts = resolve_area_splits({"B": B}, [_chain(line)], border=(out_bd, {}))
    assert pts == [], "the border cut nothing here: neither does the region"



def test_the_edge_drawn_on_the_river_is_edge_water_whatever_the_rounding(monkeypatch):
    """T1392 (owner 2026-12-03): a river ON the edge, its side flipped by millimetres (the Beaverfoot along Yoho:
    301 crossings in one download, 73 in the next), is inside under both roundings, and a line merely crossing the
    edge is not marked at its crossing ("Ends alone: not in"). The switch off: the rounding decides again."""
    a = LineString([(1000 + (0.004 if k % 3 else -0.004), 100 + 7.0 * k) for k in range(200)])
    b = LineString([(1000 + (-0.004 if k % 5 else 0.004), 100 + 7.0 * k) for k in range(200)])
    assert _area(a)[1] == [(0.0, a.length)] and _area(b)[1] == [(0.0, b.length)]
    across = LineString([(0, 500), (1900, 500)])
    assert CC.on_edge(across, CC.edge_zone(RESERVE.boundary)) == []
    just_out = LineString([(999.7, 100), (999.7, 1500)])          # 0.3 m outside, never crossing: on the edge
    assert _area(just_out)[1] == [(0.0, just_out.length)]
    monkeypatch.setattr(CC, "ON_EDGE_IS_EDGE_WATER", False)
    assert _area(just_out)[1] == [], "the switch off: a line beside the edge is never inside, however near"


def test_a_line_entering_along_the_edge_has_each_run_asked_its_own_side():
    """T1392's side atlas: a line that enters or leaves the area ALONG the edge has no real crossing left once the
    crossings on its marked stretch are dropped, yet its runs off the edge lie on different sides. Each run is asked
    its own side: the deep run stays inside and the far run outside, whichever is longer (one point asked for all
    put 1.6 km of the Beaverfoot deep inside Yoho out, and 15 km of a creek far outside Yoho in)."""
    out_long = LineString([(1500, 500), (1000.002, 500), (1000.002, 200), (200, 200)])   # inside, edge, far out
    cuts, inside, _ = _area(out_long, RESERVE)
    assert len(inside) == 1 and inside[0][0] == 0.0, "the deep run inside stays inside"
    assert 795.0 < inside[0][1] < 805.0, "the edge run is inside; the run 800 m out is not"
    in_long = LineString([(200, 200), (1000.002, 200), (1000.002, 500), (1800, 500)])    # far out, edge, deep in
    cuts, inside, _ = _area(in_long, RESERVE)
    L = in_long.length
    assert len(inside) == 1 and inside[0][1] == L, "the deep run inside stays inside"
    assert 795.0 < inside[0][0] < 805.0, "the run 800 m out is not inside"
