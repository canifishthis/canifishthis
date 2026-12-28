"""THE BRAID SWEEP (T67): a cut also cuts a side channel of its river — but only one that attaches to the
host on BOTH sides of the cut (owner 2026-10-24: "a cut may only take a braid that attaches to the mainstem
on both sides of the cut point"; South Atnarko, a network touching one side only, is never cut).

The twelve R14 fixtures (the R14 braid split plan §Tests, cut in T1081) and the mutation pins:
the gate off cuts the one-sided South-Atnarko network; the edge pass off leaks the braid across the cut;
the own-water check off cuts another water's network. Fixture 12 (the reach) is `test_reach_braid_cuts.py`;
the length cuts' junction choice is `test_length_braids.py`. No data: each graph is a few hand-drawn lines.

Coordinates are metres; the host H runs along y = 0 from its mouth at x = 0, so its route measure IS x.
"""

from __future__ import annotations

import random

import pytest
from shapely.geometry import LineString, Point

from pipeline.atlas.splits import braid_sweep as BS
from pipeline.atlas.splits.sectionizer import split_graph_at
from pipeline.common.models import AnchorType, FlowEdge, NodeKind, SplitPoint, StreamGraph, StreamNode

S = NodeKind.stream


def _piece(blk, coords, *, down=0.0, gnis="", name="", wsc="100", et=("1000",)):
    ln = LineString(coords)
    up = down + ln.length
    return StreamNode(node_id=f"{blk}:{int(down)}", kind=S, blk=blk, wsc=wsc, gnis_id=gnis,
                      display_name=name, down_m=down, up_m=up, length_m=ln.length,
                      edge_types=tuple(et)), ln


class _G:
    """A host H (gnis 9, 'X River', wsc 100) plus side lines; `join(a, b, at)` = a flows into b."""

    def __init__(self, host=((0, 0), (3000, 0))):
        self.g = StreamGraph()
        self.geoms: dict = {}
        self.add("H", list(host), gnis="9", name="X River")

    def add(self, blk, coords, **kw):
        n, ln = _piece(blk, coords, **kw)
        self.g.nodes[n.node_id] = n
        self.geoms[n.node_id] = ln
        return n.node_id

    def join(self, a, b, at, xy=None):
        x, y = xy if xy is not None else (0.0, 0.0)
        self.g.edges.append(FlowEdge(from_node=a, to_node=b, at_measure=float(at), x=x, y=y))

    def braid(self, blk, coords, mouth_on_host, head_on_host, xy_head=None, **kw):
        """A side channel leaving the host at `head_on_host` and rejoining it at `mouth_on_host`."""
        nid = self.add(blk, coords, **kw)
        n = self.g.nodes[nid]
        self.join(nid, "H:0", mouth_on_host, xy=coords[0])
        self.join("H:0", nid, n.up_m, xy=xy_head if xy_head is not None else coords[-1])
        return nid

    def done(self):
        up, down = {}, {}
        for i, e in enumerate(self.g.edges):
            up.setdefault(e.to_node, []).append(i)
            down.setdefault(e.from_node, []).append(i)
        self.g.up_adj, self.g.down_adj = up, down
        return self.g, self.geoms


def _cut(sid, m, blk="H", source="curated"):
    return SplitPoint(split_id=sid, blk=blk, route_measure=float(m), fid="", label=sid,
                      anchor_type=AnchorType.point, source=source)


def _apply(g, geoms, pts):
    """What build.py does: sweep on the uncut graph, cut the hosts, cut the braids, edges, re-homes."""
    res = BS.sweep(g, geoms, pts)
    split_graph_at(g, geoms, pts)
    split_graph_at(g, geoms, res.points, exact=True)
    BS.apply_rehomes(g, res.rehomes)
    BS.rehome_host_edges(g, geoms, pts)
    BS.make_edges_consistent(g, geoms, res)
    return res, BS.residual_straddles(g, geoms, pts)


def _pieces(g, blk):
    return sorted((n for n in g.nodes.values() if n.blk == blk), key=lambda n: n.down_m)


def _host_sides_of(g, nid, M):
    """Which side of M each host piece this node touches lies on."""
    out = set()
    for e in g.edges:
        o = e.to_node if e.from_node == nid else e.from_node if e.to_node == nid else None
        if o is None or e.kind == "continuation":
            continue
        n = g.nodes[o]
        if n.blk == "H":
            out.add("lo" if n.up_m <= M + 1e-6 else "hi")
    return out


# the standard braid: rejoins the host at 800, leaves it at 1200, runs 100 m north of it
BRAID = [(800, 0), (850, 100), (1150, 100), (1200, 0)]


def _one_braid(**kw):
    G = _G()
    G.braid("B", BRAID, 800, 1200, **kw)
    return G.done()


# ---------------------------------------------------------------- 1. one braid across one cut


def test_1_a_braid_across_one_cut_is_cut_once_and_each_half_meets_its_own_side():
    g, geoms = _one_braid()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert [c.gate for c in res.cases] == ["cut"]
    assert len(res.points) == 1 and res.points[0].blk == "B" and res.points[0].split_id == "c"
    lo, hi = _pieces(g, "B")
    assert _host_sides_of(g, lo.node_id, 1000) == {"lo"}
    assert _host_sides_of(g, hi.node_id, 1000) == {"hi"}
    assert lo.upper_bound.boundary_id == "split:c"          # the split's OWN id, on the braid
    assert resid == []


def test_1b_the_braid_copy_keeps_the_cuts_authored_offset_and_confidence():
    """T1493 lane K: the sweep's copy of a curated cut carries its authored offset and confidence, as the host cut
    does (`splits.resolved.json` wrote 13 braid copies bare; the sidecar wrote them from the def)."""
    from dataclasses import replace
    g, geoms = _one_braid()
    host = replace(_cut("c", 1000), anchor_offset_m=200.0, anchor_offset_dir="downstream", confidence="low")
    res, _ = _apply(g, geoms, [host])
    (p,) = res.points
    assert (p.blk, p.anchor_offset_m, p.anchor_offset_dir, p.confidence) == ("B", 200.0, "downstream", "low")


# ---------------------------------------------------------------- 2. both cuts of a between


def test_2_a_braid_across_both_cuts_of_a_between_is_three_pieces_the_middle_inside():
    g, geoms = _one_braid()
    res, resid = _apply(g, geoms, [_cut("lo", 950), _cut("hi", 1050)])
    ps = _pieces(g, "B")
    assert len(ps) == 3
    assert ps[1].lower_bound.boundary_id == "split:lo" and ps[1].upper_bound.boundary_id == "split:hi"
    assert _host_sides_of(g, ps[1].node_id, 950) == set()   # the middle touches no host piece
    assert resid == []


# ---------------------------------------------------------------- 3. an uncrossed partner


def test_3_a_network_partner_the_line_does_not_cross_follows_by_topology():
    G = _G()
    G.braid("B", BRAID, 800, 1200)
    # C leaves the host at 1600 and flows into B's top half: through, never crossed
    c = G.add("C", [(1150, 100), (1400, 150), (1600, 0)])
    G.join(c, "B:0", G.g.nodes["B:0"].up_m - 60)
    G.join("H:0", c, G.g.nodes[c].up_m, xy=(1600, 0))
    g, geoms = G.done()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert {p.blk for p in res.points} == {"B"}             # only the crossed piece is cut
    assert len(_pieces(g, "C")) == 1
    assert resid == []


# ---------------------------------------------------------------- 4. junction within 10 m


def test_4_a_junction_within_10_m_of_the_cut_is_rehomed_not_cut():
    G = _G()
    G.braid("B", [(995, 0), (1000, 3), (1400, 3), (1500, 0)], 995, 1500)
    g, geoms = G.done()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert [c.gate for c in res.cases] == ["rehomed: junction <10 m"]
    assert len(_pieces(g, "B")) == 1                        # no sliver
    assert _host_sides_of(g, "B:0", 1000) == {"hi"}
    assert resid == []


# ---------------------------------------------------------------- 5. South Atnarko (one side, far)


def _south_atnarko():
    """A long side network touching the host ONLY ABOVE the cut (at 1500 and 2600), routed back across
    the cut's line 1.5 km south of the host — South Atnarko → Atnarko, which the first review cut."""
    G = _G()
    G.braid("SA", [(1500, 0), (1500, -1500), (900, -1500), (900, -1800), (2600, -1800), (2600, 0)], 1500, 2600)
    return G.done()


def test_5_a_network_touching_one_side_only_is_never_cut_however_the_line_crosses_it():
    g, geoms = _south_atnarko()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert [c.gate for c in res.cases] == ["refused: one side"]
    assert len(_pieces(g, "SA")) == 1


def test_5_mutation_the_gate_off_cuts_south_atnarko(monkeypatch):
    monkeypatch.setattr(BS, "GATE_REFUSES_ONE_SIDE", False)
    g, geoms = _south_atnarko()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points, "with the gate off the one-sided network is cut — the gate is what refuses it"


# ---------------------------------------------------------------- 6. a bulge / ditch grid


def test_6_a_bulge_on_one_side_is_not_cut():
    G = _G()
    # leaves and rejoins the host above the cut, bulging back west across the line (an oxbow)
    G.braid("O", [(1100, 0), (900, -200), (1500, -200), (1500, 0)], 1100, 1500)
    # and a Serpentine-style 2300 ditch grid below it, one side only
    G.braid("D", [(300, 0), (300, 150), (700, 150), (700, 0)], 300, 700, et=("2300",))
    g, geoms = G.done()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert {c.gate for c in res.cases} <= {"refused: one side"}


# ---------------------------------------------------------------- 7. FWA x/y 1 km off


def test_7_an_edge_whose_xy_is_1_km_off_is_rehomed_by_end_geometry():
    G = _G()
    G.braid("B", BRAID, 800, 1200, xy_head=(200.0, 900.0))  # FWA's x/y for the head: 1 km away
    g, geoms = G.done()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert [c.gate for c in res.cases] == ["cut"]           # sided by geometry, so it straddles
    lo, hi = _pieces(g, "B")
    assert _host_sides_of(g, hi.node_id, 1000) == {"hi"}    # the head edge left the wrong piece
    assert _host_sides_of(g, lo.node_id, 1000) == {"lo"}
    assert resid == []


def test_7_mutation_the_edge_pass_off_leaks_the_braid_across_the_cut(monkeypatch):
    monkeypatch.setattr(BS, "EDGES_REHOMED_BY_GEOMETRY", False)
    G = _G()
    G.braid("B", BRAID, 800, 1200, xy_head=(200.0, 900.0))
    g, geoms = G.done()
    _apply(g, geoms, [_cut("c", 1000)])
    lo, hi = _pieces(g, "B")
    # _split_one trusted the x/y: the upper half meets only the host BELOW the cut — a leak
    assert _host_sides_of(g, hi.node_id, 1000) == {"lo"}


def _south_atnarko_off_xy():
    """A one-sided side channel (meets the host at 1300 and 1700, both above the cut) whose head edge FWA
    places 1 km below the cut by its x/y — South Atnarko's edge anomaly."""
    G = _G()
    G.braid("SA", [(1300, 0), (1350, -150), (1650, -150), (1700, 0)], 1300, 1700, xy_head=(400.0, 600.0))
    return G.done()


def test_7b_a_one_sided_networks_edge_with_bad_xy_is_rehomed_so_it_never_reads_as_straddling():
    g, geoms = _south_atnarko_off_xy()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert _host_sides_of(g, "SA:0", 1000) == {"hi"}
    assert resid == []


def test_7b_mutation_without_the_host_rehome_it_straddles(monkeypatch):
    monkeypatch.setattr(BS, "EDGES_REHOMED_BY_GEOMETRY", False)
    g, geoms = _south_atnarko_off_xy()
    _, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert _host_sides_of(g, "SA:0", 1000) == {"lo", "hi"}
    assert resid


# ---------------------------------------------------------------- 8. another water's network


def _other_water():
    G = _G()
    G.braid("B", BRAID, 800, 1200, gnis="77", name="Other Slough")
    return G.done()


def test_8_a_straddling_network_of_another_water_is_not_cut():
    g, geoms = _other_water()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert [c.gate for c in res.cases] == ["refused: another water"]


def test_8_mutation_the_own_water_check_off_cuts_it(monkeypatch):
    monkeypatch.setattr(BS, "ONLY_THE_HOSTS_OWN_WATER", False)
    g, geoms = _other_water()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points


def test_8b_a_ditch_is_not_the_rivers_own_water():
    G = _G()
    G.braid("D", BRAID, 800, 1200, et=("2300",))            # 2300-only, no gnis: owner Q1
    g, geoms = G.done()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == [] and [c.gate for c in res.cases] == ["refused: another water"]


# ---------------------------------------------------------------- 9. the line re-crosses the host


def test_9_the_line_is_clipped_where_it_recrosses_the_host():
    host = [(0, 0), (1200, 0), (1200, -300), (800, -300), (800, -600), (3000, -600)]
    G = _G(host=host)
    hl = G.g.nodes["H:0"]
    # B joins the host at x=500 (measure 500) and at (2500,-600), passing 900 m south: beyond the clip
    b = G.add("B", [(500, 0), (500, -900), (2500, -900), (2500, -600)])
    G.join(b, "H:0", 500.0, xy=(500, 0))
    head_m = BS.View(G.g, G.geoms).measure_of("H", __import__("shapely").geometry.Point(2500, -600))[0]
    G.join("H:0", b, G.g.nodes[b].up_m, xy=(2500, -600))
    g, geoms = G.done()
    assert hl.up_m > head_m > 1000
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == []
    assert [c.gate for c in res.cases] == ["refused: line misses"]


def _meander_case():
    host = [(0, 0), (1200, 0), (1200, -300), (800, -300), (800, -600), (3000, -600)]
    G = _G(host=host)
    b = G.add("B", [(500, 0), (500, -900), (2500, -900), (2500, -600)])
    G.join(b, "H:0", 500.0, xy=(500, 0))
    G.join("H:0", b, G.g.nodes[b].up_m, xy=(2500, -600))
    g, geoms = G.done()
    sp = SplitPoint(split_id="conf", blk="H", route_measure=1000.0, fid="", label="conf",
                    anchor_type=AnchorType.confluence, source="curated")
    return g, geoms, sp


def test_r3_a_confluence_line_is_not_clipped_at_a_meander():
    """Squamish/Ashlu's shape: the clipped square line stops at the meander; a confluence's line runs on
    straight across every channel and cuts the braid beyond it."""
    g, geoms, sp = _meander_case()
    res = BS.sweep(g, geoms, [sp], mouths={"conf": (1000.0, 0.0)})
    assert [p.blk for p in res.points] == ["B"]


def test_r3_mutation_clipped_the_confluence_line_misses(monkeypatch):
    monkeypatch.setattr(BS, "CONFLUENCE_CUTS_RUN_FROM_THE_MOUTH", False)
    g, geoms, sp = _meander_case()
    res = BS.sweep(g, geoms, [sp], mouths={"conf": (1000.0, 0.0)})
    assert res.points == [] and [c.gate for c in res.cases] == ["refused: line misses"]


# ---------------------------------------------------------------- 10. multi-crossing


def test_10_a_piece_crossing_the_line_several_times_is_cut_once_at_the_nearest():
    G = _G()
    G.braid("B", [(800, 0), (800, 100), (1100, 100), (1100, 200), (900, 200), (900, 300),
                  (1200, 300), (1200, 0)], 800, 1200)
    g, geoms = G.done()
    view = BS.View(g, geoms)
    res = BS.sweep(g, geoms, [_cut("c", 1000)], view=view)
    assert len(res.points) == 1
    q = view.point_on_piece("B:0", res.points[0].route_measure)
    assert abs(q.x - 1000) < 1e-6 and abs(q.y - 100) < 1e-6  # the crossing nearest the cut point


# ---------------------------------------------------------------- 11. order does not matter


def test_11_shuffled_inputs_give_identical_split_points():
    def build(seed):
        G = _G()
        G.braid("B", BRAID, 800, 1200)
        G.braid("E", [(1800, 0), (1850, -80), (2150, -80), (2200, 0)], 1800, 2200)
        g, geoms = G.done()
        rnd = random.Random(seed)
        items = list(g.nodes.items())
        rnd.shuffle(items)
        g.nodes = dict(items)
        pts = [_cut("a", 1000), _cut("b", 2000), _cut("g", 1990, source="gauge")]
        rnd.shuffle(pts)
        return BS.sweep(g, geoms, pts).points

    first = build(0)
    assert first and all(build(s) == first for s in range(1, 6))


# ---------------------------------------------------------------- the gate as a predicate


def _own_above_other_below():
    """08NM250's shape: an own piece O meets the host ABOVE the cut, and its only way to the host below is
    through a creek of another name X."""
    G = _G()
    o = G.add("O", [(900, 150), (1300, 150), (1400, 0)])
    x = G.add("X", [(600, 0), (800, 120), (900, 150)], gnis="55", name="X Creek", wsc="100-7")
    G.join("H:0", o, G.g.nodes[o].up_m, xy=(1400, 0))       # the host feeds O at 1400
    G.join(o, x, G.g.nodes[x].up_m, xy=(900, 150))         # O flows into X's head
    G.join(x, "H:0", 600.0, xy=(600, 0))                   # X joins the host at 600
    return G.done()


def test_a_straddle_carried_by_another_water_is_that_waters_not_the_hosts():
    g, geoms = _own_above_other_below()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points == [] and resid == []
    assert {c.gate for c in res.cases} == {"refused: another water"}


def test_mutation_without_the_own_path_rule_the_own_piece_reads_as_a_braid(monkeypatch):
    monkeypatch.setattr(BS, "ONLY_THE_HOSTS_OWN_WATER", False)
    g, geoms = _own_above_other_below()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert res.points or resid


def _area_on_two_lines():
    """An area edge crossing the host H at 2000 and a tributary T 18 m above its mouth (Tweedsmuir Park): a
    side piece P meets H at 500 (below H's crossing) and T at 500 (above T's). Two lines, two boundaries."""
    G = _G()
    t = G.add("T", [(1000, 0), (1000, 1000)], gnis="5", name="T Creek", wsc="100-3")
    G.join(t, "H:0", 1000.0, xy=(1000, 0))
    p = G.add("P", [(500, 0), (700, 300), (1000, 500)])
    G.join(p, "H:0", 500.0, xy=(500, 0))
    G.join(t, p, G.g.nodes[p].up_m, xy=(1000, 500))
    g, geoms = G.done()
    pts = [SplitPoint(split_id="park", blk=b, route_measure=m, fid="", label="park",
                      anchor_type=AnchorType.area_boundary, source="curated") for b, m in (("H", 2000.0), ("T", 18.0))]
    return g, geoms, pts


def test_a_polygon_edge_is_judged_on_each_line_alone():
    g, geoms, pts = _area_on_two_lines()
    res, resid = _apply(g, geoms, pts)
    assert res.points == [] and resid == []


def test_mutation_sided_across_lines_a_polygon_edge_makes_a_false_straddle(monkeypatch):
    monkeypatch.setattr(BS, "PER_LINE_ANCHORS", frozenset())
    g, geoms, pts = _area_on_two_lines()
    res, resid = _apply(g, geoms, pts)
    assert res.points or resid or any(c.gate != "refused: one side" for c in res.cases)


def _gauge_on_a_named_side_channel():
    """A gauge whose coordinate sits on a NAMED side channel S of the river (Fraser 08MH028's shape)."""
    G = _G()
    G.braid("S", BRAID, 800, 1200, name="Cannery Channel", gnis="17805")      # gazetted, the river's code
    g, geoms = G.done()
    return g, geoms, G.g.nodes["S:0"].up_m / 2


def test_r3_a_gauge_on_a_named_side_channel_still_cuts_its_mainstem():
    g, geoms, m = _gauge_on_a_named_side_channel()
    res, resid = _apply(g, geoms, [_cut("gauge__X", m, blk="S", source="gauge")])
    assert [p.blk for p in res.points] == ["H"] and resid == []
    # a curated cut on the same channel still leaves the mainstem alone: it is another water
    g, geoms, m = _gauge_on_a_named_side_channel()
    res, _ = _apply(g, geoms, [_cut("c", m, blk="S")])
    assert res.points == [] and {c.gate for c in res.cases} == {"refused: another water"}


def test_r3_mutation_without_the_rule_the_gauge_leaves_its_mainstem(monkeypatch):
    monkeypatch.setattr(BS, "GAUGES_CUT_THEIR_RIVER", False)
    g, geoms, m = _gauge_on_a_named_side_channel()
    res, _ = _apply(g, geoms, [_cut("gauge__X", m, blk="S", source="gauge")])
    assert res.points == []


def _braid_with_creeks():
    """The standard braid, with two nameless creeks on it (08LF023's shape): T joins the braid above the cut
    and its course runs back across the cut line; U joins below and never crosses it."""
    G = _G()
    G.braid("B", BRAID, 800, 1200)
    t = G.add("T", [(1100, 100), (1000, 250), (900, 400)], wsc="100-5")
    G.join(t, "B:0", 361.8, xy=(1100, 100))
    u = G.add("U", [(900, 100), (900, 400)], wsc="100-6")
    G.join(u, "B:0", 161.8, xy=(900, 100))
    return G.done()


def test_r3_a_creek_on_a_braid_whose_course_crosses_the_cut_is_cut_too():
    g, geoms = _braid_with_creeks()
    res, resid = _apply(g, geoms, [_cut("c", 1000)])
    assert sorted(p.blk for p in res.points) == ["B", "T"] and resid == []
    assert len(_pieces(g, "T")) == 2 and len(_pieces(g, "U")) == 1   # U never crosses: whole, with its side


def test_r3_mutation_without_the_rule_the_creek_goes_wholesale(monkeypatch):
    monkeypatch.setattr(BS, "TRIBUTARIES_CROSSING_THE_CUT_ARE_CUT", False)
    g, geoms = _braid_with_creeks()
    res, _ = _apply(g, geoms, [_cut("c", 1000)])
    assert [p.blk for p in res.points] == ["B"]


def _confluence_on_a_side_channel():
    """Exchamsiks's shape: the tributary's mouth (1000, 400) lies on a slanted side channel S of the river H;
    a cut square to S would meet H at x = 1200, straight across from the mouth it meets H at x = 1000."""
    from dataclasses import replace
    G = _G()
    G.braid("S", [(400, 0), (600, 200), (1400, 600), (1600, 0)], 400, 1600)
    G.g.nodes["H:0"] = replace(G.g.nodes["H:0"], stream_magnitude=10)
    G.g.nodes["S:0"] = replace(G.g.nodes["S:0"], stream_magnitude=1)
    g, geoms = G.done()
    v = BS.View(g, geoms)
    m = v.measure_of("S", Point(1000, 400))[0]
    sp = SplitPoint(split_id="conf", blk="S", route_measure=m, fid="", label="conf",
                    anchor_type=AnchorType.confluence, source="curated")
    return g, geoms, sp


def test_r3_a_confluence_cut_runs_straight_across_from_the_mouth():
    g, geoms, sp = _confluence_on_a_side_channel()
    res = BS.sweep(g, geoms, [sp], mouths={"conf": (1000.0, 400.0)})
    assert [p.blk for p in res.points] == ["H"] and abs(res.points[0].route_measure - 1000.0) < 1.0


def test_r3_mutation_square_to_the_side_channel_the_cut_lands_200_m_off(monkeypatch):
    monkeypatch.setattr(BS, "CONFLUENCE_CUTS_RUN_FROM_THE_MOUTH", False)
    g, geoms, sp = _confluence_on_a_side_channel()
    res = BS.sweep(g, geoms, [sp], mouths={"conf": (1000.0, 400.0)})
    assert [p.blk for p in res.points] == ["H"] and abs(res.points[0].route_measure - 1000.0) > 100.0


def test_spans_a_braid_is_the_gate():
    g, geoms = _one_braid()
    v = BS.View(g, geoms)
    assert BS.spans_a_braid(v, "H", 1000.0)
    assert not BS.spans_a_braid(v, "H", 1500.0)             # above the braid
    assert not BS.spans_a_braid(v, "H", 800.0)              # at its mouth: both touches at/above


# ---------------------------------------------------------------- the build phase (atlas/build.py)


def test_cut_braids_is_the_phase_between_the_curated_cuts_and_the_areas(monkeypatch):
    from pipeline.atlas import build as AB
    order = []
    # T678 (owner 2026-11-11, "the cuts used for tidal should happen where cuts happen"): the coast cut comes before the
    # length cap, so the length cap is the last cut (it was after it under T660)
    phases = ("cut_border", "cut_curated", "cut_braids", "cut_areas", "cut_shores", "cut_length", "mark_membership")
    for ph in phases:
        monkeypatch.setattr(AB, ph, lambda b, ph=ph: order.append(ph))
    monkeypatch.setattr("pipeline.atlas.splits.sliver_gate.short_pieces", lambda g: set())
    b = type("B", (), {"graph": None, "fids": []})()
    AB.sectionize(b)
    assert order == list(phases)


def test_cut_braids_applies_the_sweep_judged_on_the_uncut_graph(tmp_path):
    """The phase does what `_apply` does after the host cut, and writes the review record."""
    import json
    from types import SimpleNamespace
    from pipeline.atlas import build as AB
    g, geoms = _one_braid()
    pts = [_cut("c", 1000)]
    res = BS.sweep(g, geoms, pts)                       # judged in cut_curated, before the host is cut
    applied: list = []
    split_graph_at(g, geoms, pts, applied=applied)
    b = SimpleNamespace(args=SimpleNamespace(out=str(tmp_path)), graph=g, geoms=geoms, fid_index=None,
                        applied_splits=applied, missed_splits=[], braid_sweep=res, braid_swept=pts, tick=lambda label: None)
    AB.cut_braids(b)
    lo, hi = _pieces(g, "B")
    assert _host_sides_of(g, lo.node_id, 1000) == {"lo"} and _host_sides_of(g, hi.node_id, 1000) == {"hi"}
    rec = json.loads((tmp_path / "braid_sweep.json").read_text())
    assert rec["stage"] == "curated" and rec["braid_cuts"] == 1 and rec["residual_straddles"] == []


def test_cut_braids_without_splits_is_a_no_op(tmp_path):
    from types import SimpleNamespace
    from pipeline.atlas import build as AB
    b = SimpleNamespace(args=SimpleNamespace(out=str(tmp_path)), braid_sweep=None, braid_swept=[])
    AB.cut_braids(b)
    assert not (tmp_path / "braid_sweep.json").exists()
