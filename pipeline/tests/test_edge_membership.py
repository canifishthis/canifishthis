"""T1399 (owner 2026-12-04, answer A): ONE EDGE RULE for every membership test that is not the closure cutter.

Water running ALONG an area's or MU's line (the T1392 mark, `clean_cut.on_edge`: 5 m or more within 1 m of it) is in
both sides, whichever side millimetres of rounding put it; a piece touching the line only at its end, or reaching less
than the area's threshold past the 1 m zone, is not in the other side (`border.ALONG_A_LINE_IS_IN_BOTH_SIDES`). And the
T1392 review's two gaps in the closure cutter: a line's END meeting the edge at a shallow angle is no mark
(`clean_cut.AN_APPROACH_IS_NOT_ON_EDGE`), and a short mark grows no band (`clean_cut.A_SHORT_MARK_SEEDS_NO_BAND`), which
G5 enforces on the built pieces. Synthetic geometry only.

        Region 5 / MU 1-1 / the park side      x = 1000      Region 7A / MU 1-2
"""

from __future__ import annotations

import math

import pytest
from shapely.geometry import LineString, box

from pipeline.atlas.graph.blk_chains import build_blk_chains
from pipeline.atlas.graph.graph import build_section_geometries, build_stream_graph
from pipeline.atlas.splits import area_cut_gate as G
from pipeline.atlas.splits import border as BD
from pipeline.atlas.splits import clean_cut as CC
from pipeline.common.models import NodeKind, StreamGraph, StreamNode
from pipeline.tests.test_border import _fid

WEST, EAST = box(0, 0, 1000, 2000), box(1000, 0, 2000, 2000)
REGIONS = {"area:region:5": WEST, "area:region:7a": EAST}
MUS = {"1-1": WEST, "1-2": EAST}
PARK = "area:park:p"


def _graph(*lines):
    """One blue line per (blk, coords), uncut."""
    fids = [_fid(f"{blk}1", blk, str(100 + k), coords, 0, LineString(coords).length)
            for k, (blk, coords) in enumerate(lines)]
    chains = build_blk_chains(fids, {})
    return build_stream_graph(chains, fids, {}, {}), build_section_geometries(chains, fids, {})


def _areas(g, blk):
    return {a for nid, n in g.nodes.items() if nid.startswith(f"{blk}:") for a in n.in_areas}


def _mus(g, blk):
    return {m for nid, n in g.nodes.items() if nid.startswith(f"{blk}:") for m in n.mus}


# ============================================================================ membership: regions and areas

def test_a_river_on_a_region_line_is_in_both_regions_whichever_side_rounding_puts_it(monkeypatch):
    """The West Road on the 7A / 5 line (T1333 step 6: 7A lost 18.1 km when the line was re-rounded by millimetres):
    a 1 km river 0.3 mm inside Region 5, and the same river 0.3 mm inside 7A, is in both. The switch off: one only."""
    for x in (1000 - 0.0003, 1000 + 0.0003):
        g, geoms = _graph(("R", [(x, 100), (x, 1100)]))
        BD.mark_inside_areas(g, geoms, dict(REGIONS))
        assert _areas(g, "R") == set(REGIONS), x
    monkeypatch.setattr(BD, "ALONG_A_LINE_IS_IN_BOTH_SIDES", False)
    g, geoms = _graph(("R", [(1000 - 0.0003, 100), (1000 - 0.0003, 1100)]))
    BD.mark_inside_areas(g, geoms, dict(REGIONS))
    assert _areas(g, "R") == {"area:region:5"}, "the switch off: rounding decides"


def test_a_piece_whose_end_runs_a_few_metres_along_a_park_line_is_not_in_the_park(monkeypatch):
    """Kluskoil Lake Park: a 23 km piece of the West Road was in the park by about 4 m, all within 1 m of its line.
    A piece whose last 4 m lie 0.5 m inside the park is not in it; one 0.5 m inside for 50 m runs along the line and
    is. The switch off: any length inside over 1 m counts again."""
    end_in = [(500, 500), (1000.5, 501), (1000.5, 505)]
    along = [(500, 500), (1000.5, 501), (1000.5, 551)]
    g, geoms = _graph(("K", end_in), ("A", along))
    BD.mark_inside_areas(g, geoms, {PARK: EAST})
    assert _areas(g, "K") == set() and _areas(g, "A") == {PARK}
    monkeypatch.setattr(BD, "ALONG_A_LINE_IS_IN_BOTH_SIDES", False)
    g, geoms = _graph(("K", end_in))
    BD.mark_inside_areas(g, geoms, {PARK: EAST})
    assert _areas(g, "K") == {PARK}


def test_the_threshold_past_the_edge_zone_decides_a_piece_reaching_across():
    """The area's threshold is unchanged and read past the 1 m zone: a piece crossing 3 m into a park is in it (2 m
    beyond the zone, over the park's 1 m); one 1.5 m in is not (0.5 m beyond); a region still wants more than 5 m
    (`regions.holds`): 3 m in is not in Region 7A, 40 m in is."""
    g, geoms = _graph(("D", [(500, 500), (1003, 500)]), ("S", [(500, 700), (1001.5, 700)]),
                      ("F", [(500, 900), (1040, 900)]))
    BD.mark_inside_areas(g, geoms, {PARK: EAST, "area:region:7a": EAST})
    assert _areas(g, "D") == {PARK}
    assert _areas(g, "S") == set()
    assert _areas(g, "F") == {PARK, "area:region:7a"}


def test_a_piece_ending_on_a_park_line_at_a_shallow_angle_is_not_in_the_park():
    """A piece meeting the line at 10 degrees lies within 1 m of it for its last 5.8 m: its end alone, not water along
    the line (`clean_cut.AN_APPROACH_IS_NOT_ON_EDGE`)."""
    t = math.radians(10)
    g, geoms = _graph(("E", [(1000 - 400 * math.sin(t), 1000 - 400 * math.cos(t)), (1000, 1000)]))
    BD.mark_inside_areas(g, geoms, {PARK: EAST})
    assert _areas(g, "E") == set()


# ============================================================================ membership: management units

def test_a_piece_ending_on_an_mu_line_is_in_its_own_mu_only(monkeypatch):
    """11,560 of the 11,796 MU changes in T1333 step 6 were a piece ending on an MU line (a bare `intersects`). It is in
    its own MU only; a piece crossing well into the next is in both. The switch off: the touch counts again."""
    g, geoms = _graph(("P", [(500, 500), (1000, 500)]), ("C", [(500, 700), (1100, 700)]))
    BD.mark_mus(g, geoms, dict(MUS))
    assert _mus(g, "P") == {"1-1"} and _mus(g, "C") == {"1-1", "1-2"}
    monkeypatch.setattr(BD, "ALONG_A_LINE_IS_IN_BOTH_SIDES", False)
    g, geoms = _graph(("P", [(500, 500), (1000, 500)]))
    BD.mark_mus(g, geoms, dict(MUS))
    assert _mus(g, "P") == {"1-1", "1-2"}


def test_a_river_along_an_mu_line_is_in_both_mus_whichever_side():
    """The Fraser on MU 2-8's line (a 22.7 km piece left 2-8 on re-rounding): along the line = both MUs."""
    for x in (1000 - 0.0003, 1000 + 0.0003):
        g, geoms = _graph(("R", [(x, 100), (x, 1100)]))
        BD.mark_mus(g, geoms, dict(MUS))
        assert _mus(g, "R") == {"1-1", "1-2"}, x


def test_a_piece_the_rule_leaves_in_no_mu_keeps_the_one_holding_most_of_it_and_is_written(tmp_path):
    """Coverage stays 100%: a 1.8 m piece ACROSS the MU line (wholly in the 1 m zone, but no longer than a crossing
    stays in it, nothing past the zone) is in neither MU by the rule; it keeps the MU holding most of its length (1 m
    of 1.8 in 1-1), and every such piece is recorded and written (`mu_fallback.json`): no silent pick."""
    import json
    g, geoms = _graph(("T", [(999.0, 500), (1000.8, 500)]), ("Q", [(999.1, 700), (1000.9, 700)]))
    stats: dict = {}
    BD.mark_mus(g, geoms, dict(MUS), stats=stats)
    assert _mus(g, "T") == {"1-1"} and _mus(g, "Q") == {"1-1"} and stats["kept_the_mu_holding_most"] == 2
    p = BD.write_mu_fallback(tmp_path, stats["mu_fallback"])
    got = json.loads(p.read_text())
    assert p.name == "mu_fallback.json" and got["pieces"] == 2 and "_about" in got
    assert [r["node"] for r in got["rows"]] == sorted(r["node"] for r in got["rows"])
    (q,) = [r for r in got["rows"] if r["node"].startswith("Q:")]
    assert q["kept"] == "1-1" and q["tie_by_id"] is True and q["in_each_mu_m"] == {"1-1": 0.9, "1-2": 0.9}
    (t,) = [r for r in got["rows"] if r["node"].startswith("T:")]
    assert t["tie_by_id"] is False and t["in_each_mu_m"] == {"1-1": 1.0, "1-2": 0.8}


def test_a_piece_outside_bc_ending_on_its_line_keeps_no_mu_and_one_in_bc_always_keeps_one(monkeypatch, tmp_path):
    """T1399 side atlas: all 434 pieces the rule left in no MU lay outside B.C. (`out_of_bc`: the Kootenay's 263 km
    U.S. loop) and ended on its line; the fallback gave them the MU they touch, and live gave 238 one and 196 none, by
    millimetres. Its own side has no MU: none, whichever side 0.5 mm of rounding puts its end, recorded with `kept`
    null. The SAME line in B.C. (a mouth past the coast line) keeps the MU it reaches: no zone rule drops in B.C.
    (review: geometry alone cannot tell the two apart). The switch off: the piece outside keeps the MU it touches."""
    import json
    from dataclasses import replace

    def _outside(g):
        for nid in [n for n in g.nodes if n.startswith("U:")]:
            g.nodes[nid] = replace(g.nodes[nid], out_of_bc=True)
        return g

    for end in (2000 - 0.0005, 2000 + 0.0005, 2000.0):
        g, geoms = _graph(("U", [(end, 500), (2400.0, 500)]))
        stats: dict = {}
        BD.mark_mus(_outside(g), geoms, dict(MUS), stats=stats)
        assert _mus(g, "U") == set(), end
    assert stats["outside_every_mu"] == 1 and "kept_the_mu_holding_most" not in stats
    (row,) = json.loads(BD.write_mu_fallback(tmp_path, stats["mu_fallback"]).read_text())["rows"]
    assert row["kept"] is None and row["outside_every_mu_m"] == 400.0 and row["tie_by_id"] is False
    g, geoms = _graph(("U", [(2000.0, 500), (2400.0, 500)]))
    stats = {}
    BD.mark_mus(g, geoms, dict(MUS), stats=stats)
    assert _mus(g, "U") == {"1-2"} and stats["kept_the_mu_holding_most"] == 1
    monkeypatch.setattr(BD, "A_PIECE_OUTSIDE_EVERY_MU_KEEPS_NONE", False)
    g, geoms = _graph(("U", [(2000.0, 500), (2400.0, 500)]))
    BD.mark_mus(_outside(g), geoms, dict(MUS))
    assert _mus(g, "U") == {"1-2"}


def test_a_short_piece_lying_on_a_line_is_in_both_sides_under_a_millimetre_of_rounding():
    """T1399 review: a 4 m piece on the A / B line (under the 5 m mark) was in both when exact and in one when the line
    moved 1 mm. Wholly within the 1 m zone and longer than twice it (a crossing never stays in the zone that long), it
    lies on the line: in both, under +-1 mm. A 1.8 m piece across the line is not on it (in neither park side)."""
    for off in (-0.001, 0.0, 0.001):
        g, geoms = _graph(("S", [(1000 + off, 100), (1000 + off, 104)]))
        BD.mark_inside_areas(g, geoms, {"area:park:a": WEST, "area:park:b": EAST})
        assert _areas(g, "S") == {"area:park:a", "area:park:b"}, off
    g, geoms = _graph(("X", [(999.0, 500), (1000.8, 500)]))
    BD.mark_inside_areas(g, geoms, {"area:park:a": WEST, "area:park:b": EAST})
    assert _areas(g, "X") == set()


def test_on_edge_measures_each_part_of_a_multilinestring_alone():
    """T1399 review: the parts of a MultiLineString were measured end to end and merged, so two 4 m stretches 200 m
    apart made one 8 m mark. Each part is its own line; a part 6 m along the edge is marked at its own measure."""
    from shapely.geometry import MultiLineString
    zone = CC.edge_zone(WEST.boundary)
    two = MultiLineString([[(1000.2, 100), (1000.2, 104)], [(1000.2, 300), (1000.2, 304)]])
    assert CC.on_edge(two, zone) == []
    one = MultiLineString([[(1500, 100), (1500, 110)], [(1000.2, 300), (1000.2, 306)]])
    assert [(round(a, 6), round(b, 6)) for a, b in CC.on_edge(one, zone)] == [(10.0, 16.0)]
    g, geoms = _graph(("M", [(500, 500), (600, 500)]))
    nid = next(iter(g.nodes))
    geoms[nid] = MultiLineString(list(two.geoms) + [LineString([(900, 500), (910, 500)])])   # + 10 m deep in WEST
    BD.mark_inside_areas(g, geoms, {"area:park:b": EAST})
    assert _areas(g, "M") == set(), "two 4 m touches 200 m apart are no water along the line"


# ============================================================================ the closure cutter and G5

TALL = box(1000, 0, 3000, 3000)          # west edge x = 1000
AID, NAME = "area:ecological_reserves:r", "R"


def _shallow(deg=10.0, length=400.0):
    t = math.radians(deg)
    return LineString([(1000 - length * math.sin(t), 1000 - length * math.cos(t)), (1000, 1000)])


def test_a_line_ending_on_the_edge_at_a_shallow_angle_is_not_closed(monkeypatch):
    """The T1392 review's first probe: a 400 m line ending on the edge at 10 degrees was marked for its last 5.8 m and
    the floor closed 300-400 m. Its end alone is no mark ("Ends alone: not in"). A line running 50 m along the edge
    0.3 m out before it ends is still marked and closed. The switch off: the end is marked again."""
    zone = CC.edge_zone(TALL.boundary)
    line = _shallow()
    assert CC.on_edge(line, zone) == [] and CC.decide_area(line, TALL, TALL.boundary)[1] == []
    along_end = LineString([(500, 1000), (999.7, 1000.5), (999.7, 1050)])
    assert len(CC.on_edge(along_end, zone)) == 1
    assert CC.decide_area(along_end, TALL, TALL.boundary)[1][-1][1] == along_end.length
    monkeypatch.setattr(CC, "AN_APPROACH_IS_NOT_ON_EDGE", False)
    assert CC.decide_area(line, TALL, TALL.boundary)[1] == [(300.0, 400.0)]


def _creek():
    """The review's second probe: 20 m outside the edge for 2 km, coming within 0.5 m of it for 6 m once."""
    return LineString([(980, 100), (980, 1000), (999.5, 1010), (999.5, 1016), (980, 1026), (980, 2100)])


def test_a_short_mark_on_a_creek_beside_the_edge_grows_no_band(monkeypatch):
    """The band joined the whole 2 km creek to its 7 m mark (closed 0-2,024 m). A mark under the floor seeds no band:
    the mark is closed and the floor grows it to 100 m, nothing more. The switch off: the whole creek again."""
    line = _creek()
    (a, b), = CC.on_edge(line, CC.edge_zone(TALL.boundary))
    inside = CC.decide_area(line, TALL, TALL.boundary)[1]
    assert len(inside) == 1 and inside[0][0] <= a and b <= inside[0][1]
    assert abs((inside[0][1] - inside[0][0]) - CC.MIN_PIECE_M) < 1e-6
    monkeypatch.setattr(CC, "A_SHORT_MARK_SEEDS_NO_BAND", False)
    assert CC.decide_area(line, TALL, TALL.boundary)[1] == [(0.0, line.length)]


def _morice():
    """T1405: the Morice entering its ecological reserve along the edge. From 70 m out it reaches the edge, runs on it
    (0.3 m out) for 87 m, drifts up to 9 m off for about 150 m, runs on it again for 17 m, and goes straight on inside."""
    return LineString([(930, 0), (999.7, 200), (999.7, 287), (991, 360), (999.7, 434), (999.7, 451), (1030, 470),
                       (1030, 700)])


def _rev(line):
    return LineString(list(line.coords)[::-1])


def _both_ways(line):
    """`decide_area`'s inside for `line` and for it drawn the other way (mapped back to `line`'s measure)."""
    L = line.length
    fwd = CC.decide_area(line, TALL, TALL.boundary)[1]
    back = sorted((L - hi, L - lo) for lo, hi in CC.decide_area(_rev(line), TALL, TALL.boundary)[1])
    return fwd, back


def test_a_short_mark_before_a_seed_is_joined_both_ways(monkeypatch):
    """Judged from the mouth up, the band joined a seed only to the runs after it: the Morice's 17 m mark refused the
    band (a short mark seeds none) before the inside water it runs on into was reached, so the 150 m between its two
    marks stayed open (141 m of its reserve's closure, T1333's binding diff), while the same line drawn the other way
    closed whole. Now the band joins both ways: from the first mark to the line's end, either way. The approach from
    70 m out stays open. The review's creek is still one mark alone (tests above and below). The switch off: the gap
    is open again, and only that way."""
    line = _morice()
    on = CC.on_edge(line, CC.edge_zone(TALL.boundary))
    assert len(on) == 2 and on[1][1] - on[1][0] < CC.MIN_PIECE_M and on[0][1] - on[0][0] < CC.MIN_PIECE_M
    st = {}
    inside = CC.decide_area(line, TALL, TALL.boundary, stats=st)[1]
    assert inside == [(on[0][0], line.length)], inside
    assert st.get("outside_runs_joined_back_by_the_band") == 1, st
    fwd, back = _both_ways(line)
    assert len(back) == 1 and abs(back[0][0] - fwd[0][0]) < 1e-6 and abs(back[0][1] - fwd[0][1]) < 1e-6, (fwd, back)
    monkeypatch.setattr(CC, "THE_BAND_JOINS_BOTH_WAYS", False)
    fwd, back = _both_ways(line)
    assert len(fwd) == 2 and fwd[0][1] < on[1][0] and fwd[1] == (on[1][0], line.length), fwd
    assert len(back) == 1, back


@pytest.mark.parametrize("step", [(1002.5, "a 4 m dip inside"), (997.5, "a 3 m step 2 m out")])
def test_a_long_mark_reached_across_a_dip_or_a_step_joins_both_ways(step):
    """The review's probes: the Morice's two short marks, then a 145 m mark (it seeds) reached across a dip under
    `DIP_M` inside or a step just outside the 1 m zone. One pass from the mouth up left the 134 m between the short
    marks open; drawn the other way it closed. Now both ways close it."""
    x, _why = step
    line = LineString([(930, 0), (999.7, 200), (999.7, 287), (991, 360), (999.7, 434), (999.7, 451), (x, 452.5),
                       (x, 453.5), (999.7, 455), (999.7, 600), (900, 650), (800, 1200)])
    on = CC.on_edge(line, CC.edge_zone(TALL.boundary))
    fwd, back = _both_ways(line)
    assert len(fwd) == 1 and fwd[0][0] <= on[0][0] + 1e-6 and fwd[0][1] >= on[-1][1] - 1e-6, (fwd, on)
    assert len(back) == 1 and abs(back[0][0] - fwd[0][0]) < 1e-6 and abs(back[0][1] - fwd[0][1]) < 1e-6, (fwd, back)


def test_the_join_back_runs_on_through_a_chain_of_short_marks():
    """Three short marks 150 m apart along the edge, then a seed running deep inside (past the band): the pass back
    joins the seed to the last mark, then the joined run (now seeded) to the one before, and so on: closed from the
    first mark to the line's end, the same both ways (the mutation report of #578: one join back was all the tests
    asked for)."""
    line = LineString([(930, 0), (999.7, 200), (999.7, 287), (991, 360), (999.7, 434), (999.7, 451), (991, 520),
                       (999.7, 590), (999.7, 607), (1030, 630), (1100, 700), (1100, 900)])
    on = CC.on_edge(line, CC.edge_zone(TALL.boundary))
    assert len(on) == 3 and all(b - a < CC.MIN_PIECE_M for a, b in on), on
    st = {}
    inside = CC.decide_area(line, TALL, TALL.boundary, stats=st)[1]
    assert inside == [(on[0][0], line.length)], inside
    assert st.get("outside_runs_joined_back_by_the_band") == 2, st
    fwd, back = _both_ways(line)
    assert len(back) == 1 and abs(back[0][0] - fwd[0][0]) < 1e-6 and abs(back[0][1] - fwd[0][1]) < 1e-6, (fwd, back)


def test_the_join_back_stops_where_the_water_between_leaves_the_band():
    """The Morice's shape, but between its two marks the river strays 100 m out (past the 50 m band): the pass back
    joins nothing across it. The first mark stays the floor around it, the second runs on inside, either way."""
    line = LineString([(930, 0), (999.7, 200), (999.7, 287), (900, 360), (999.7, 434), (999.7, 451), (1030, 470),
                       (1100, 540), (1100, 700)])
    on = CC.on_edge(line, CC.edge_zone(TALL.boundary))
    assert len(on) == 2, on
    fwd, back = _both_ways(line)
    for inside in (fwd, back):
        assert len(inside) == 2, inside
        assert abs((inside[0][1] - inside[0][0]) - CC.MIN_PIECE_M) < 1e-6, inside
        assert abs(inside[1][0] - on[1][0]) < 1e-6 and abs(inside[1][1] - line.length) < 1e-6, inside


def test_a_dip_after_a_creeks_mark_is_no_seed():
    """The review's creek with a 4 m inside dip right after its mark: a dip is positional error, not inside water, so
    it seeds nothing and the creek stays the floor around its mark (not the whole 2 km), either way it is drawn."""
    line = LineString([(980, 100), (980, 1000), (999.5, 1010), (999.5, 1016), (1002, 1017), (1002, 1018), (980, 1028),
                       (980, 2100)])
    fwd, back = _both_ways(line)
    for inside in (fwd, back):
        assert len(inside) == 1 and inside[0][1] - inside[0][0] < 2 * CC.MIN_PIECE_M, inside


def _pieces(line, cuts, member):
    """`line` cut at `cuts` (relative), pieces whose middle lies in `member` intervals are members."""
    from shapely.ops import substring
    g, geoms = StreamGraph(), {}
    ms = [0.0] + sorted(cuts) + [line.length]
    for lo, hi in zip(ms, ms[1:]):
        nid = f"C:{lo:.1f}"
        mem = any(a <= (lo + hi) / 2 <= b for a, b in member)
        g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk="C", down_m=lo, up_m=hi, length_m=hi - lo,
                                  in_areas=(AID,) if mem else ())
        geoms[nid] = substring(line, lo, hi)
    return g, geoms


def test_g5_refuses_a_long_run_grown_from_a_short_mark_and_passes_the_floor_around_it():
    """G5 still stops the probe's old closure (the creek a member for 2 km from its 7 m mark), and passes what the
    cutter now closes (the floor around the mark). Its marks are read on the cutter's lines: the whole near-band chain,
    not the member run alone."""
    line = _creek()
    g, geoms = _pieces(line, [], [(0.0, line.length)])
    res = G.measure(g, geoms, [(AID, NAME, TALL)])
    assert res["counts"]["G5"] == 1, res["counts"]
    lo, hi = CC.decide_area(line, TALL, TALL.boundary)[1][0]
    g, geoms = _pieces(line, [lo, hi], [(lo, hi)])
    res = G.measure(g, geoms, [(AID, NAME, TALL)])
    assert res["counts"]["G5"] == 0, res["checks"]["G5"]
