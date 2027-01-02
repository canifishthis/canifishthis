"""T2140 (RULINGS T29): Fleetwood Creek reaches the Serpentine only through a ditch (FWA 2300). The canals of
`data/curated/waters/canal_passes.json` are walked through and never collected; every other canal stops the walk. Toy
graphs only."""
from __future__ import annotations

import dataclasses
import json
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from pipeline.atlas.graph import tributaries as T
from pipeline.atlas.reach import canal_passes as CP
from pipeline.tests.test_reach_tributaries import _g, _n
from pipeline.tests.test_walk_dead_ends import _lake

SER = "900-005473"
LISTED, OTHER = "355992376", "355992379"


def _p(nid, blk, wsc, *, canal=False, order=1):
    n = _n(nid, order=order)
    return dataclasses.replace(n, blk=blk, wsc=wsc, **({"edge_types": frozenset({"1450", "2300"})} if canal else {}))


def _world():
    """The Serpentine S; the ditch D (listed) into it with Fleetwood F and its side creek F2; the ditch E (not listed) with
    creek G; the ditch D2 (not listed) into D with creek H."""
    nodes = [_p("S", "1", SER, order=4), _p("D", LISTED, SER + "-486949", canal=True, order=2),
             _p("F", "2", SER + "-486949-035959"), _p("F2", "3", SER + "-486949-035959-100000"),
             _p("E", OTHER, SER + "-500000", canal=True), _p("G", "4", SER + "-500000-100000"),
             _p("D2", "355992378", SER + "-486949", canal=True), _p("H", "5", SER + "-486949-900000")]
    return _g(nodes, [(a, b, "confluence") for a, b in
                      (("D", "S"), ("F", "D"), ("F2", "F"), ("E", "S"), ("G", "E"), ("D2", "D"), ("H", "D2"))])


def test_the_creeks_above_a_listed_canal_are_collected_and_the_canal_is_not():
    g = _world()
    assert g.nodes["D"].is_barrier and g.nodes["E"].is_barrier
    assert T.tributaries_of_reach(g, {"S"}) == {"F", "F2"}


def test_mutation_without_the_switch_every_canal_stops_the_walk(monkeypatch):
    monkeypatch.setattr(T, "A_LISTED_CANAL_IS_WALKED_THROUGH", False)
    assert T.tributaries_of_reach(_world(), {"S"}) == frozenset()


def test_a_carve_out_on_a_listed_canal_still_holds():
    assert T.tributaries_of_reach(_world(), {"S"}, blocked={"D"}) == frozenset()


def test_a_subtree_still_stops_at_the_canal():
    assert T.subtree(_world(), {"S"}) == {"S"}


ROB, CH = "930-100", "354088911"


def _lagoon(channel=CH, *, extra=(), types=("1000",), code=ROB, order=1, lagoon_order=1, out="930", item=("R1", "R2", "C")):
    """The Stamp S below the dam and S2 out of the big lake G; Robertson Creek R1 (into S) out of the lagoon B, R2 into it
    with creek K above; the channel C out of B into G; G's own creek A."""
    nodes = [_p("S", "1", "930", order=5), _p("R1", "6", ROB), _p("R2", "6", ROB), _p("K", "7", ROB + "-200000"),
             dataclasses.replace(_p("C", channel, ROB, order=order), edge_types=frozenset(types)), _p("A", "8", "930-900000"),
             _lake("lake:B", wsc=code, order=lagoon_order), _lake("lake:G", wsc="930"), _p("X", "9", out)]
    edges = [("R1", "S", "confluence"), ("lake:B", "R1", "lake_out"), ("R2", "lake:B", "lake_in"), ("K", "R2", "confluence"),
             ("lake:B", "C", "lake_out"), ("C", "lake:G", "lake_in"), ("lake:G", "S", "lake_out"), ("A", "lake:G", "lake_in"),
             ("lake:G", "X", "lake_out")]
    reg = {"gnis:R": SimpleNamespace(kind="stream", section_ids=list(item))}
    return _g(nodes, [*edges, *extra]), reg


def _stamp(world, **kw):
    g, reg = world
    return T.tributaries_of_reach(g, {"S"}, registry=reg, **kw)


#: the walk stops at the dam: the big lake is the reach's own river going on (`river_continuing` on the live atlas)
DAM = {"blocked": {"lake:G"}}


def test_a_listed_side_channel_goes_with_its_creek_and_nothing_above_the_lake_does():
    got = _stamp(_lagoon(), **DAM)
    assert {"R1", "R2", "K", "C"} <= got and not {"A", "lake:G"} & got
    assert got - {"C"} == _stamp(_lagoon("354088912"), **DAM)      # the one piece more, and only when it is listed


def test_mutation_without_the_switch_the_listed_channel_is_missed(monkeypatch):
    monkeypatch.setattr(T, "A_LISTED_SIDE_CHANNEL_GOES_WITH_ITS_WATER_THROUGH_A_LAKE", False)
    assert "C" not in _stamp(_lagoon(), **DAM)


def test_a_listed_channel_stays_out_with_a_piece_of_its_creek_or_its_lake_not_walked():
    assert "C" not in _stamp(_lagoon(), blocked={"lake:G", "R2"})
    assert not {"C", "R2"} & _stamp(_lagoon(), blocked={"lake:G", "lake:B"})


@pytest.mark.parametrize("types", [("1000",), ("1100",), ("1250",)])
@pytest.mark.parametrize("code", [ROB, "", "930", "777"])
def test_the_line_type_and_the_lagoons_code_are_not_asked(types, code):
    assert "C" in _stamp(_lagoon(types=types, code=code), **DAM)


def test_a_listed_channel_never_opens_a_lake_the_walk_refused():
    """The lagoon is refused (a bigger order than the creek below it) and only R1 is the creek's: C at the lagoon's own order
    would let the walk climb it."""
    assert _stamp(_lagoon(order=4, lagoon_order=4, item=("R1", "C")), **DAM) == {"R1"}


def test_a_listed_channel_with_an_unwalked_stream_into_it_stays_out():
    g, reg = _lagoon()
    g2 = _g([*g.nodes.values(), _p("N", "10", ROB, order=3)],
            [*((e.from_node, e.to_node, e.kind) for e in g.edges), ("N", "C", "confluence")])
    assert not {"C", "N"} & _stamp((g2, reg), **DAM)


def test_a_listed_channel_draining_into_another_basin_stays_out():
    assert "C" not in _stamp(_lagoon(out="777"), **DAM)


def test_a_carve_out_and_a_ditch_hold_on_a_listed_channel():
    assert "C" not in _stamp(_lagoon(), blocked={"lake:G", "C"})
    assert "C" not in _stamp(_lagoon(types=("2300",)), **DAM)


def test_the_list_holds_the_one_side_channel_he_said_yes_to():
    assert CP.load_side_channels() == {"354088911"}


def test_the_list_holds_the_five_canals_he_said_yes_to():
    """T2140: the two Surrey ditches. T2209 (owner 2027-01-02): the Salmon River's, Porthill's and Wynndel's."""
    assert CP.load() == {"355992376", "356001231", "355997046", "356368414", "356367906"}
    assert CP.load_ends() == {"355997046": "356333551", "356367906": "356570693"}
    assert CP.load_own_mouth() == {"356341809"}


def test_the_quinsam_diversion_is_never_listed():
    """Ditch 354089001 would close a creek all year that the book leaves open (the round 4 rules check)."""
    assert "354089001" not in CP.load()


@pytest.mark.parametrize("change", [{"colour": "blue"}, {"blk": "35599237"}, {"blk": ""}, {"into": "3563"}])
def test_the_list_refuses_an_unknown_field_and_a_key_that_is_no_blue_line(tmp_path, change):
    doc = json.loads(_file().read_text())
    (tmp_path / "a.json").write_text(json.dumps({**doc, "canals": [{**doc["canals"][0], **change}]}))
    with pytest.raises(ValidationError):
        CP.load(tmp_path / "a.json")


def test_the_list_refuses_a_canal_twice_and_a_missing_file(tmp_path):
    doc = json.loads(_file().read_text())
    (tmp_path / "a.json").write_text(json.dumps({**doc, "canals": [doc["canals"][0]] * 2}))
    with pytest.raises(ValueError, match="twice"):
        CP.load(tmp_path / "a.json")
    with pytest.raises(FileNotFoundError):
        CP.load(tmp_path / "none.json")


def _file():
    from pipeline.tests import under_test
    return under_test.curated().waters.canal_passes
