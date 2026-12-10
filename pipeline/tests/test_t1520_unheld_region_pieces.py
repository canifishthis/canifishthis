"""T1520 — A PIECE INSIDE B.C. IS IN A REGION (`regions.UNHELD_PIECE_TO_LARGEST_SHARE`).

A region holds a line piece only with more than `SLIVER_M` (5 m) inside it (T183, `regions.holds`). A 5-7 m piece
across a region line has under 5 m on each side, so no region held it and `border.mark_regionless` stamped it
"outside B.C." The release slow tier found three on r-5fdc1a49235d (`test_no_slivers`); each is a case below, with the
metres it had on each side made up (the shape is what matters). A piece whose midpoint is outside every region stays
outside. Mutation pin: `UNHELD_PIECE_TO_LARGEST_SHARE = False` and the three read outside again.
"""
from __future__ import annotations

import pytest
from shapely.geometry import LineString, box

from pipeline.atlas.registry import regions
from pipeline.atlas.splits import border
from pipeline.common.models import NodeKind, StreamGraph, StreamNode

# Region 3 west of x=0, Region 5 east of it, Region 6 north of y=1000 (east of x=0): B.C. is their union, and
# x > 2000 is outside it.
POLYS = {"area:region:3": box(-2000, 0, 0, 1000), "area:region:5": box(0, 0, 2000, 1000),
         "area:region:6": box(0, 1000, 2000, 2000)}

CASES = {
    # 356251607:0 — 5.5 m across the Region 3 / Region 5 line, 3.0 m in Region 3
    "356251607:0": (LineString([(-3.0, 500), (2.5, 500)]), ("area:region:3",)),
    # 360559326:1436 — 5.1 m across the Region 5 / Region 6 line, 3.1 m in Region 6
    "360559326:1436": (LineString([(1000, 998.0), (1000, 1003.1)]), ("area:region:6",)),
    # 356400308:0 — 7.4 m by the border, 4.0 m inside Region 5 and its midpoint 0.3 m in
    "356400308:0": (LineString([(1996.0, 300), (2003.4, 300)]), ("area:region:5",)),
    # a piece truly outside: 7 m, 2 m inside Region 5, midpoint outside B.C.
    "999:0": (LineString([(1998.0, 600), (2005.0, 600)]), ()),
}


def _world():
    g = StreamGraph()
    geoms = {}
    for nid, (line, _) in CASES.items():
        g.nodes[nid] = StreamNode(node_id=nid, kind=NodeKind.stream, blk=nid.split(":")[0], wsc="100",
                                  down_m=0.0, up_m=line.length, length_m=line.length, stream_order=1)
        geoms[nid] = line
    return g, geoms


def _regions_of(g):
    return {nid: tuple(sorted(a for a in n.in_areas if regions.is_region(a))) for nid, n in g.nodes.items()}


def test_every_piece_of_the_three_was_held_by_no_region_before():
    """The cases are the bug: each side has 5 m or less, so `holds` refuses every region."""
    for nid, (line, _) in CASES.items():
        assert not any(regions.holds(k, p.intersection(line).length, 1.0) for k, p in POLYS.items()), nid


def test_a_piece_inside_bc_goes_to_the_region_holding_most_of_it_and_one_outside_stays_outside():
    g, geoms = _world()
    border.mark_inside_areas(g, geoms, POLYS)
    assert _regions_of(g) == {nid: want for nid, (_, want) in CASES.items()}
    # mark_regionless (T679 #1) then stamps only the piece outside B.C.
    assert {nid for nid in g.nodes if not any(_regions_of(g)[nid])} == {"999:0"}


def test_a_tie_goes_to_both_regions():
    assert regions.unheld_claim({"area:region:3": 2.5, "area:region:5": 2.5}, True) == \
        ("area:region:3", "area:region:5")
    assert regions.unheld_claim({"area:region:5": 2.0}, False) == ()


def test_a_piece_already_outside_bc_stays_outside_even_with_its_midpoint_on_the_outline():
    """Review of #780: `mark_out_of_bc` tests `contains`, the claim `covers`. A midpoint exactly on the outline
    (x = 2000) is covered by Region 5 but not contained: the piece is out_of_bc and must not take a region too."""
    from dataclasses import replace
    g, geoms = StreamGraph(), {}
    line = LineString([(1997.0, 700), (2003.0, 700)])                   # 6 m, 3 m each side, midpoint on the edge
    g.nodes["888:0"] = replace(StreamNode(node_id="888:0", kind=NodeKind.stream, blk="888", wsc="100", down_m=0.0,
                                          up_m=6.0, length_m=6.0, stream_order=1), out_of_bc=True)
    geoms["888:0"] = line
    assert regions.unheld_claim({"area:region:5": 3.0}, POLYS["area:region:5"].covers(line.interpolate(0.5,
                                                                                         normalized=True)))
    border.mark_inside_areas(g, geoms, POLYS)
    assert _regions_of(g) == {"888:0": ()}


def test_a_tie_is_read_at_12_places_as_home_of_reads_one():
    assert regions.unheld_claim({"area:region:3": 2.5, "area:region:5": 2.5 + 1e-14}, True) == \
        ("area:region:3", "area:region:5")


def test_mutation_without_the_claim_the_three_read_outside_again(monkeypatch):
    monkeypatch.setattr(regions, "UNHELD_PIECE_TO_LARGEST_SHARE", False)
    g, geoms = _world()
    border.mark_inside_areas(g, geoms, POLYS)
    assert set(_regions_of(g).values()) == {()}
