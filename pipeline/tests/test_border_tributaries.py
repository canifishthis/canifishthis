"""T1240, Snehumption Creek (RULINGS T22): a stream that leaves B.C. and joins a B.C. river past the border is that
river's tributary (`tributaries.A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY`).

FWA draws Snehumption's main line only to the border: its lowest piece (a 14 m sliver outside B.C.) starts at measure
1,553.9 and flows nowhere; it meets the Similkameen in Washington. Its side channel reaches the Similkameen at the
border, so the channel took the Similkameen's tributary rows and the 17 km main line did not. Toy graphs only."""
from __future__ import annotations

import dataclasses

from pipeline.atlas.graph import tributaries as T
from pipeline.tests.test_reach_tributaries import _g, _n

SIM, SNEH = "300-432687", "300-432687-380566"


def _p(nid, *, order, wsc, lo, hi, out=False):
    return dataclasses.replace(_n(nid, order=order), wsc=wsc, down_m=lo, up_m=hi, length_m=hi - lo, out_of_bc=out)


def _world(*, parent_code=SIM, stream_from=1553.9):
    """The Similkameen P (code 300-432687): its lowest B.C. piece P:44751 and P:60000 above, five direct tributaries
    on P:60000 for the line length (100 km). Snehumption S (380566 = 38.06 km from P's mouth, below P's drawn line):
    S:1553 outside B.C. flowing nowhere, S:1567 above it, a creek C into S:1567, and its side channel K from S:1567
    into P:44751 at the border."""
    nodes = [_p("P:44751", order=6, wsc=SIM, lo=44751.0, hi=60000.0),
             _p("P:60000", order=6, wsc=SIM, lo=60000.0, hi=100000.0),
             _p("S:1553", order=4, wsc=SNEH, lo=stream_from, hi=1567.9, out=True),
             _p("S:1567", order=4, wsc=SNEH, lo=1567.9, hi=17000.0),
             _p("C:0", order=2, wsc=SNEH + "-100000", lo=0.0, hi=3000.0),
             _p("K:0", order=1, wsc=SNEH, lo=0.0, hi=2900.0)]
    edges = [("P:60000", "P:44751", "continuation", 60000.0), ("S:1567", "S:1553", "continuation", 1567.9),
             ("C:0", "S:1567", "confluence", 5000.0), ("S:1567", "K:0", "confluence", 0.0),
             ("K:0", "P:44751", "confluence", 44760.0)]
    for i, m in enumerate((61000, 70000, 80000, 90000, 95000)):
        nid = f"T{i}:0"
        nodes.append(_p(nid, order=1, wsc=f"{SIM}-{int(m / 100000 * 1e6)}", lo=0.0, hi=500.0))
        edges.append((nid, "P:60000", "confluence", float(m)))
    g = _g(nodes, edges)
    if parent_code != SIM:
        for nid in ("P:44751", "P:60000"):
            g.nodes[nid] = dataclasses.replace(g.nodes[nid], wsc=parent_code)
    T._BORDER_MOUTHS[:] = [None, {}]
    return g


def test_border_mouths_finds_the_stream_fwa_draws_only_to_the_border():
    assert T.border_mouths(_world()) == {"P:44751": ("S:1553",)}


def test_the_rivers_whole_walk_takes_the_stream_that_joins_it_past_the_border():
    got = T.tributaries_of_reach(_world(), {"P:44751", "P:60000"})
    assert {"S:1553", "S:1567", "C:0", "K:0"} <= got


def test_mutation_pin_off_only_the_side_channel_is_reached(monkeypatch):
    monkeypatch.setattr(T, "A_STREAM_JOINING_ITS_RIVER_PAST_THE_BORDER_IS_ITS_TRIBUTARY", False)
    got = T.tributaries_of_reach(_world(), {"P:44751", "P:60000"})
    assert "K:0" in got and not {"S:1553", "S:1567", "C:0"} & got


def test_a_stretch_above_the_attach_point_collects_nothing_past_the_border():
    got = T.tributaries_of_reach(_world(), {"P:60000"})
    assert not {"S:1553", "S:1567", "C:0", "K:0"} & got


def test_a_parent_the_graph_does_not_hold_takes_nothing():
    assert T.border_mouths(_world(parent_code="300-999999")) == {}


def test_a_stream_whose_mouth_fwa_draws_is_no_border_mouth():
    assert T.border_mouths(_world(stream_from=0.0)) == {}
