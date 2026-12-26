"""T1800: two book answers the owner gave on 2026-12-23, read from the curated files, by the real reach builder on small made-up
waters, and by the real reader (no atlas).

The South Atnarko (p.43, "char catch and release (on TRIBUTARIES ONLY), Sept 1-May 31"): the row lists it as its own river, so the
tributaries' line passed it by. It has the line now, and stays closed all year below Tenas Lake, its side creeks too.
Vaseux Lake (p.71, "including two lagoons on the west side of Okanagan River"): the second lagoon is a lake of its own on the map.
"""
from __future__ import annotations

import json

import pytest

from pipeline.common.models import StreamGraph
from pipeline.deliver.bundle.rules import closure_grade
from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test
from pipeline.tests.test_t1660_t1664_stop_at_the_lake import ATNARKO_ROW, River, _atnarko, _build, _item, _raw, _rule

ROW = "atnarko_bella_coola_rivers."
VASEUX = "r8:vaseux_lake_including_two_lagoons_on_the_west_side_of_okanag@8-1"
LAKE, LAGOON = "wbk:329459123", "wbk:329459458"          # the first lagoon is part of the lake's own shape


def test_the_south_atnarko_has_the_tributaries_char_release():
    entry = _raw(ATNARKO_ROW)
    creeks, river = _rule(entry, ROW + "r9"), _rule(entry, ROW + "r9b")
    same = ("type", "verbatim", "species", "when", "take", "may_target")
    assert {k: river[k] for k in same} == {k: creeks[k] for k in same}
    assert river["when"] == {"dates": [{"from_month": 9, "from_day": 1, "to_month": 5, "to_day": 31}]}
    water = _atnarko("atnarko signs to fork")
    south = ["creek on south above lake", "creek on south below lake", "south above lake", "south below lake"]
    assert _build(entry, river, *water) == south
    # each creek reads the line once: the other line has the Atnarko's creeks, and never enters the row's own South Atnarko
    assert _build(entry, creeks, *water) == ["creek on atnarko above fork", "creek on atnarko signs to fork"]


@pytest.mark.parametrize("fish", ["DV", "LT", "EB"])
@pytest.mark.parametrize("day,released", [((8, 31), False), ((9, 1), True), ((12, 1), True), ((4, 20), True), ((5, 31), True),
                                          ((6, 1), False)])
def test_char_on_the_south_atnarko_above_the_lake(tmp_path, day, released, fish):
    got = CR.speakers(CR.ask(CR.bundle(tmp_path, ATNARKO_ROW), [(ATNARKO_ROW, ROW + r) for r in ("r3", "r9b")], day, fish))
    assert got == {f"{ATNARKO_ROW}::{ROW}{'r9b' if released else 'r3'}"}


@pytest.mark.parametrize("line", ["r9", "r9b"])                                   # a side creek's line, the river's line
@pytest.mark.parametrize("day", [(1, 1), (5, 31), (7, 15), (9, 1), (12, 1)])
def test_the_closure_below_tenas_lake_speaks_all_year_beside_the_release(tmp_path, day, line):
    got = CR.ask(CR.bundle(tmp_path, ATNARKO_ROW), [(ATNARKO_ROW, ROW + r) for r in ("r2", "r3", line)], day, "DV")
    assert closure_grade(got[f"{ATNARKO_ROW}::{ROW}r2"]) == "full" and f"{ATNARKO_ROW}::{ROW}r3" not in CR.speakers(got)


@pytest.mark.parametrize("rule_id,says", [
    ("vaseux_lake.r1", {"aspect": "propulsion", "level": "unpowered"}), ("vaseux_lake.r2", {"species": ["BASS"], "take": 8}),
    ("vaseux_lake.r3", {"species": ["YP"], "take": 20})])
def test_the_second_vaseux_lagoon_has_the_lakes_three_rules(rule_id, says):
    w = River()
    w.lake("the lake")
    w.lake("the second lagoon")
    graph: StreamGraph = w.graph()
    entry = _raw(VASEUX)
    rule = _rule(entry, rule_id)
    assert {k: rule[k] for k in says} == says
    registry = {LAKE: _item(LAKE, ("the lake",)), LAGOON: _item(LAGOON, ("the second lagoon",))}
    assert _build(entry, rule, graph, registry, entry["matched"]) == ["the lake", "the second lagoon"]


def test_the_vaseux_link_names_the_lake_and_the_second_lagoon():
    links = json.loads(under_test.curated().regulations.book_name_links.read_text(encoding="utf-8"))
    (link,) = [x for x in links if (x.get("criteria") or {}).get("name_verbatim") == _raw(VASEUX)["name"]]
    assert (link["gnis_ids"], link["waterbody_keys"], _raw(VASEUX)["matched"]) == (
        ["29655"], [LAGOON.removeprefix("wbk:")], [LAKE, LAGOON])
