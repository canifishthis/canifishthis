"""Braid pruning: drop a river's own braiding, keep anything another water reaches."""

from dataclasses import replace

import pytest
from shapely.geometry import LineString

from pipeline.atlas.graph.prune import (
    _leaves_at, _nearest_exit, _same_river, join_canal_ends, loop_nodes, prune_mainstem_loops,
)
from pipeline.common.models import FlowEdge, NameSource, NameTuple, NodeKind, StreamGraph, StreamNode

MAIN = "100-0001"          # the river's watershed code
TRIB = "100-0001-0002"     # a DIFFERENT water draining into it


def _n(nid, blk, *, wsc=MAIN, name="Big River", tuples=(), length=100.0):
    return StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, wsc=wsc,
                      display_name=name, name_tuples=tuples, length_m=length)


def _graph(edges, nodes):
    g = StreamGraph()
    for n in nodes:
        g.nodes[n.node_id] = n
    for frm, to in edges:
        g.edges.append(FlowEdge(from_node=frm, to_node=to, at_measure=0.0))
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def _river(extra_edges=(), extra_nodes=(), braid_name="Big River", braid_tuples=()):
    """Mainstem M (longest, so it is the mainstem) with braid B leaving and rejoining it.

    B leaves the UPPER piece and rejoins the LOWER one, so the mainstem is a way past it. The braid
    used to be wired the other way round, `M:lo -> B -> M:hi`, which is water running uphill and left
    the braid as M:lo's only route downstream — removable only by moving a confluence."""
    nodes = [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
             _n("B:0", "B", name=braid_name, tuples=braid_tuples), *extra_nodes]
    return _graph([("M:hi", "M:lo"), ("M:hi", "B:0"), ("B:0", "M:lo"), *extra_edges], nodes)


def test_a_rivers_own_braid_is_pruned():
    g = _river()
    assert loop_nodes(g) == {"B:0"}
    g, n, _ = prune_mainstem_loops(g)
    assert n == 1 and set(g.nodes) == {"M:hi", "M:lo"}
    assert all(e.from_node in g.nodes and e.to_node in g.nodes for e in g.edges)
    assert g.down_adj.get("M:hi")                     # mainstem still connected


def test_a_nested_braid_goes_with_its_parent():
    """A braid hanging off another braid never touches the mainstem, so a per-piece loop test keeps
    it — and keeping it keeps the parent too. The whole nest must go together."""
    g = _river(extra_edges=[("B:0", "B2:0"), ("B2:0", "M:lo")], extra_nodes=[_n("B2:0", "B2")])
    assert loop_nodes(g) == {"B:0", "B2:0"}


def test_a_braid_a_different_water_flows_into_is_kept():
    """A tributary discharges there, so the channel is reachable and regulable — and pruning it
    would orphan that water."""
    g = _river(extra_edges=[("T:0", "B:0")],
               extra_nodes=[_n("T:0", "T", wsc=TRIB, name="Small Creek")])
    assert loop_nodes(g) == set()


def test_a_nest_is_kept_whole_when_a_tributary_reaches_any_part_of_it():
    g = _river(extra_edges=[("B:0", "B2:0"), ("B2:0", "M:lo"), ("T:0", "B2:0")],
               extra_nodes=[_n("B2:0", "B2"), _n("T:0", "T", wsc=TRIB, name="Small Creek")])
    assert loop_nodes(g) == set()


def test_a_gazetted_name_is_kept():
    assert loop_nodes(_river(braid_name="Herrling Island Side Channel")) == set()


def test_an_inherited_slough_name_is_not_a_name_of_its_own():
    """T497: an unnamed braid off Nicomen Slough inherits the slough's name (side-channel), not the river's.
    Inherited is never own, so the pure loop is still pruned — read as own it kept 20 loops."""
    tuples = (NameTuple("Nicomen Slough", NameSource.side_channel, gnis_id="21105"),)
    assert loop_nodes(_river(braid_name="Nicomen Slough", braid_tuples=tuples)) == {"B:0"}


def test_a_curated_name_variant_is_kept_even_when_display_name_is_inherited():
    """McArthur Island Slough displays the mainstem's name; the curated tuple makes it a water."""
    tuples = (NameTuple("Big River", NameSource.side_channel, gnis_id="1"),
              NameTuple("McArthur Island Slough", NameSource.regulation))
    assert loop_nodes(_river(braid_tuples=tuples)) == set()


def test_a_tributary_is_never_pruned():
    """It joins its receiver but takes no water from it, and its watershed code differs."""
    g = _graph([("M:hi", "M:lo"), ("T:0", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                _n("T:0", "T", wsc=TRIB, name="Small Creek")])
    assert loop_nodes(g) == set()


def test_the_mainstem_itself_is_never_a_candidate():
    g = _river()
    assert not ({"M:hi", "M:lo"} & loop_nodes(g))


def test_pruned_fids_are_reported_so_the_integrity_check_can_excuse_them():
    g = _river()
    g.nodes["B:0"] = StreamNode(node_id="B:0", kind=NodeKind.stream, blk="B", wsc=MAIN,
                                display_name="Big River", member_fids=("f1", "f2"))
    _, n, fids = prune_mainstem_loops(g)
    assert n == 1 and fids == {"f1", "f2"}


def test_geometries_are_dropped_alongside():
    from shapely.geometry import Point
    g = _river()
    geoms = {"M:hi": Point(0, 0), "M:lo": Point(0, 10), "B:0": Point(5, 5)}
    prune_mainstem_loops(g, geoms)
    assert set(geoms) == {"M:hi", "M:lo"}


def test_a_name_variants_channel_is_never_pruned():
    """`apply_name_variants` runs LATE in the build (after the splits, so cut pieces get named), long
    after this prune. At prune time a curated channel still carries only its host's inherited name and
    looks anonymous — which silently deleted all four blue lines of "Seabird Island North Side
    Channel" before they could ever be named. The prune is told the targets up front instead."""
    from pipeline.common.models import NodeKind, StreamGraph, StreamNode
    from pipeline.atlas.graph.prune import loop_nodes, nv_blks

    def piece(nid, blk, name="Fraser River"):
        return StreamNode(node_id=nid, kind=NodeKind.stream, blk=blk, wsc="100",
                          display_name=name, length_m=1000.0)

    host_lo = StreamNode(node_id="1:0", kind=NodeKind.stream, blk="1", wsc="100",
                         display_name="Fraser River", length_m=90000.0)   # mainstem: most length
    host_hi = piece("1:1000", "1")
    braid = piece("9:0", "9")                             # unnamed anabranch, in and back out
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in (host_lo, host_hi, braid)}
    g.edges = [FlowEdge(from_node="1:1000", to_node="9:0", at_measure=0.0),
               FlowEdge(from_node="9:0", to_node="1:0", at_measure=0.0),
               FlowEdge(from_node="1:1000", to_node="1:0", at_measure=0.0)]
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)

    assert "9:0" in loop_nodes(g), "an unnamed loop is prunable"
    assert "9:0" not in loop_nodes(g, {"9"}), "a curated blk must survive"


def test_nv_blks_reads_both_singular_and_plural_targets():
    from pipeline.atlas.graph.prune import nv_blks
    assert nv_blks([{"target": {"blks": ["1", "2"]}}, {"target": {"blk": "3"}}]) == {"1", "2", "3"}
    assert nv_blks([{"target": {"wbks": ["9"]}}]) == set(), "a lake target names no braid piece"


def _braid_with_tributary():
    """Host line 1 (mainstem), braid line 9 leaving it and rejoining, and creek 5 flowing INTO the
    braid. Water runs 1:1000 -> 9:0 -> 1:0, and 5:0 -> 9:0.

    This is the shape that keeps a big river a hairball: the braid is unnamed and pure anabranch, but
    removing it would orphan the creek, so the whole nest survives."""
    main_lo = StreamNode(node_id="1:0", kind=NodeKind.stream, blk="1", wsc="100",
                         display_name="Fraser River", length_m=90000.0)
    main_hi = StreamNode(node_id="1:1000", kind=NodeKind.stream, blk="1", wsc="100",
                         display_name="Fraser River", length_m=1000.0)
    braid = StreamNode(node_id="9:0", kind=NodeKind.stream, blk="9", wsc="100",
                       display_name="Fraser River", length_m=800.0)
    creek = StreamNode(node_id="5:0", kind=NodeKind.stream, blk="5", wsc="200",
                       display_name="Some Creek", length_m=4000.0)
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in (main_lo, main_hi, braid, creek)}
    g.edges = [FlowEdge(from_node="1:1000", to_node="9:0", at_measure=0.0),
               FlowEdge(from_node="9:0", to_node="1:0", at_measure=0.0),
               FlowEdge(from_node="1:1000", to_node="1:0", at_measure=0.0),
               FlowEdge(from_node="5:0", to_node="9:0", at_measure=0.0)]
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def _braid_with_creek_with_two_mouths():
    """As `_braid_with_tributary`, but the creek also reaches the mainstem directly, so the braid is
    not its only way out and the nest carries nothing that has to be preserved."""
    g = _braid_with_tributary()
    g.edges.append(FlowEdge(from_node="5:0", to_node="1:0", at_measure=0.0))
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def test_a_braid_carrying_a_tributary_is_kept_by_default():
    """Unchanged behaviour: removing it would orphan the creek, so it stays."""
    g = _braid_with_tributary()
    _g, n, _fids = prune_mainstem_loops(g)
    assert n == 0
    assert "9:0" in g.nodes


def test_a_braid_carrying_a_creek_keeps_the_channel_the_creek_needs():
    """The creek's only way out runs through the nest, so one channel of it is load-bearing and stays.

    The old rule deleted the whole nest and moved the creek's mouth onto the exit. Keeping the single
    channel the creek actually uses reaches the same place without relocating a confluence."""
    g = _braid_with_tributary()
    _g, n, _fids = prune_mainstem_loops(g, reconnect_tributaries=True)
    assert n == 0 and "9:0" in g.nodes, "no other route out: that channel carries something"
    assert {g.edges[i].to_node for i in g.down_adj.get("5:0", [])} == {"9:0"}


def test_a_braid_is_removed_once_the_creek_can_get_out_another_way():
    """Give the creek a second mouth onto the mainstem and the nest carries nothing worth keeping."""
    g = _braid_with_tributary()
    g.edges.append(FlowEdge(from_node="5:0", to_node="1:0", at_measure=0.0))
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    _g, n, _fids = prune_mainstem_loops(g, reconnect_tributaries=True)
    assert n == 1 and "9:0" not in g.nodes
    assert g.down_adj.get("5:0"), "the creek keeps a way downstream"
    assert not any(e.from_node == "9:0" or e.to_node == "9:0" for e in g.edges)


def test_reconnect_still_refuses_a_named_channel():
    """The braid is a named slough, so it is a water the synopsis can regulate — never removed, no
    matter how the tributary rule is set."""
    g = _braid_with_tributary()
    g.nodes["9:0"] = replace(g.nodes["9:0"], display_name="Nicomen Slough")
    _g, n, _fids = prune_mainstem_loops(g, reconnect_tributaries=True)
    assert n == 0 and "9:0" in g.nodes


def test_reconnect_still_refuses_a_dead_end_channel():
    """A channel that never rejoins has no downstream exit to re-home anything onto."""
    g = _braid_with_tributary()
    g.edges = [e for e in g.edges if not (e.from_node == "9:0" and e.to_node == "1:0")]
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    _g, n, _fids = prune_mainstem_loops(g, reconnect_tributaries=True)
    assert n == 0 and "9:0" in g.nodes


# --- connectivity, and the three things that stopped the Fraser's braids being seen -------------

def test_a_pass_through_that_is_someones_only_route_is_kept():
    """An inflow plus an outflow is a PASS-THROUGH, not a loop.

    Reading the two together as "a loop off the mainstem" and removing the component stranded whatever
    it was the only way downstream for -- 147 nodes in one pass. Asking what each water would LOSE
    settles it directly: the creek has no other route, so the channel stays and nothing is re-homed."""
    g = _graph([("M:hi", "M:lo"), ("S:0", "C:0"), ("C:0", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                _n("S:0", "S", name="Little Creek"), _n("C:0", "C")])
    _g, n, _fids = prune_mainstem_loops(g)
    assert n == 0 and "C:0" in g.nodes
    assert {g.edges[i].to_node for i in g.down_adj.get("S:0", [])} == {"C:0"}


def test_every_surviving_node_keeps_a_way_downstream():
    """The guarantee the module makes, checked as a whole rather than per case."""
    g = _graph([("M:hi", "M:lo"), ("S:0", "C:0"), ("C:0", "M:lo"), ("T:0", "C:0")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                _n("S:0", "S", name="Little Creek"), _n("C:0", "C"),
                _n("T:0", "T", wsc=TRIB, name="Small Creek")])
    had = {e.from_node for e in g.edges}
    prune_mainstem_loops(g, reconnect_tributaries=True)
    for nid in had & set(g.nodes):
        assert g.down_adj.get(nid), f"{nid} had a way downstream and lost it"


def test_the_gazetted_name_in_caps_is_not_a_second_water():
    """FWA carries "FRASER RIVER" alongside "Fraser River". Comparing case-sensitively made every
    piece of a big river look individually named, so none of its braiding was ever a candidate."""
    tuples = (NameTuple("BIG RIVER", NameSource.gazette, gnis_id="1"),)
    assert loop_nodes(_river(braid_tuples=tuples)) == {"B:0"}


def test_a_named_slough_does_not_immunise_the_braids_hanging_off_it():
    """Nicomen Slough on the Fraser. The slough is a water and stays; the anonymous braids looping
    off it are not, and judging one component containing both let the slough's name protect them."""
    g = _graph([("M:hi", "M:lo"), ("M:lo", "N:0"), ("N:0", "M:hi"),
                ("N:0", "X:0"), ("X:0", "N:0")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                _n("N:0", "N", name="Nicomen Slough", length=3000.0),
                _n("X:0", "X")])                            # anonymous braid off the slough
    assert loop_nodes(g) == {"X:0"}


def test_the_river_flowing_through_its_own_lake_is_not_a_foreign_water():
    """Lakes were left out of the watershed-code index, so a lake inflow read as "another water
    discharges here" and the braid below it was kept as if it carried a tributary."""
    from pipeline.common.models import StreamNode
    lake = StreamNode(node_id="lake:1", kind=NodeKind.lake, blk="", wsc=MAIN, display_name="Big Lake")
    g = _graph([("M:hi", "lake:1"), ("lake:1", "M:lo"), ("lake:1", "C:0"), ("C:0", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0), lake, _n("C:0", "C")])
    assert loop_nodes(g) == {"C:0"}, "no tributary here — just the river past its own lake"


def _two_braids_carrying_a_creek():
    """Mainstem 1 with TWO braids, 9 and 8, each leaving 1:1000 and rejoining 1:0 (at 1500 m and 3000 m), and creek 5
    flowing into both. Neither braid is load-bearing on its own, the creek never touches the mainstem itself, so
    removing them RE-HOMES the creek onto the mainstem (where a channel met it)."""
    g = _braid_with_tributary()
    g.nodes["8:0"] = StreamNode(node_id="8:0", kind=NodeKind.stream, blk="8", wsc="100",
                                display_name="Fraser River", length_m=800.0)
    g.edges += [FlowEdge(from_node="1:1000", to_node="8:0", at_measure=0.0),
                FlowEdge(from_node="8:0", to_node="1:0", at_measure=3000.0),
                FlowEdge(from_node="5:0", to_node="8:0", at_measure=0.0)]
    for i, e in enumerate(g.edges):
        if e.from_node == "9:0":
            g.edges[i] = replace(e, at_measure=1500.0)
        if e.from_node == "5:0":
            g.edges[i] = replace(e, x=1500.0, y=50.0)       # the creek's mouth, where it met the braid
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def test_a_channel_is_kept_when_re_homing_would_move_a_mouth_too_far():
    """The exchange -- a channel removed, a confluence relocated -- is only worth making for a small
    anabranch. The distance that matters is from the water being moved to the confluence it is GIVEN;
    comparing the old target with the new one reads ~0 whenever a side channel touches the river it
    feeds, which is true of every braid, so that version never fired where it mattered.
    (2026-11-13: on two braids — with the creek ALSO joining the mainstem itself nothing is re-homed at all.)"""
    from shapely.geometry import LineString
    g = _two_braids_carrying_a_creek()
    g.nodes["1:0"] = replace(g.nodes["1:0"], down_m=0.0, up_m=40000.0)
    geoms = {"1:1000": LineString([(0, 40000), (0, 45000)]),
             "1:0": LineString([(0, 0), (0, 40000)]),
             "9:0": LineString([(0, 39000), (0, 40000)]), "8:0": LineString([(0, 38000), (0, 39000)]),
             "5:0": LineString([(40000, 0), (41000, 0)])}     # creek sits 40 km off the mainstem
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True, max_shift_m=5000.0)
    assert n == 0 and {"9:0", "8:0"} <= set(g.nodes), "40 km is not a braid: keep it rather than guess"
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True, max_shift_m=50_000.0)
    assert n == 2, "raise the cap and the same channels become removable"


def test_a_re_homed_confluence_lands_where_the_braid_met_the_river():
    """`at_measure` is a measure on the `to_node`, so moving an edge without recomputing it leaves a
    number belonging to the deleted blue line. Nothing complains at the time -- a later stage files
    each incoming edge into the piece whose measure range contains `at_measure` -- so the confluence
    ends up on the right river in the wrong place. Maria Slough came out attached to the Fraser 43 km
    below where it actually joins.

    The measure to use is where the CHANNEL met the river: the creek's water ran creek -> braid ->
    river and entered the river at a real place, so that place is the confluence it inherits. AND ITS MAP POINT
    MOVES WITH IT (2026-11-13): the edge's x/y is that place on the river, never the removed channel's end (MUTATION:
    replace without x/y -> the point stays (1500, 50)). ONE junction per water and river: the creek left by two
    channels, it gets the one nearest its mouth (MUTATION: drop the dedupe -> a second junction at 3000)."""
    from shapely.geometry import LineString
    g = _two_braids_carrying_a_creek()
    g.nodes["1:0"] = replace(g.nodes["1:0"], down_m=0.0, up_m=5000.0)
    geoms = {"1:1000": LineString([(5000, 0), (9000, 0)]), "1:0": LineString([(0, 0), (5000, 0)]),
             "9:0": LineString([(1400, 20), (1600, 20)]), "8:0": LineString([(2900, 20), (3100, 20)]),
             "5:0": LineString([(1500, 50), (1500, 900)])}
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert n == 2 and not {"9:0", "8:0"} & set(g.nodes)
    got = [(e.to_node, e.at_measure, e.x, e.y) for e in g.edges if e.from_node == "5:0"]
    assert got == [("1:0", 1500.0, 1500.0, 0.0)], "must inherit where the braid met the river, its point there, once"


def test_a_water_that_joins_the_river_at_its_own_mouth_gets_no_second_junction():
    """The mis-measured junctions (2026-11-13), Ash River into the Stamp: a creek with its OWN mouth on the mainstem
    and a second way out through a braid keeps its own junction when the braid goes; the braid's exit is not re-homed
    onto it as a second confluence (MUTATION: drop `_joins_already` -> a second 5:0 -> 1:0 edge at 1500)."""
    from shapely.geometry import LineString
    g = _braid_with_creek_with_two_mouths()
    g.nodes["1:0"] = replace(g.nodes["1:0"], down_m=0.0, up_m=5000.0)
    for i, e in enumerate(g.edges):
        if e.from_node == "9:0" and e.to_node == "1:0":
            g.edges[i] = replace(e, at_measure=1500.0)
        if e.from_node == "5:0" and e.to_node == "1:0":
            g.edges[i] = replace(e, at_measure=2500.0, x=2500.0, y=0.0)    # its own mouth
    geoms = {"1:1000": LineString([(5000, 0), (9000, 0)]), "1:0": LineString([(0, 0), (5000, 0)]),
             "9:0": LineString([(1400, 20), (1600, 20)]), "5:0": LineString([(2500, 0), (2500, 900)])}
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert n == 1 and "9:0" not in g.nodes
    assert [(e.to_node, e.at_measure, e.x, e.y) for e in g.edges if e.from_node == "5:0"] == [("1:0", 2500.0, 2500.0, 0.0)]


def test_a_junction_goes_to_the_channel_nearest_to_it_not_to_the_lowest_number():
    """T1686: a removed channel touches every channel it leaves or meets, so its whole line is 0 m from each of them and the
    lowest id won; the junction's own point says which is near."""
    from shapely.geometry import LineString
    g = StreamGraph(nodes={k: StreamNode(node_id=k, kind=NodeKind.stream, blk=k[0]) for k in ("2:0", "7:0", "9:0")})
    geoms = {"9:0": LineString([(0, 0), (3000, 0)]), "2:0": LineString([(3000, 0), (3000, 900)]),
             "7:0": LineString([(0, 0), (0, 900)])}
    assert _nearest_exit(geoms, g, ["2:0", "7:0"], "9:0", (100.0, 0.0)) == "7:0"
    assert _nearest_exit(geoms, g, ["2:0", "7:0"], "9:0", (2900.0, 0.0)) == "2:0"
    assert _nearest_exit(geoms, g, ["2:0", "7:0"], "9:0") == "2:0"           # an edge with no point: the channel's line


def test_a_rivers_side_channel_is_the_river_to_a_tributary_but_not_to_the_river_itself():
    nodes = {"1:0": ("1", "100"), "1:9": ("1", "100"), "4:0": ("4", "100"), "5:0": ("5", "200"), "6:0": ("6", "300")}
    g = StreamGraph(nodes={k: StreamNode(node_id=k, kind=NodeKind.stream, blk=b, wsc=w) for k, (b, w) in nodes.items()})
    assert _same_river(g, "5:0", "1:0", "4:0") and _same_river(g, "5:0", "1:0", "1:9")
    assert not _same_river(g, "5:0", "1:0", "6:0")
    assert not _same_river(g, "1:9", "1:0", "4:0") and _same_river(g, "4:0", "1:0", "1:9")
    # T1848: a side channel with a name of its own is another water, and a creek that joins both keeps both junctions
    g.nodes["1:0"], g.nodes["4:0"] = replace(g.nodes["1:0"], display_name="Fraser River"), replace(g.nodes["4:0"], display_name="Nicomen Slough")
    assert not _same_river(g, "5:0", "1:0", "4:0")
    g.nodes["4:0"] = replace(g.nodes["4:0"], display_name="FRASER RIVER")
    assert _same_river(g, "5:0", "1:0", "4:0")


def test_a_creek_whose_channels_lead_to_two_named_waters_of_one_code_keeps_a_junction_on_each():
    """T1848: the Fraser and Nicomen Slough carry one watershed code. A creek that reached each by a removed braid is moved onto both."""
    def left(slough: str) -> list[str]:
        own = (NameTuple(slough, NameSource.gazette, gnis_id="21105"),)
        g = _river([("M:hi", "S:hi"), ("S:hi", "S:lo"), ("S:lo", "M:lo"), ("C:0", "S:lo"), ("B:0", "S:lo"), ("T:0", "B:0"), ("T:0", "C:0")],
                   [_n("S:hi", "S", name=slough, tuples=own, length=3000.0), _n("S:lo", "S", name=slough, tuples=own, length=3000.0),
                    _n("C:0", "C"), _n("T:0", "T", wsc=TRIB, name="Small Creek")])
        g, _n_out, _fids = prune_mainstem_loops(g, reconnect_tributaries=True)
        return sorted(e.to_node for e in g.edges if e.from_node == "T:0")
    assert left("Nicomen Slough") == ["M:lo", "S:lo"]
    assert len(left("Big River")) == 1


def _side_channel_with_a_way_out_that_is_removed(source_wsc):
    """The Morice at Lamprey Creek: channel 3 leaves the river (1) and rejoins it through channel 4, which stays (a creek
    joins it). Halfway down, 3 also reaches the river by the short channel 9, which goes. 9 leaves 3 beside 4's top."""
    from shapely.geometry import LineString
    nodes = [_n("1:1000", "1", length=5000.0), replace(_n("1:0", "1", length=5000.0), down_m=0.0, up_m=5000.0),
             _n("3:0", "3", wsc=source_wsc), _n("4:0", "4"), _n("9:0", "9"), _n("6:0", "6", wsc=TRIB, name="A Creek")]
    g = _graph([("1:1000", "1:0"), ("1:1000", "3:0"), ("3:0", "4:0"), ("3:0", "9:0"), ("9:0", "1:0"), ("4:0", "1:0"),
                ("6:0", "4:0")], nodes)
    at = {("3:0", "9:0"): (0.0, 2550.0, 500.0), ("9:0", "1:0"): (2500.0, 2500.0, 0.0), ("3:0", "4:0"): (900.0, 2500.0, 500.0),
          ("4:0", "1:0"): (1600.0, 1600.0, 0.0)}
    for i, e in enumerate(g.edges):
        if (e.from_node, e.to_node) in at:
            m, x, y = at[e.from_node, e.to_node]
            g.edges[i] = replace(e, at_measure=m, x=x, y=y)
    geoms = {"1:1000": LineString([(9000, 0), (5000, 0)]), "1:0": LineString([(5000, 0), (0, 0)]),
             "3:0": LineString([(5000, 0), (2550, 500), (2500, 500)]), "4:0": LineString([(2500, 500), (1600, 0)]),
             "9:0": LineString([(2550, 500), (2500, 0)]), "6:0": LineString([(2000, 900), (2050, 250)])}
    return g, geoms


def test_a_rivers_own_side_channel_keeps_its_way_to_the_river():
    """The removed channel 9 was the side channel's way back to the river: it stays a junction there, though the end of
    another channel it joins already lies nearer (MUTATION: `_leaves_at` always the edge's point -> 3:0 -> 1:0 is lost)."""
    g, geoms = _side_channel_with_a_way_out_that_is_removed(MAIN)
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert n == 1 and "9:0" not in g.nodes and "4:0" in g.nodes
    assert sorted((e.to_node, e.at_measure) for e in g.edges if e.from_node == "3:0") == [("1:0", 2500.0), ("4:0", 900.0)]


def test_a_tributary_in_the_same_place_joins_the_channel_nearest_to_it():
    """The same water, but 3 is another water (a creek): T1686's rule holds, one junction, on the nearest channel."""
    g, geoms = _side_channel_with_a_way_out_that_is_removed(TRIB)
    prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert "9:0" not in g.nodes and [e.to_node for e in g.edges if e.from_node == "3:0"] == ["4:0"]


def test_a_tributary_is_still_read_from_its_own_junction():
    e = FlowEdge(from_node="5:0", to_node="9:0", at_measure=0.0, x=7.0, y=8.0)
    g = _graph([], [_n("5:0", "5", wsc=TRIB), _n("9:0", "9"), _n("4:0", "4")])
    assert _leaves_at(g, e) == (7.0, 8.0) and _leaves_at(g, replace(e, from_node="4:0")) == (0.0, 0.0)


def test_the_measure_falls_back_to_projection_when_the_braid_left_none():
    """A channel can exit into a lake, which carries no measure to inherit."""
    from shapely.geometry import LineString
    g = _braid_with_creek_with_two_mouths()
    g.nodes["1:0"] = replace(g.nodes["1:0"], down_m=0.0, up_m=5000.0)
    geoms = {"1:1000": LineString([(5000, 0), (9000, 0)]), "1:0": LineString([(0, 0), (5000, 0)]),
             "9:0": LineString([(2400, 20), (2600, 20)]), "5:0": LineString([(2500, 0), (2500, 900)])}
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert n == 1
    e = next(e for e in g.edges if e.from_node == "5:0")
    assert e.to_node == "1:0" and 0.0 <= e.at_measure <= 5000.0, "a measure inside the piece it points at"


def test_a_named_water_is_not_left_hanging_short_of_the_river():
    """Maria Slough. The channel that physically carried its mouth to the Fraser was an anonymous
    braid; removing it left the slough's mouth 1 km out in open ground, still attached in the graph
    but visibly detached on the map. An anonymous braid can absorb that gap. A named water — the
    thing a reader looks for and a regulation names — cannot, so the channel stays."""
    from shapely.geometry import LineString
    g = _graph([("M:hi", "M:lo"), ("N:0", "C:0"), ("C:0", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                _n("N:0", "N", name="Maria Slough"), _n("C:0", "C")])
    g.nodes["M:lo"] = replace(g.nodes["M:lo"], down_m=0.0, up_m=5000.0)
    geoms = {"M:hi": LineString([(0, 5000), (0, 9000)]), "M:lo": LineString([(0, 0), (0, 5000)]),
             "N:0": LineString([(1000, 0), (1000, 900)]),   # 1 km out from the river
             "C:0": LineString([(0, 10), (1000, 10)])}      # the channel that bridges the gap
    _g, n, _fids = prune_mainstem_loops(g, geoms)
    assert n == 0 and "C:0" in g.nodes, "the slough's only physical link to the river must stay"

    # the same braid, carrying an anonymous piece instead, is removable
    g2 = _graph([("M:hi", "M:lo"), ("M:hi", "N:0"), ("N:0", "C:0"), ("C:0", "M:lo")],
                [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
                 _n("N:0", "N"), _n("C:0", "C")])
    g2.nodes["M:lo"] = replace(g2.nodes["M:lo"], down_m=0.0, up_m=5000.0)
    _g, n, _fids = prune_mainstem_loops(g2, geoms)
    assert n == 2, "an anonymous channel absorbs the gap"


def test_a_component_that_exits_into_a_lake_is_still_capped():
    """A lake has no route measure to interpolate along, so the confluence point is undefined and the
    gap read as zero — which exempted every lake-bound component from the cap. 154 removed components
    exit into a lake, and the promise has to hold for them too."""
    from shapely.geometry import LineString, Polygon
    from pipeline.common.models import StreamNode
    lake = StreamNode(node_id="lake:1", kind=NodeKind.lake, blk="", wsc=MAIN, display_name="Big Lake")
    g = _graph([("M:hi", "M:lo"), ("N:0", "C:0"), ("C:0", "lake:1"), ("lake:1", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0), lake,
                _n("N:0", "N", name="Maria Slough"), _n("C:0", "C")])
    geoms = {"M:hi": LineString([(0, 5000), (0, 9000)]), "M:lo": LineString([(0, 0), (0, 5000)]),
             "lake:1": Polygon([(0, 0), (100, 0), (100, 100), (0, 100)]),
             "N:0": LineString([(4000, 0), (4000, 900)]),   # 3.9 km from the lake
             "C:0": LineString([(100, 50), (4000, 50)])}
    _g, n, _fids = prune_mainstem_loops(g, geoms)
    assert n == 0 and "C:0" in g.nodes, "the cap must apply when the exit is a lake"




def test_a_braid_that_rejoins_its_own_piece_never_becomes_a_self_loop():
    """A braid can leave a piece and rejoin THAT SAME PIECE, which puts the piece in its own nest's
    exit set. Re-homing the inflow onto the nearest exit then writes `X -> X`: an edge carrying
    nothing, because the water is already where it is being sent, and a trap for any downstream walk.
    The prune produced 54 of these against the source graph's 0."""
    from shapely.geometry import LineString
    g = _graph([("M:hi", "M:lo"), ("M:lo", "B:0"), ("B:0", "M:lo")],
               [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0), _n("B:0", "B")])
    geoms = {"M:hi": LineString([(0, 5000), (0, 9000)]), "M:lo": LineString([(0, 0), (0, 5000)]),
             "B:0": LineString([(10, 1000), (10, 2000)])}
    prune_mainstem_loops(g, geoms, reconnect_tributaries=True)
    assert not [e for e in g.edges if e.from_node == e.to_node], \
        "a piece must never end up flowing into itself"
    assert g.down_adj.get("M:lo"), "and M:lo keeps its way downstream"


# ---- DETERMINISM (BOUND round, 2026-10-06) -------------------------------------------------------
_TIE_NEST = r"""
from pipeline.tests.test_prune import _graph, _n, TRIB
from pipeline.atlas.graph.prune import prune_mainstem_loops
# A tributary reaching the river through one nest by three equal entries (E1/E2 -> X, E3/E2 -> Y):
# one route must stay, and nothing about the water prefers any. Before the fix the survivor was whichever entry the
# set of node ids happened to yield first, i.e. PYTHONHASHSEED.
nodes = [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
         _n("T:0", "T", wsc=TRIB, name="Small Creek")]
nodes += [_n(f"{b}:0", b) for b in ("E1", "E2", "E3", "X", "Y")]
# T reaches one braid nest through three equal entries; each entry is one hop from the exit
edges = [("M:hi", "M:lo"), ("T:0", "E1:0"), ("T:0", "E2:0"), ("T:0", "E3:0"), ("E1:0", "X:0"),
         ("E2:0", "X:0"), ("E3:0", "Y:0"), ("E2:0", "Y:0"), ("X:0", "M:lo"), ("Y:0", "M:lo"),
         ("M:hi", "E2:0")]
g, n, _ = prune_mainstem_loops(_graph(edges, nodes), reconnect_tributaries=True)
print(",".join(sorted(g.nodes)), "|", ",".join(sorted(f"{e.from_node}>{e.to_node}" for e in g.edges)))
"""


def test_the_braid_prune_does_not_depend_on_the_hash_seed():
    """Two atlas builds from identical inputs used to keep different anabranches on ~50 braided
    rivers (Kechika, Liard, Finlay, Herrick …): `nests.essential_routes` routes GREEDILY, and it
    took its demands and entries in set-iteration order. The same nest, under eight hash seeds, must
    keep the same channels. MUTATION: with the containers unsorted (HEAD 120a0486) it gave 3 distinct answers."""
    import os
    import subprocess
    import sys
    from pathlib import Path

    root = Path(__file__).resolve().parents[2]
    got = set()
    for seed in range(8):
        env = {**os.environ, "PYTHONHASHSEED": str(seed), "PYTHONPATH": str(root)}
        out = subprocess.run([sys.executable, "-c", _TIE_NEST], env=env, cwd=root,
                             capture_output=True, text=True, check=True)
        got.add(out.stdout.strip())
    assert len(got) == 1, got


# ---- THE SURVIVOR BY PRINCIPLE (FIX round, user ruling 2026-10-06) ---------------------------------
def _two_channels(big_mag=190, small_mag=4, big_order=5, small_order=2):
    """A creek T enters a nest (via E) with two channels on to the river: A, the BIG channel
    (magnitude `big_mag`, two pieces), and Z, a capillary (one piece). The old fewest-new-pieces rule
    keeps Z. The Kechika River's anabranches carry magnitudes 1..190."""
    nodes = [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
             _n("T:0", "T", wsc=TRIB, name="Small Creek"),
             replace(_n("E:0", "E"), stream_magnitude=big_mag, stream_order=big_order),
             replace(_n("A:0", "A"), stream_magnitude=big_mag, stream_order=big_order),
             replace(_n("A:50", "A"), stream_magnitude=big_mag, stream_order=big_order),
             replace(_n("Z:0", "Z"), stream_magnitude=small_mag, stream_order=small_order)]
    edges = [("M:hi", "M:lo"), ("M:hi", "E:0"), ("T:0", "E:0"), ("E:0", "A:50"), ("A:50", "A:0"),
             ("A:0", "M:lo"), ("E:0", "Z:0"), ("Z:0", "M:lo")]
    return _graph(edges, nodes)


def test_the_survivor_is_the_biggest_channel_not_the_fewest_pieces():
    """The creek needs one route out; the big two-piece channel A survives, the capillary Z goes.
    MUTATION: the old rule (`SURVIVOR_BY_PRINCIPLE` off: fewest new pieces) keeps Z."""
    from pipeline.atlas.graph import nests
    g, n, _ = prune_mainstem_loops(_two_channels(), reconnect_tributaries=True)
    assert {"A:0", "A:50", "E:0"} <= set(g.nodes) and "Z:0" not in g.nodes and n == 1
    try:
        nests.SURVIVOR_BY_PRINCIPLE = False
        g, n, _ = prune_mainstem_loops(_two_channels(), reconnect_tributaries=True)
        assert "Z:0" in g.nodes and "A:0" not in g.nodes, "the defect: fewest pieces won"
    finally:
        nests.SURVIVOR_BY_PRINCIPLE = True


def test_the_survivor_falls_back_to_order_then_length_then_id():
    """Equal magnitudes: the higher ORDER wins; equal order too: the fewer/longer pieces (Z), and
    only then the ids."""
    g, _n2, _ = prune_mainstem_loops(_two_channels(big_mag=50, small_mag=50, big_order=3,
                                                   small_order=4), reconnect_tributaries=True)
    assert "Z:0" in g.nodes and "A:0" not in g.nodes, "same magnitude: Z's order 4 beats A's 3"
    g, _n2, _ = prune_mainstem_loops(_two_channels(big_mag=50, small_mag=50, big_order=3,
                                                   small_order=3), reconnect_tributaries=True)
    assert "Z:0" in g.nodes and "A:0" not in g.nodes, "all equal: one 100 m piece beats two"


def test_the_fwa_mainstem_is_the_river_a_nest_hangs_off():
    """FWA mainstem FIRST is decided by `prune._mainstem_blk` (the river a nest hangs off is never a
    candidate): the Kechika's own line 359572903 (WATERSHED_KEY == itself) even when one of its
    anabranches (359004842, WATERSHED_KEY 359572903) carries more length in the code; without FWA's
    keys the longest wins, as before. Inside a nest no piece is FWA's mainstem in real data, so the
    `_rank` flag is defensive (code review A-4)."""
    from pipeline.atlas.graph.prune import _mainstem_blk
    nodes = [_n("359572903:0", "359572903", length=5000.0),
             _n("359004842:0", "359004842", length=8102.8)]
    assert _mainstem_blk(nodes) == "359004842", "without FWA keys: the longest, as before"
    assert _mainstem_blk(nodes, frozenset({"359572903"})) == "359572903"


def test_the_survivor_is_the_cheapest_of_the_widest_routes():
    """Code review A-5. Kechika-shaped nest: a creek enters at E; one route runs down a big
    anabranch (magnitude 190, 359003380, three short pieces) to V, another down a smaller one
    (magnitude 40, 359004842, one long piece) to V; from V both share a capillary X (magnitude 4)
    to the river. Both routes are only as wide as X, so the cheaper (fewer, longer pieces) wins.
    A single "widest, then cheapest" label kept the 190 route at V and lost the cheaper one."""
    def mag(nid, blk, m, length=100.0):
        return replace(_n(nid, blk, length=length), stream_magnitude=m, stream_order=4)
    nodes = [_n("M:hi", "M", length=5000.0), _n("M:lo", "M", length=5000.0),
             _n("T:0", "T", wsc=TRIB, name="Small Creek"), mag("E:0", "E", 200),
             mag("A:0", "359003380", 190, 50.0), mag("A:50", "359003380", 190, 50.0),
             mag("A:100", "359003380", 190, 50.0), mag("B:0", "359004842", 40, 900.0),
             mag("V:0", "V", 200), mag("X:0", "X", 4)]
    edges = [("M:hi", "M:lo"), ("M:hi", "E:0"), ("T:0", "E:0"), ("E:0", "A:100"),
             ("A:100", "A:50"), ("A:50", "A:0"), ("A:0", "V:0"), ("E:0", "B:0"), ("B:0", "V:0"),
             ("V:0", "X:0"), ("X:0", "M:lo")]
    g, _n2, _ = prune_mainstem_loops(_graph(edges, nodes), reconnect_tributaries=True)
    assert {"E:0", "B:0", "V:0", "X:0"} <= set(g.nodes)
    assert not {"A:0", "A:50", "A:100"} & set(g.nodes)


def test_fwa_mainstem_blks_reads_watershed_key():
    from pipeline.atlas.graph.blk_chains import FidRow, fwa_mainstem_blks
    def row(blk, wk):
        return FidRow(fid=blk, blk=blk, wsc="100", edge_type="1000", wbk="", gnis_id="",
                      gnis_name="", stream_order=1, stream_magnitude=1, down_m=0.0, up_m=1.0,
                      geometry=None, down_node="a", up_node="b", watershed_key=wk)
    assert fwa_mainstem_blks([row("359572903", "359572903"), row("359004842", "359572903"),
                              row("7", "")]) == {"359572903"}


# ---- FIX "complete" (owner 2026-10-28): no surviving line ends where the water goes on ----------------

def _stub_nest():
    """M:hi -> M:lo along y=0; a nest B1 -> B2 off it; creek T (another water) joins B2 halfway.
    The nest keeps B2 (T's route to the river) and would drop B1 — leaving B2's head ending on nothing."""
    from shapely.geometry import LineString
    nodes = [_n("M:hi", "M", length=1000.0), _n("M:lo", "M", length=1000.0),
             _n("B1:0", "B1", length=510.0), _n("B2:0", "B2", length=1300.0),
             _n("T:0", "T", wsc=TRIB, name="Small Creek", length=400.0)]
    g = _graph([("M:hi", "M:lo"), ("M:hi", "B1:0"), ("B1:0", "B2:0"), ("B2:0", "M:lo"), ("T:0", "B2:0")],
               nodes)
    geoms = {"M:hi": LineString([(2000, 0), (1000, 0)]), "M:lo": LineString([(1000, 0), (0, 0)]),
             "B1:0": LineString([(2000, 0), (1500, 100)]),
             "B2:0": LineString([(1500, 100), (500, 100), (200, 0)]),
             "T:0": LineString([(1000, 500), (1000, 100)])}
    return g, geoms


def test_a_kept_channels_stub_is_joined_back_to_its_river():
    from pipeline.atlas.graph.prune import dangling_ends
    g, geoms = _stub_nest()
    assert dangling_ends(g, geoms, {"B1:0"}) == [("B2:0", ["B1:0"], "up")]
    closed: dict = {}
    g2, n, _ = prune_mainstem_loops(g, dict(geoms), reconnect_tributaries=True, closed=closed)
    assert closed["dangling_before"] == 1 and closed["restored"] == ["B1:0"]
    assert n == 0 and "B1:0" in g2.nodes and "B2:0" in g2.nodes


def test_without_geometry_nothing_is_restored():
    """No line ends to judge: the prune behaves as before (B1 goes, B2 carries the creek)."""
    g, _ = _stub_nest()
    g2, n, _ = prune_mainstem_loops(g, None, reconnect_tributaries=True)
    assert n == 1 and "B1:0" not in g2.nodes and "B2:0" in g2.nodes


def test_a_real_source_is_not_a_dangling_end():
    """The creek's head touches nothing — but no dropped piece either, so it is a source, not our end."""
    from pipeline.atlas.graph.prune import dangling_ends
    g, geoms = _stub_nest()
    assert all(n != "T:0" for n, _, _ in dangling_ends(g, geoms, {"B1:0"}))


def test_a_closure_takes_the_shortest_way_back():
    """Two dropped routes reconnect the stub; the shorter is restored, the longer stays dropped."""
    from shapely.geometry import LineString
    from pipeline.atlas.graph.prune import close_dangling_ends
    g, geoms = _stub_nest()
    g.nodes["L:0"] = _n("L:0", "L", length=5000.0)
    g.edges.append(FlowEdge(from_node="M:hi", to_node="L:0", at_measure=0.0))
    g.edges.append(FlowEdge(from_node="L:0", to_node="B2:0", at_measure=0.0))
    g.up_adj, g.down_adj = {}, {}
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    geoms["L:0"] = LineString([(2000, 0), (2000, 3000), (1500, 100)])
    assert close_dangling_ends(g, geoms, {"B1:0", "L:0"}) == {"B1:0"}


def test_a_creek_is_never_handed_a_channel_with_no_way_down():
    """A creek C whose receiving channel D was dropped dangles at its mouth — but D has no outflow in FWA
    (Williams Creek's 1100 at Lakelse). Restoring D would give C a dead end; the closure follows flow, so
    nothing is restored and the re-homing keeps C on the river."""
    from shapely.geometry import LineString
    from pipeline.atlas.graph.prune import close_dangling_ends
    nodes = [_n("M:0", "M", length=1000.0), _n("D:0", "D", length=300.0), _n("C:0", "C", length=200.0)]
    g = _graph([("C:0", "D:0"), ("M:0", "D:0")], nodes)
    geoms = {"M:0": LineString([(0, 0), (1000, 0)]), "D:0": LineString([(500, 0), (500, 300)]),
             "C:0": LineString([(500, 300), (500, 500)])}
    assert close_dangling_ends(g, geoms, {"D:0"}) == set()


def test_a_channel_the_gap_rule_keeps_stays_when_the_water_also_has_its_own_mouth():
    """2026-11-13 (the first junction candidate dropped 222 live pieces): the one-junction check removes a DUPLICATE
    junction only once the gap rule has let the channel go; a channel the gap rule keeps stays, even when the water
    flowing into it also joins the river at its own mouth (MUTATION: run `_joins_already` before the gap check -> the
    braid goes)."""
    from shapely.geometry import LineString
    g = _braid_with_creek_with_two_mouths()
    g.nodes["1:0"] = replace(g.nodes["1:0"], down_m=0.0, up_m=40000.0)
    geoms = {"1:1000": LineString([(0, 40000), (0, 45000)]),
             "1:0": LineString([(0, 0), (0, 40000)]),
             "9:0": LineString([(0, 39000), (0, 40000)]),
             "5:0": LineString([(40000, 0), (41000, 0)])}     # creek sits 40 km off where the braid meets the river
    _g, n, _fids = prune_mainstem_loops(g, geoms, reconnect_tributaries=True, max_shift_m=5000.0)
    assert n == 0 and "9:0" in g.nodes


def _two_mouths():
    """A creek (5) with its own mouth on ANOTHER water (7) and a way through the ditch 9, which goes."""
    nodes = [_n("1:1000", "1", length=5000.0), replace(_n("1:0", "1", length=5000.0), down_m=0.0, up_m=5000.0),
             _n("9:0", "9"), _n("5:0", "5", wsc=TRIB, name="A Creek"), _n("7:0", "7", wsc="100-0001-0003", name="Other Creek")]
    g = _graph([("1:1000", "1:0"), ("1:1000", "9:0"), ("9:0", "1:0"), ("5:0", "9:0"), ("5:0", "7:0"), ("7:0", "1:0")], nodes)
    geoms = {"1:1000": LineString([(5000, 0), (9000, 0)]), "1:0": LineString([(0, 0), (5000, 0)]),
             "9:0": LineString([(1400, 20), (1600, 20)]), "5:0": LineString([(1500, 50), (1500, 900)]),
             "7:0": LineString([(500, 0), (500, 900)])}
    return g, geoms


def test_a_listed_creek_keeps_only_its_own_mouth_when_a_ditch_goes():
    """T2209 (RULINGS T31): the creek by the North Alouette. MUTATION: the list empty -> the creek also joins the river."""
    def out(**kw):
        g, geoms = _two_mouths()
        prune_mainstem_loops(g, geoms, reconnect_tributaries=True, **kw)
        assert "9:0" not in g.nodes
        return sorted(e.to_node for e in g.edges if e.from_node == "5:0")
    assert out() == ["1:0", "7:0"]
    assert out(own_mouth=frozenset({"5"})) == ["7:0"]


def test_a_listed_creek_with_no_other_way_out_is_still_joined():
    g, geoms = _two_mouths()
    g = _graph([(e.from_node, e.to_node) for e in g.edges if (e.from_node, e.to_node) != ("5:0", "7:0")], g.nodes.values())
    prune_mainstem_loops(g, geoms, reconnect_tributaries=True, own_mouth=frozenset({"5"}))
    assert [e.to_node for e in g.edges if e.from_node == "5:0"] == ["1:0"] or "9:0" in g.nodes


def _ditch():
    """A ditch 9 whose lower end lies on creek 5 at 272 m and which the graph drains nowhere, with a feeder 6."""
    nodes = [replace(_n("5:0", "5", wsc=TRIB), down_m=0.0, up_m=900.0), _n("9:0", "9"), _n("6:0", "6", wsc=TRIB)]
    g = _graph([("6:0", "9:0")], nodes)
    return g, {"5:0": LineString([(0, 0), (900, 0)]), "9:0": LineString([(272, 0), (272, 400)]), "6:0": LineString([(272, 400), (272, 800)])}


def test_a_listed_ditch_is_joined_to_the_water_it_ends_on():
    """T2209: the Salmon River's drain near Falkland. Both adjacency maps know the new edge."""
    g, geoms = _ditch()
    assert join_canal_ends(g, geoms, {"9": "5"}) == [("9:0", "5:0", 272.0)]
    e = g.edges[-1]
    assert (e.from_node, e.to_node, e.at_measure, e.x, e.y) == ("9:0", "5:0", 272.0, 272.0, 0.0)
    assert g.up_adj["5:0"] == g.down_adj["9:0"] == [len(g.edges) - 1]


def test_a_ditch_end_that_is_wrong_is_refused_and_one_outside_the_build_is_left_out():
    g, geoms = _ditch()
    assert join_canal_ends(g, geoms, {"8": "5", "9": "4"}) == []
    with pytest.raises(SystemExit, match="not on it"):
        join_canal_ends(g, {**geoms, "5:0": LineString([(0, 9), (900, 9)])}, {"9": "5"})
    # a small build whose box cut the receiving line short has no end to join: left out
    assert join_canal_ends(g, {**geoms, "5:0": LineString([(600, 0), (900, 0)])}, {"9": "5"}, whole=False) == []
    join_canal_ends(g, geoms, {"9": "5"})
    with pytest.raises(SystemExit, match="already flows"):
        join_canal_ends(g, geoms, {"9": "5"})
