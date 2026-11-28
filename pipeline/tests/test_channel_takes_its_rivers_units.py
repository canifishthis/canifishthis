"""T1240 class 1 (RULINGS Z15): a loop of a river on a unit line is in both units, as the river is.

The Campbell River is the MU 1-6 / 1-10 line; its 331 m channel below Ladore Dam lies wholly on the 1-10 side, so by
polygon alone it is outside "Management Units 1-1 to 1-6" and reads open Jul 15-Aug 31 while the river beside it is
closed (the shipped 0.9.0 answer). The same on the Cottonwood (5 / 7A) and the West Road (5 / 6): the channels have no
Region 5 rules. `border.A_CHANNEL_TAKES_ITS_RIVERS_UNITS` makes a loop of the same water take every region and MU group
that every main-line piece it leaves and rejoins is in; never a park or reserve, never a spur, never another water's
channel. A single management unit (`mus`, never cut) is NOT taken: a PROPOSED default, not the owner's ruling (his
words name single MUs: "in mu 1-10 and 1-6"); no rule binds by a single MU today (RULINGS Z15)."""
from __future__ import annotations

import pytest
from shapely.geometry import LineString, Polygon

from pipeline.atlas.splits import border as BD
from dataclasses import replace

from pipeline.common.models import FlowEdge, NameSource, NameTuple, NodeKind, StreamGraph, StreamNode

GROUP = "area:mu_group:management_units_1_1_to_1_6"
PARK = "area:park:a_park"
SOUTH = Polygon([(-10, -100), (1010, -100), (1010, 50), (-10, 50)])     # unit 1-6 (and the group): south of y = 50
NORTH = Polygon([(-10, 50), (1010, 50), (1010, 200), (-10, 200)])      # unit 1-10


def _node(nid, blk, wsc, lo, hi):
    return StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, wsc=wsc, down_m=lo, up_m=hi, length_m=hi - lo)


def _world():
    """River R (wsc 500) drawn ON the line in two pieces, R:500 above R:0. Its loop L (same water, another blue line)
    leaves R:500 and rejoins R:0 at y = 80, wholly north. A spur P of the same water only flows into R:0. Another
    water's loop O (wsc 600) leaves and rejoins R too."""
    nodes = {
        "R:0": _node("R:0", "R", "500", 0, 500), "R:500": _node("R:500", "R", "500", 500, 1000),
        "L:0": _node("L:0", "L", "500", 0, 400),
        "P:0": _node("P:0", "P", "500", 0, 300),
        "O:0": _node("O:0", "O", "600", 0, 200),
    }
    geoms = {
        "R:0": LineString([(0, 50.0), (500, 50.0)]), "R:500": LineString([(500, 50.0), (1000, 50.0)]),
        "L:0": LineString([(700, 52), (700, 80), (300, 80), (300, 52)]),     # MUs are by touch: its ends stop short
        "P:0": LineString([(100, 150), (100, 52)]),
        "O:0": LineString([(900, 50), (900, 90), (800, 90), (800, 50)]),
    }
    edges = [FlowEdge("R:500", "R:0", 500.0), FlowEdge("R:500", "L:0", 0.0), FlowEdge("L:0", "R:0", 300.0),
             FlowEdge("P:0", "R:0", 100.0), FlowEdge("R:500", "O:0", 0.0), FlowEdge("O:0", "R:500", 800.0)]
    g = StreamGraph(nodes=nodes, edges=edges)
    for i, e in enumerate(edges):
        g.down_adj.setdefault(e.from_node, []).append(i)
        g.up_adj.setdefault(e.to_node, []).append(i)
    return g, geoms


def test_a_loop_of_a_river_on_the_unit_line_takes_the_unit_group():
    g, geoms = _world()
    BD.mark_inside_areas(g, geoms, {GROUP: SOUTH})
    assert GROUP in g.nodes["R:0"].in_areas and GROUP in g.nodes["R:500"].in_areas    # the river straddles the line
    assert GROUP in g.nodes["L:0"].in_areas          # its loop, wholly north, is the river: closed Jul 15-Aug 31
    assert GROUP not in g.nodes["P:0"].in_areas      # a spur is not a loop
    assert GROUP not in g.nodes["O:0"].in_areas      # another water's channel keeps its own


def test_a_loop_takes_the_region_of_its_river_but_never_an_mu():
    """Regions and MU groups are cut where a river crosses them, so a main-line piece in two is ON the line; the 225
    MUs are never cut, so a long piece crossing one holds both and its loops must not take them (2,624 km measured)."""
    g, geoms = _world()
    BD.mark_inside_areas(g, geoms, {"area:region:5": SOUTH, "area:region:7a": NORTH})
    assert set(g.nodes["L:0"].in_areas) == {"area:region:5", "area:region:7a"}
    BD.mark_mus(g, geoms, {"1-6": SOUTH, "1-10": NORTH})
    assert set(g.nodes["L:0"].mus) == {"1-10"} and set(g.nodes["R:0"].mus) == {"1-6", "1-10"}


def test_a_loop_takes_only_what_every_main_line_piece_it_touches_holds():
    """A loop leaving a piece in both units and rejoining one in a single unit (the river has left the line) takes
    only the unit both hold."""
    g, geoms = _world()
    geoms["R:0"] = LineString([(0, 120.0), (500, 120.0)])                        # R:0 wholly north
    BD.mark_inside_areas(g, geoms, {"area:region:5": SOUTH, "area:region:7a": NORTH})
    assert set(g.nodes["L:0"].in_areas) == {"area:region:7a"}


def test_a_park_is_never_taken_from_the_river():
    g, geoms = _world()
    BD.mark_inside_areas(g, geoms, {PARK: SOUTH})
    assert PARK in g.nodes["R:0"].in_areas
    assert PARK not in g.nodes["L:0"].in_areas


def test_the_rule_is_idempotent():
    g, geoms = _world()
    assert BD.mark_inside_areas(g, geoms, {GROUP: SOUTH}) > 0
    assert BD.mark_inside_areas(g, geoms, {GROUP: SOUTH}) == 0


def test_mutation_pin_off_the_loop_keeps_its_polygon_answer(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(BD, "A_CHANNEL_TAKES_ITS_RIVERS_UNITS", False)
    g, geoms = _world()
    BD.mark_inside_areas(g, geoms, {GROUP: SOUTH})
    assert GROUP not in g.nodes["L:0"].in_areas


def _named(g, *, channel_name):
    """The river gazetted (gnis 7, "R River"); its loop L with no gnis of its own, inheriting the name (the Campbell's
    channel), or curated with a name of its own."""
    side = (NameTuple("R River", NameSource.side_channel, gnis_id="7"),)
    for nid in ("R:0", "R:500"):
        g.nodes[nid] = replace(g.nodes[nid], gnis_id="7", display_name="R River")
    g.nodes["L:0"] = replace(g.nodes["L:0"], display_name=channel_name, name_tuples=side)
    return g


def test_a_loop_inheriting_its_rivers_name_is_the_river():
    g, geoms = _world()
    _named(g, channel_name="R River")
    BD.mark_inside_areas(g, geoms, {GROUP: SOUTH})
    assert GROUP in g.nodes["L:0"].in_areas


def test_a_loop_with_a_name_of_its_own_is_another_water():
    g, geoms = _world()
    _named(g, channel_name="Seabird Side Channel")
    BD.mark_inside_areas(g, geoms, {GROUP: SOUTH})
    assert GROUP not in g.nodes["L:0"].in_areas


def test_river_loops_names_the_main_line_pieces():
    g, _ = _world()
    assert BD.river_loops(g) == {"L:0": ("R:0", "R:500")}


def test_the_rule_reports_what_it_changed(tmp_path):
    """AGENTS rule 12: each gained label, with the main-line pieces it came from, in a sorted record on the graph."""
    import json
    g, geoms = _world()
    BD.mark_inside_areas(g, geoms, {GROUP: SOUTH, "area:region:5": SOUTH})
    assert BD.river_units_record(g) == [
        {"piece": "L:0", "label": "area:mu_group:management_units_1_1_to_1_6", "from": ["R:0", "R:500"]},
        {"piece": "L:0", "label": "area:region:5", "from": ["R:0", "R:500"]}]
    doc = json.loads(BD.write_river_units(g, tmp_path).read_text())
    assert doc["pieces"] == 1 and len(doc["rows"]) == 2


def test_a_graph_without_the_pass_has_no_record():
    g, _ = _world()
    with pytest.raises(SystemExit):
        BD.river_units_record(g)
