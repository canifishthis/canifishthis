"""T1857: a gauge speaks only where its water passes.

r24-network-1 — a river with a main line of its own is no side channel of the river it flows into, though it owns braids drawn on that
river's code (the Kitsumkalum on the Skeena). r24-network-2 — a main-flow line that its own walk left without an answer keeps none: the
polygon fallback and the gap fill carried the mouth's answer to the source (Goat River).
"""
from __future__ import annotations

import pipeline.gauges.consume.panels as bp
from pipeline.gauges.consume.panels import build, side_channel_waters
from pipeline.tests.test_build_panels import AREA, MODEL, E, N, g

BIG, SMALL = "gnis:1", "gnis:2"
KINDS = {BIG: "stream", SMALL: "stream"}
CODE, OWN = "400-000000", "400-000000-120000"
MAIN = ("1000",)


def _stations(panels, sec):
    return sorted(m.station for m in panels.members[panels.by_section[sec][0]]) if sec in panels.by_section else None


def _kitsumkalum():
    """The small river (own code, gauged) meets the big one at `b_mid`; it also owns `braid`, a side channel on the big river's code."""
    graph = g([N("b_up", 5000, blk="B", wsc=CODE, edge_types=MAIN), N("b_mid", 5400, blk="B", wsc=CODE, edge_types=MAIN),
               N("braid", 2, blk="Z", wsc=CODE, edge_types=("1100",)),
               N("s_up", 100, blk="S", wsc=OWN, edge_types=MAIN), N("s_low", 400, blk="S", wsc=OWN, edge_types=MAIN)],
              [E("b_up", "b_mid"), E("b_up", "braid"), E("braid", "b_mid"), E("s_up", "s_low"), E("s_low", "b_mid")])
    water = {"b_up": BIG, "b_mid": BIG, "braid": SMALL, "s_up": SMALL, "s_low": SMALL}
    return graph, water, [("BIGG", "b_up", 40, False), ("OWNG", "s_low", 40, False)]


def test_a_river_with_its_own_main_line_answers_for_itself_and_only_its_braid_takes_the_big_river():
    graph, water, donors = _kitsumkalum()
    assert side_channel_waters(graph, AREA, water, KINDS, bp.mainstem_of(graph, AREA)) == {}
    panels = build(graph, MODEL, donors, water_of=water, kind_of=KINDS)
    assert _stations(panels, "s_low") == ["OWNG"]
    assert panels.by_section["s_low"][1] == AREA(graph.nodes["s_low"])
    assert panels.by_section["braid"] == panels.by_section["b_mid"]


def test_a_water_all_on_the_big_river_s_code_is_still_its_side_channel():
    """Narrow (Nicomen Slough): take the small river's own code away and the whole water is the big river's side channel, as T169 ruled."""
    graph, water, _ = _kitsumkalum()
    for sec in ("s_up", "s_low"):
        graph.nodes[sec].wsc = CODE
    assert side_channel_waters(graph, AREA, water, KINDS, bp.mainstem_of(graph, AREA)) == {SMALL: "b_mid"}


def _goat():
    """The river top -> pond -> mid -> low, `low` answered by a creek's gauge; `side` leaves `top` and comes back at `low`."""
    graph = g([N("top", 100, edge_types=MAIN), N("pond", None, kind="lake"), N("mid", 200, edge_types=MAIN),
               N("low", 900, edge_types=MAIN), N("side", 2, edge_types=("1100",))],
              [E("top", "pond"), E("pond", "mid"), E("mid", "low"), E("top", "side"), E("side", "low")])
    return graph, {n: SMALL for n in graph.nodes}


def test_the_answer_of_the_lower_river_does_not_climb_a_main_line_no_gauge_may_speak_for():
    graph, water = _goat()
    answered = {"low": (1, 900.0), "side": (1, 900.0)}
    assert bp.stream_polygons(graph, water, KINDS, answered) == {}
    # the pond above and the river below alike: still no gap to fill, `mid` was judged at its own size
    assert bp.water_line_gaps(graph, water, KINDS, {**answered, "pond": (1, 900.0)}) == {}
    # a connector (no catchment of its own) between the same two is still filled (Gravel Slough, T174)
    graph.nodes["mid"].edge_types = ("1425",)
    assert bp.stream_polygons(graph, water, KINDS, answered) == {"pond": "low"}
    assert bp.water_line_gaps(graph, water, KINDS, {**answered, "pond": (1, 900.0)}) == {"mid": "low"}


def test_a_pond_beside_an_answered_line_still_takes_it():
    graph, water = _goat()
    assert bp.stream_polygons(graph, water, KINDS, {"mid": (1, 200.0)}) == {"pond": "mid"}
