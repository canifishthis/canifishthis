"""THE CHECKS ON A RULE, ON THE LIST OF WATERS AND ON THE CUT MAP REFUSE: one bad or close input for each line that could
be dropped with every test green. Everything is invented; each case asks the check itself.
"""
from __future__ import annotations

import sqlite3

import pytest

from pipeline.atlas.reach import outside
from pipeline.atlas.reach.water_kind import frozen, kind_of
from pipeline.atlas.splits import area_cut_gate
from pipeline.atlas.splits.area_edge_calls import EdgeCall
from pipeline.common.models import NodeKind, StreamGraph, StreamNode
from pipeline.deliver.verdicts.check import check
from pipeline.deliver.verdicts.store import SCHEMA
from pipeline.regs.parsing.catalogue import CatalogueRule
from pipeline.regs.parsing.catalogue_parts.species import trout_char_excluded
from pipeline.tests.test_steelhead_waters import G as GRAPH
from pipeline.tests.test_steelhead_waters import REG as REGISTRY
from pipeline.tests.test_steelhead_waters import _province, _run

shapely_box = pytest.importorskip("shapely.geometry").box
LineString = pytest.importorskip("shapely.geometry").LineString


# ---- which water a row or a list line lands on -----------------------------------------------------------------------

def test_a_row_that_prints_another_unit_in_its_name_binds_in_that_region_too():
    """The invented registry's Region 1 holds c1 and m1, its Region 8 holds c8 and m8; the row is Region 1's."""
    row = {"entry_id": "r1:invented_river@1-4", "name": "INVENTED RIVER (also in M.U. 8-1)", "matched": ["a"]}
    limit = {name: outside.region_limit({**row, "name": name}, REGISTRY, shared={"a"}, graph=GRAPH)
             for name in (row["name"], "INVENTED RIVER")}
    assert limit == {row["name"]: {"c1", "m1", "c8", "m8"}, "INVENTED RIVER": {"c1", "m1"}}


def test_the_steelhead_list_never_takes_a_whole_region_for_a_water():
    with pytest.raises(SystemExit, match="no such water in the registry"):
        _run([_province()], [{"item_id": "area:region:1"}])


def test_a_slough_drawn_as_a_lake_stays_a_stream_while_the_map_is_frozen():
    """The reach command asks inside `frozen`; the answers are the ones asked outside it."""
    def kinds():
        return {s: kind_of(GRAPH, REGISTRY, s) for s in ("gs", "pl", "c1")}
    before = kinds()
    with frozen(GRAPH, REGISTRY):
        assert kinds() == before == {"gs": "stream", "pl": "lake", "c1": "stream"}


# ---- the cut at a closure's edge -------------------------------------------------------------------------------------

def test_a_call_made_for_another_area_never_excuses_a_creek_beside_this_one():
    """A creek 20 m outside the edge touches the area by a graze and was cut as if inside it: G5. The owner's `closed` call
    on the same creek is about another area, so it excuses nothing here and is itself out of date."""
    here, other = "area:ecological_reserves:here", "area:ecological_reserves:other"
    graph, lines = StreamGraph(), {}
    whole = [(980, 100), (980, 500), (1001, 501), (980, 502), (980, 1600)]
    for node, low, high, points in (("Y:0", 0, 401, whole[:3]), ("Y:401", 401, 1500, whole[2:])):
        graph.nodes[node] = StreamNode(node_id=node, kind=NodeKind.stream, blk="Y", down_m=low, up_m=high,
                                       length_m=high - low, in_areas=(here,))
        lines[node] = LineString(points)

    def found(area):
        call = EdgeCall(area=area, blk="Y", water="Invented Creek", from_m=0.0, to_m=1500.0, call="closed", note="")
        got = area_cut_gate.measure(graph, lines, [(here, "Here", shapely_box(1000, 0, 2000, 1000))], calls=[call])
        return got["counts"]["G5"], got["counts"]["G6_stale"]
    assert found(other) == (1, 1)
    assert found(here)[0] == 0


# ---- the stored verdicts ---------------------------------------------------------------------------------------------

@pytest.mark.parametrize("starts, says", [
    (5, ["key 0 moment 0: its segments do not start on day 1"]),
    (1, ["key 0: not every game fish is asked", "key 0: 0 frames, not one per reading x fish x origin",
         "key 0 reading 0: a game fish has no origin-none frame"]),
])
def test_a_water_with_days_or_fish_left_out_is_named(tmp_path, starts, says):
    """One key with one reading, no fish but one, and no frames: the check names each hole."""
    bundle = tmp_path / "bundle.sqlite"
    db = sqlite3.connect(bundle)
    db.executescript("CREATE TABLE rule_key (key_ix, set_id); INSERT INTO rule_key VALUES (0, 1);"
                     "CREATE TABLE ruleset (set_id, entry_id, rule_id); CREATE TABLE rule_ix (ix, entry_id, rule_id);"
                     "CREATE TABLE rule (entry_id, rule_id, closure_grade)")
    db.commit()
    db.close()
    stored = sqlite3.connect(":memory:")
    stored.executescript(SCHEMA)
    stored.executescript("INSERT INTO enum_fish VALUES (0, 'invented', 1); INSERT INTO key_meta VALUES (0, 0);"
                         "INSERT INTO key_fish VALUES (0, 0); INSERT INTO moment VALUES (0, 0, 127, NULL, NULL);"
                         f"INSERT INTO reading VALUES (0, 0, {starts}, 0, 0);"
                         f"INSERT INTO segment VALUES (0, 0, {starts}, 0)")
    assert check(stored, str(bundle)) == says


# ---- one parsed rule ---------------------------------------------------------------------------------------------------

def test_a_boat_rule_says_what_it_is_about():
    with pytest.raises(ValueError, match="vessel_rule needs an aspect"):
        CatalogueRule(rule_id="x.r1", type="vessel_rule", verbatim="an invented boat rule")


@pytest.mark.parametrize("trout", [
    {"verbatim": "trout: no limit", "unlimited": True},
    {"verbatim": "trout daily quota = 1", "take": 1},
])
def test_a_trout_line_leaves_out_the_char_its_row_releases(trout):
    """The char have a release of their own: the trout line beside it, limit or no limit, is about trout only."""
    line = CatalogueRule(rule_id="x.r1", type="retention_limit", species=["TROUT_CHAR"], species_except=["CHAR"], **trout)
    char = CatalogueRule(rule_id="x.r2", type="retention_limit", species=["CHAR"], take=0, may_target=True,
                         verbatim="char catch and release")
    assert trout_char_excluded(line, [line, char]) == ["CHAR"]
