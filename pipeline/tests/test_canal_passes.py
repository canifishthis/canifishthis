"""T2113 (RULINGS T29): Fleetwood Creek reaches the Serpentine only through a ditch (FWA 2300). The canals of
`data/curated/waters/canal_passes.json` are walked through and never collected; every other canal stops the walk. Toy
graphs only."""
from __future__ import annotations

import dataclasses
import json

import pytest
from pydantic import ValidationError

from pipeline.atlas.graph import tributaries as T
from pipeline.atlas.reach import canal_passes as CP
from pipeline.tests.test_reach_tributaries import _g, _n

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


def test_the_list_holds_the_two_canals_he_said_yes_to():
    assert CP.load() == {"355992376", "356001231"}


@pytest.mark.parametrize("change", [{"colour": "blue"}, {"blk": "35599237"}, {"blk": ""}])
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
