"""Two rows whose closed or open stretch ends at a lake, read by the real reach builder from the curated rows on small made-up
rivers (the shapes of the real ones; no atlas).

T1660, the South Atnarko (owner 2026-12-22, yes to "closed all year from Tenas Lake down to the Atnarko River?"; synopsis p.43:
"No Fishing from Tenas Lake to fishing boundary signs near Atnarko Park campsite"). The rule's stretch named both rivers and its
own carve-out named the same fork: the walk seeds the water that joins AT a cut, so "everything above the fork on the Atnarko"
took the South Atnarko with it, and the 630 m read open. Now the stretch is the South Atnarko's own, below the lake, and the
upper Atnarko stays out because the tributary walk never climbs from a smaller stream into a larger one.

T1664, Seeley Creek (owner 2026-12-22: "Stop at the lake"; p.53: ""SEELEY" CREEK (outlet of Seeley Lake)"): the row holds below
the lake only, as Healy Lake's outlet row does.
"""
from __future__ import annotations

import copy
import dataclasses

import pytest

from pipeline.atlas.reach import build as B
from pipeline.common.models import BoundaryKind, FlowEdge, NodeKind, SectionBoundary, StreamGraph, StreamNode
from pipeline.common.models.registry import RegistryBoundary, RegistryItem
from pipeline.tests import curated_reader as CR

ATNARKO_ROW = "r5:atnarko_bella_coola_rivers_includes_tributaries_except_burnt@5-11+5-6+5-8"
SEELEY_ROW = "r6:seeley_creek_outlet_of_seeley_lake@6-9"
CUT = "atnarko_bella_coola_rivers_includes_tributaries_exce__"
SIGNS, FORK, LAKE = CUT + "atnarko_park_campsite_boundary_signs", CUT + "south_atnarko_river_into_atnarko_river", "tenas"


def _raw(entry_id: str) -> dict:
    return copy.deepcopy(CR.corpus()[entry_id][0])


def _rule(entry: dict, rule_id: str) -> dict:
    return next(r for r in entry["rules"] if r["rule_id"] == rule_id)


def _bound(ref: str, at: float) -> SectionBoundary:
    kind = BoundaryKind.lake if ref.startswith("lake:") else BoundaryKind.confluence if FORK in ref else BoundaryKind.split
    return SectionBoundary(boundary_id=ref, kind=kind, route_measure=at, label=ref)


class River:
    """A made-up network: `piece` adds a stretch of a river between two measures, `joins` an edge."""

    def __init__(self):
        self.g = StreamGraph()

    def piece(self, node: str, river: str, down: float, up: float, low=None, high=None, order=1):
        self.g.nodes[node] = StreamNode(
            node_id=node, kind=NodeKind.stream, blk=river, wsc=river, gnis_id="", display_name=river, down_m=down, up_m=up,
            length_m=up - down, edge_types=("1000",), lower_bound=low and _bound(low, down), upper_bound=high and _bound(high, up),
            stream_order=order)

    def lake(self, node: str):
        self.g.nodes[node] = StreamNode(node_id=node, kind=NodeKind.lake, blk="", wsc="", gnis_id="", display_name=node,
                                        down_m=0.0, up_m=0.0, length_m=0.0, edge_types=())

    def joins(self, above: str, below: str, at: float, kind: str = "confluence"):
        self.g.edges.append(FlowEdge(from_node=above, to_node=below, at_measure=at, x=0.0, y=0.0, kind=kind))

    def graph(self) -> StreamGraph:
        self.g.up_adj, self.g.down_adj = {}, {}
        for i, e in enumerate(self.g.edges):
            self.g.up_adj.setdefault(e.to_node, []).append(i)
            self.g.down_adj.setdefault(e.from_node, []).append(i)
        return self.g


def _item(item_id: str, sections, *cuts) -> RegistryItem:
    return RegistryItem(id=item_id, name=item_id, kind="stream", section_ids=tuple(sections), boundaries=tuple(
        RegistryBoundary(id=i, label=i, kind="lake" if ref.startswith("lake:") else "point", ref=ref) for i, ref in cuts))


def _atnarko(mouth_on: str):
    """The Atnarko in three pieces (below the signs, signs to fork, above the fork), the South Atnarko in two (below and above
    Tenas Lake), a creek on each piece. `mouth_on`: the Atnarko piece the South Atnarko's mouth is recorded on: it joins AT the
    cut, so either is right."""
    w = River()
    w.piece("atnarko below signs", "atnarko", 0, 19630, None, "split:" + SIGNS)
    w.piece("atnarko signs to fork", "atnarko", 19630, 58205, "split:" + SIGNS, "split:" + FORK)
    w.piece("atnarko above fork", "atnarko", 58205, 106000, "split:" + FORK, None)
    w.piece("south below lake", "south", 0, 630, None, "lake:" + LAKE)
    w.piece("south above lake", "south", 2380, 45000, "lake:" + LAKE, None)
    w.lake("lake:" + LAKE)
    w.joins("atnarko signs to fork", "atnarko below signs", 19630, "continuation")
    w.joins("atnarko above fork", "atnarko signs to fork", 58205, "continuation")
    w.joins("south below lake", mouth_on, 58205)
    w.joins("lake:" + LAKE, "south below lake", 630, "lake_out")
    w.joins("south above lake", "lake:" + LAKE, 2380, "lake_in")
    for on, at in (("atnarko signs to fork", 30000), ("atnarko above fork", 70000), ("south below lake", 300),
                   ("south above lake", 20000)):
        w.piece("creek on " + on, "creek on " + on, 0, 900)
        w.joins("creek on " + on, on, at)
    registry = {i.id: i for i in (
        _item("gnis:17209", ("atnarko below signs", "atnarko signs to fork", "atnarko above fork"),
              (SIGNS, "split:" + SIGNS), (FORK, "split:" + FORK)),
        _item("gnis:29411", ("south below lake", "south above lake"), ("south_atnarko_river__tenas_lake", "lake:" + LAKE)))}
    return w.graph(), registry


def _atnarko_with_a_side_channel():
    """The same rivers with the side channel that is really there (FWA line 360224408: it leaves the Atnarko above the fork and
    comes back below it), which a later atlas may draw. Orders as in the freshwater atlas: a large river, a small channel."""
    graph, registry = _atnarko("atnarko signs to fork")
    for name, node in list(graph.nodes.items()):
        if name.startswith("atnarko "):
            graph.nodes[name] = dataclasses.replace(node, stream_order=6)
    w = River()
    w.g = graph
    w.piece("side channel", "side channel", 0, 700)
    w.joins("side channel", "atnarko signs to fork", 57900)
    w.joins("atnarko above fork", "side channel", 700)
    return w.graph(), registry


def _build(entry: dict, rule: dict, graph, registry, covered=None) -> list:
    covered = covered or sorted(registry)                                        # the waters the row matches
    scope, failed = B.entry_scope(entry, covered, registry, graph)               # the row's own stretch, which `whole` means
    assert not failed
    binding, _ = B.build_reach(entry, rule, registry, graph, covered=covered, clip=scope, outside=frozenset(), regional=False)
    return sorted(binding.sections)


@pytest.mark.parametrize("mouth_on", ["atnarko signs to fork", "atnarko above fork"])
def test_the_south_atnarko_closes_from_tenas_lake_down(mouth_on):
    entry = _raw(ATNARKO_ROW)
    rule = _rule(entry, "atnarko_bella_coola_rivers.r2")
    assert (rule["take"], rule["may_target"], rule.get("when")) == (0, False, None)      # closed, all year
    assert _build(entry, rule, *_atnarko(mouth_on)) == [
        "atnarko signs to fork", "creek on atnarko signs to fork", "creek on south below lake", "south below lake"]


def test_a_side_channel_around_the_fork_does_not_close_the_upper_atnarko():
    entry = _raw(ATNARKO_ROW)
    assert _build(entry, _rule(entry, "atnarko_bella_coola_rivers.r2"), *_atnarko_with_a_side_channel()) == [
        "atnarko signs to fork", "creek on atnarko signs to fork", "creek on south below lake", "side channel", "south below lake"]


@pytest.mark.parametrize("mouth_on", ["atnarko signs to fork", "atnarko above fork"])
def test_a_carve_out_at_the_rules_own_fork_took_the_south_atnarko_out(mouth_on):
    """Mutation: with the carve-out the rule had (all of the Atnarko above the fork), the 630 m is gone again, silently."""
    entry = _raw(ATNARKO_ROW)
    rule = _rule(entry, "atnarko_bella_coola_rivers.r2")
    rule["tributary_excludes"].insert(0, {"op": "upstream_of", "splits": [FORK], "item_id": "gnis:17209"})
    assert _build(entry, rule, *_atnarko(mouth_on)) == ["atnarko signs to fork", "creek on atnarko signs to fork"]


def test_no_rules_carve_out_names_a_cut_its_own_stretch_uses():
    """The cause, over the whole corpus: a rule that carves out the water above a cut its own stretch ends at also carves out
    whatever joins at that cut. Name the waters' own stretches instead."""
    both = [f"{k}::{r['rule_id']}" for k, (e, _) in CR.corpus().items() for r in e.get("rules") or []
            if {s for x in r.get("extents") or [] for s in x.get("splits") or []}
            & {s for x in r.get("tributary_excludes") or [] for s in x.get("splits") or []}]
    assert both == []


def _seeley():
    w = River()
    w.piece("seeley below lake", "seeley", 0, 2040, None, "lake:seeley")
    w.piece("seeley above lake", "seeley", 2620, 5240, "lake:seeley", None)
    w.lake("lake:seeley")
    w.joins("lake:seeley", "seeley below lake", 2040, "lake_out")
    w.joins("seeley above lake", "lake:seeley", 2620, "lake_in")
    return w.graph(), {"wsc:400-426207-245962": _item("wsc:400-426207-245962", ("seeley below lake", "seeley above lake"),
                                                      ("seeley_creek__seeley_lake", "lake:seeley"))}


@pytest.mark.parametrize("rule_id", ["seeley_creek.r1", "seeley_creek.r2", "seeley_creek.r3"])
def test_seeley_creeks_row_stops_at_the_lake(rule_id):
    entry = _raw(SEELEY_ROW)
    rule = _rule(entry, rule_id)
    assert _build(entry, rule, *_seeley()) == ["seeley below lake"]
    del entry["extents"]                                    # mutation: with no stretch of its own the row takes the whole creek
    assert _build(entry, rule, *_seeley()) == ["seeley above lake", "seeley below lake"]


@pytest.mark.parametrize("day,above_the_lake", [((1, 1), "closed"), ((6, 15), "closed"), ((6, 16), "open"), ((12, 31), "open")])
def test_seeley_creek_is_open_all_year_below_the_lake_and_has_the_winter_closure_above(tmp_path, day, above_the_lake):
    """The answers, from the rules each piece holds: the row and the zone's below the lake, the zone's alone above it."""
    winter, row = "z6:skeena_nass_winter_closure", ["seeley_creek.r1", "seeley_creek.r2", "seeley_creek.r3"]
    path = CR.bundle(tmp_path, SEELEY_ROW, winter)
    zone = [(winter, "skeena_nass_winter_closure.r1")]
    below, above = CR.ask(path, [(SEELEY_ROW, r) for r in row] + zone, day, "RB"), CR.ask(path, zone, day, "RB")
    key = f"{winter}::skeena_nass_winter_closure.r1"
    assert key not in CR.speakers(below) and f"{SEELEY_ROW}::seeley_creek.r1" in CR.speakers(below)      # the bait ban
    assert (key in CR.speakers(above)) is (above_the_lake == "closed")


def test_the_cut_ids_are_the_ones_the_atlas_build_makes():
    """An item's own lake cut is `<item name>__<lake name>` (`registry.build.item_boundaries`): the ids both rows name."""
    from pipeline.common.split_ids import readable_slug
    assert f"{readable_slug('Seeley Creek')}__{readable_slug('Seeley Lake')}" == "seeley_creek__seeley_lake"
    assert f"{readable_slug('South Atnarko River')}__{readable_slug('Tenas Lake')}" == "south_atnarko_river__tenas_lake"
