"""T679 #5 (owner D1, 2026-11-11/12): a river's unnamed widening pond IS the river — folded into its stream item at the
atlas build (`registry.flowing.fold_widening_ponds`), so its water kind is the river's for every reader.

MUTATION PINS:
  * `WIDENING_PONDS_ARE_THE_RIVER = False`         -> test_the_pond_joins_the_river_item_as_a_stream_section
  * drop the boundary drop (F6)                    -> test_the_pond_joins_the_river_item_as_a_stream_section
  * fold a pond whose lake boundary holds a cut    -> test_a_pond_with_a_cut_on_its_edge_is_left_and_listed
  * pick one of two streams                        -> test_a_pond_two_streams_run_through_is_left_and_listed
  * fold a named lake                              -> test_a_named_lake_is_never_folded
  * `NOT_FISHING_WATER_IS_NEVER_A_WIDENING = False` -> test_not_fishing_water_is_never_folded_nor_widened
  * ignore `kept_lakes`                             -> test_a_pond_the_owner_kept_as_a_lake_is_left_and_listed
  * `fold_river_calls` does nothing (T1659)       -> test_a_pond_the_owner_called_the_river_joins_it
No data: a few nodes, so this runs in the no-data CI tier.
"""
from __future__ import annotations

from pipeline.atlas.reach import extent as X
from pipeline.atlas.reach.water_kind import kind_of
from pipeline.atlas.registry import flowing as F
from pipeline.common.models import FlowEdge, NodeKind, StreamGraph, StreamNode
from pipeline.common.models.registry import RegistryBoundary, RegistryItem

S, L = NodeKind.stream, NodeKind.lake
MAIN = ("1000",)


def _graph(nodes, edges):
    g = StreamGraph()
    g.nodes = {n.node_id: n for n in nodes}
    g.edges = [FlowEdge(from_node=a, to_node=b, kind=k, at_measure=m) for a, b, k, m in edges]
    for i, e in enumerate(g.edges):
        g.up_adj.setdefault(e.to_node, []).append(i)
        g.down_adj.setdefault(e.from_node, []).append(i)
    return g


def _s(nid, blk, lo, hi):
    return StreamNode(node_id=nid, kind=S, blk=blk, wsc="100", down_m=lo, up_m=hi, length_m=hi - lo,
                      edge_types=MAIN, display_name="River")


def _river(pond):
    return _graph([_s("M:0", "M", 0, 1000), pond, _s("M:1200", "M", 1200, 2000)],
                  [("M:1200", pond.node_id, "lake_in", 1200), (pond.node_id, "M:0", "lake_out", 1000)])


def _item(iid, secs, bounds=(), name="River"):
    return RegistryItem(id=iid, name=name, kind="stream", section_ids=tuple(secs), ref_ids=(iid,),
                        boundaries=tuple(bounds))


NONE: frozenset[str] = frozenset()      # no owner pond call
POND_EDGE = RegistryBoundary(id="river__lake_u", label="lake u", kind="lake", ref="lake:u", wbk="u")


def test_the_pond_joins_the_river_item_as_a_stream_section():
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100"))
    reg = {"gnis:1": _item("gnis:1", ["M:0", "M:1200"], [POND_EDGE])}
    rep: dict = {}
    out = F.fold_widening_ponds(reg, g, rep, kept_lakes=NONE)
    it = out["gnis:1"]
    assert "lake:u" in it.section_ids and "wbk:u" in it.ref_ids
    assert all(b.id != "river__lake_u" for b in it.boundaries)          # F6: the river does not stop at its pond
    assert kind_of(g, out, "lake:u") == "stream"                          # every kind filter reads the river
    assert rep["counts"] == {"ponds": 1, "items": 1, "held": 0}
    # the reach's per-rule widening has nothing left to take: the pond is the item's own section
    assert X.river_widenings(g, out, set(it.section_ids)) == set()


def test_a_pond_with_a_cut_on_its_edge_is_left_and_listed():
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100"))
    edge = RegistryBoundary(id="river__lake_u", label="lake u", kind="lake", ref="lake:u", wbk="u",
                            aliases=("split:gauge__08XX001",))
    rep: dict = {}
    out = F.fold_widening_ponds({"gnis:1": _item("gnis:1", ["M:0", "M:1200"], [edge])}, g, rep, kept_lakes=NONE)
    assert "lake:u" not in out["gnis:1"].section_ids and out["gnis:1"].boundaries == (edge,)
    assert rep["held"] == [{"pond": "lake:u", "why": "cut on its edge", "items": ["gnis:1"],
                            "aliases": ["split:gauge__08XX001"]}]


def test_a_pond_two_streams_run_through_is_left_and_listed():
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100"))
    reg = {"gnis:1": _item("gnis:1", ["M:0", "M:1200"]), "gnis:2": _item("gnis:2", ["M:0", "M:1200"], name="Other")}
    rep: dict = {}
    out = F.fold_widening_ponds(reg, g, rep, kept_lakes=NONE)
    assert all("lake:u" not in it.section_ids for it in out.values())
    assert rep["held"][0]["why"] == "two streams" and rep["held"][0]["items"] == ["gnis:1", "gnis:2"]


def test_a_named_lake_is_never_folded():
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100", gnis_id="77", display_name="Bar Lake"))
    out = F.fold_widening_ponds({"gnis:1": _item("gnis:1", ["M:0", "M:1200"])}, g, {}, kept_lakes=NONE)
    assert "lake:u" not in out["gnis:1"].section_ids


def test_not_fishing_water_is_never_folded_nor_widened():
    """A sewage basin on a creek (Little Sheep Creek's, T152) is no widening: not folded into the item, not taken by
    the reach's per-rule widening, and it breaks a chain of ponds."""
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100", not_fishing="EA26700110"))
    rep: dict = {}
    out = F.fold_widening_ponds({"gnis:1": _item("gnis:1", ["M:0", "M:1200"])}, g, rep, kept_lakes=NONE)
    assert "lake:u" not in out["gnis:1"].section_ids and rep["counts"]["ponds"] == 0
    assert X.river_widenings(g, out, {"M:0", "M:1200"}) == set()


def test_a_pond_the_owner_kept_as_a_lake_is_left_and_listed(tmp_path):
    """Owner 2026-11-13 (Gagnon Creek, "Mouth is still Williston"): a pond call keeps the unnamed lake a lake — not
    folded, its lake boundary kept, listed with why. The loader refuses a row without the owner's words."""
    import json
    import pytest
    g = _river(StreamNode(node_id="lake:u", kind=L, wbk="u", wsc="100"))
    rep: dict = {}
    out = F.fold_widening_ponds({"gnis:1": _item("gnis:1", ["M:0", "M:1200"], [POND_EDGE])}, g, rep,
                                kept_lakes=frozenset({"lake:u"}))
    assert "lake:u" not in out["gnis:1"].section_ids and out["gnis:1"].boundaries == (POND_EDGE,)
    assert rep["held"] == [{"pond": "lake:u", "why": "owner: its own lake", "items": ["gnis:1"]}]
    p = tmp_path / "pond_calls.json"
    p.write_text(json.dumps({"format": F.POND_CALLS_FORMAT, "ponds": [{"wbk": "12", "call": "lake", "owner": "w"}]}))
    assert F.load_pond_calls(p) == frozenset({"lake:12"})
    p.write_text(json.dumps({"format": F.POND_CALLS_FORMAT, "ponds": [{"wbk": "12", "call": "lake"}]}))
    with pytest.raises(ValueError, match="owner"):
        F.load_pond_calls(p)
    with pytest.raises(FileNotFoundError):
        F.load_pond_calls(tmp_path / "absent.json")


# --------------------------------------------------------------------------- T1659: the ponds the owner called the river
def _side(pond):
    """The river's main line goes past the pond; only a side channel runs through it (the fold's own test never takes it)."""
    side = lambda nid, lo, hi: StreamNode(node_id=nid, kind=S, blk="C", wsc="100", down_m=lo, up_m=hi, length_m=hi - lo,   # noqa: E731
                                          edge_types=("1100",), display_name="River")
    return _graph([_s("M:0", "M", 0, 1000), _s("M:1000", "M", 1000, 2000), side("C:0", 0, 50), pond, side("C:90", 90, 200)],
                  [("M:1000", "M:0", "main", 1000), ("M:1000", "C:90", "side", 0), ("C:90", pond.node_id, "lake_in", 90),
                   (pond.node_id, "C:0", "lake_out", 50), ("C:0", "M:0", "side", 500)])


SIDE = ("M:0", "M:1000", "C:0", "C:90")
POOL = StreamNode(node_id="lake:7", kind=L, wbk="7", wsc="100")


def test_a_pond_the_owner_called_the_river_joins_it():
    """MUTATION: `fold_river_calls` returning the registry as it was (the closed river's pool stays an open lake)."""
    g = _side(POOL)
    edge = RegistryBoundary(id="river__lake_7", label="lake 7", kind="lake", ref="lake:7", wbk="7")
    reg = {"gnis:1": _item("gnis:1", SIDE, [edge])}
    assert F.fold_widening_ponds(reg, g, {}, kept_lakes=NONE)["gnis:1"].section_ids == SIDE   # the fold's own test leaves it
    rep: dict = {}
    out = F.fold_river_calls(reg, g, {"lake:7": "gnis:1"}, rep)
    assert out["gnis:1"].section_ids == (*SIDE, "lake:7") and "wbk:7" in out["gnis:1"].ref_ids and not out["gnis:1"].boundaries
    assert kind_of(g, out, "lake:7") == "stream" and kind_of(g, reg, "lake:7") == "lake"
    assert rep["counts"] == {"ponds": 1, "already": 0, "outside": 0}
    # done twice, it is already there
    assert F.fold_river_calls(out, g, {"lake:7": "gnis:1"}, rep) == out and rep["already"] == ["lake:7"]


def test_a_rule_on_the_stretch_beside_the_pond_takes_it_and_one_on_another_stretch_does_not():
    """The Bridge River's closure runs "from Terzaghi Dam to Yalakom River": the pool is beside that stretch alone."""
    g = _side(POOL)
    # the river in three pieces; the side channel leaves and rejoins the middle one
    g = _graph([_s("M:0", "M", 0, 1000), _s("M:1000", "M", 1000, 3000), _s("M:3000", "M", 3000, 4000),
                g.nodes["C:0"], g.nodes["C:90"], POOL],
               [("M:3000", "M:1000", "main", 3000), ("M:1000", "M:0", "main", 1000), ("M:1000", "C:90", "side", 0),
                ("C:90", "lake:7", "lake_in", 90), ("lake:7", "C:0", "lake_out", 50), ("C:0", "M:1000", "side", 1500)])
    reg = {"gnis:1": _item("gnis:1", ("M:0", "M:1000", "M:3000", "C:0", "C:90"))}
    river = set(F.fold_river_calls(reg, g, {"lake:7": "gnis:1"}, {})["gnis:1"].section_ids)
    assert X._by_measure(g, river, "M", 1000, 3000) == ({"M:1000", "C:0", "C:90", "lake:7"}, set())
    assert X._by_measure(g, river, "M", 0, 1000) == ({"M:0"}, set())
    assert X._by_measure(g, river, "M", 3000, 4000) == ({"M:3000"}, set())


def test_a_small_build_skips_the_calls_outside_its_box():
    """(T1253) `--bbox` / `--gnis` holds a few waters: the others' calls are listed, not a stop. MUTATION: drop `subset`."""
    g, rep = _side(POOL), {}
    reg = {"gnis:1": _item("gnis:1", SIDE)}
    out = F.fold_river_calls(reg, g, {"lake:7": "gnis:1", "lake:8": "gnis:1", "lake:9": "gnis:9"}, rep, subset=True)
    assert "lake:7" in out["gnis:1"].section_ids and rep["outside"] == ["lake:8", "lake:9"]


def test_a_river_call_that_cannot_be_done_stops_the_build_naming_each():
    import pytest
    from dataclasses import replace
    g = _side(POOL)
    reg = {"gnis:1": _item("gnis:1", SIDE), "gnis:2": _item("gnis:2", ()), "gnis:3": replace(_item("gnis:3", ()), kind="lake")}

    def why(calls, graph=g, registry=reg):
        with pytest.raises(ValueError) as e:
            F.fold_river_calls(registry, graph, calls, {})
        return str(e.value).split("(waters/pond_calls.json): ")[1]
    assert why({"lake:7": "gnis:9", "lake:8": "gnis:1"}) == \
        "lake:7: gnis:9 is not a stream in this build; lake:8: no such pond in this build"
    assert why({"lake:7": "gnis:3"}) == "lake:7: gnis:3 is not a stream in this build"
    assert why({"lake:7": "gnis:2"}) == "lake:7: it does not touch gnis:2 (River)"
    assert why({"lake:7": "gnis:1"}, registry={**reg, "wbk:7": replace(_item("wbk:7", ("lake:7",)), kind="lake")}) == \
        "lake:7: wbk:7 holds it"
    named = _side(StreamNode(node_id="lake:7", kind=L, wbk="7", wsc="100", gnis_id="5", display_name="Bar Lake"))
    assert why({"lake:7": "gnis:1"}, graph=named) == "lake:7: it has a name of its own"
    dump = _side(StreamNode(node_id="lake:7", kind=L, wbk="7", wsc="100", not_fishing="EA26700110"))
    assert why({"lake:7": "gnis:1"}, graph=dump) == "lake:7: not fishing water (T152)"


def test_a_river_call_with_a_cut_on_the_ponds_edge_stops_the_build():
    """(T2216) It was printed and the pond stayed an open lake on a closed river (South Nanaimo Reservoir). MUTATION: list it instead."""
    import pytest
    g = _side(POOL)
    edge = RegistryBoundary(id="river__lake_7", label="lake 7", kind="lake", ref="lake:7", wbk="7", aliases=("split:dam",))
    with pytest.raises(ValueError, match="lake:7: a cut stands on its edge with gnis:1 .*split:dam"):
        F.fold_river_calls({"gnis:1": _item("gnis:1", SIDE, [edge])}, g, {"lake:7": "gnis:1"}, {})


def test_the_pond_calls_file_says_lake_or_river_with_its_river(tmp_path):
    import json
    import pytest
    p = tmp_path / "pond_calls.json"
    put = lambda *rows: p.write_text(json.dumps({"format": F.POND_CALLS_FORMAT, "ponds": list(rows)}))   # noqa: E731
    lake, river = {"wbk": "1", "call": "lake", "owner": "w"}, {"wbk": "2", "call": "river", "item": "gnis:1", "owner": "w"}
    put(lake, river)
    assert (F.load_pond_calls(p), F.load_river_calls(p)) == (frozenset({"lake:1"}), {"lake:2": "gnis:1"})
    for bad, says in (({**river, "item": None}, "names the `item`"), ({**lake, "item": "gnis:1"}, "names the `item`"),
                      ({**river, "owner": ""}, "owner's words"), ({**lake, "call": "pond"}, "owner's words")):
        put(bad)
        with pytest.raises(ValueError, match=says):
            F.load_river_calls(p)
    put(lake, {**river, "wbk": "1"})
    with pytest.raises(ValueError, match="called twice"):
        F.load_pond_calls(p)


def test_the_owners_river_calls_are_the_ones_he_answered():
    """The file itself: the pool below Terzaghi Dam, the 42 he said to build, the five like the pool, 19 ponds on creeks, "Ewen", the
    75 on side channels, the Kootenay Canal and the two gauged ponds of T2216 (East Canoe Creek, Nicola River), each with his words; no lake among them. A `blk:` creek is one the found names know, by one line of its own."""
    import json
    from pipeline.tests.under_test import curated
    calls = F.load_river_calls()
    assert len(calls) == 146 and not F.load_pond_calls() & set(calls)
    entries = json.loads(curated().waters.found_names.read_text(encoding="utf-8"))["entries"]
    found = {str(b) for e in entries if len(e["target"].get("blks") or []) == 1 for b in e["target"]["blks"]}
    by_found_name = [i for i in calls.values() if i.startswith("blk:")]
    assert len(by_found_name) == 8 and {i.removeprefix("blk:") for i in by_found_name} <= found
