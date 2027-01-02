"""T2205 (owner 2027-01-02, yes to the ten `lake-` cards of the findings page): names that stood on another lake, labels in place of a
lake's real name, and "Also called" names of another lake with the same official name."""
from __future__ import annotations

import json

import pytest

from pipeline.atlas.graph.names import _display_case
from pipeline.deliver.bundle import other_names
from pipeline.stocking import matches
from pipeline.tests import under_test


def _names() -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in json.loads(under_test.curated().waters.name_variants.read_text(encoding="utf-8")):
        for w in r["target"].get("wbks") or []:
            out.setdefault(w, []).extend(r["names"])
    return out


def _listed() -> dict[str, dict]:
    return {w["item"]: w for w in other_names.load()}


@pytest.mark.parametrize("name, was_on, lake, code", [
    ("Gellatly Lake", "329461579", "329459368", "00856OKAN"), ("Blue Jay Lake", "329042086", "329042018", "00560BELA"),
    ("Riverside Lake", "329123714", "329123712", "00019ELKR"), ("Fowl Creek Lake No. 1", "329303985", "329303489", None),
    ("Fowl Creek Lake No. 2", "329303489", "329303472", None)])
def test_a_name_is_shown_on_its_own_lake_and_gone_from_the_other(name, was_on, lake, code):
    v = _names()
    assert [n["name"] for n in v[lake] if n.get("display")] == [name]
    assert name.casefold() not in {n["name"].casefold() for n in v.get(was_on, [])}
    if code:
        assert matches.load(under_test.curated().stocking.matches)["lakes"][code]["items"] == [f"wbk:{lake}"]


@pytest.mark.parametrize("lake, name", [("329042086", "Grey Jay Lake"), ("328973433", "Bartok Lake"), ("329216738", "Nonie Lake"),
                                        ("329534275", "Tom Campbell Lake"), ("329069342", "Fisher Lake"), ("329246334", "Wooden Shoe Lake"), ("329321011", "Spooney Lakes")])
def test_a_lake_shows_its_real_name(lake, name):
    assert [_display_case(n["name"]) for n in _names()[lake] if n.get("display")] == [name]


@pytest.mark.parametrize("code, lake, state", [
    ("00488FRCN", "329154840", "proven"), ("00672THOM", "329563905", "proven"), ("00682SQAM", "329532572", "proven"),
    ("00154STHM", "329534336", "proven"), ("01445OKAN", "329459226", "proven")])
def test_an_old_stocking_stands_on_its_own_lake(code, lake, state):
    row = matches.load(under_test.curated().stocking.matches)["lakes"][code]
    assert (row["state"], row["items"]) == (state, [f"wbk:{lake}"])


def test_fowl_creek_lake_no_2_has_its_depth_chart_on_its_own_page():
    """It was a nameless part of Fowl Creek; named, it is a lake of its own, and a chart left on the creek would draw there."""
    rows = json.loads(under_test.curated().bathymetry.placings.read_text(encoding="utf-8"))["placings"]
    assert [lk["item"] for r in rows for lk in r["lakes"] if lk["wbk"] == "wbk:329303472"] == ["wbk:329303472"]


def test_madeley_is_the_other_name_of_powell_lake():
    v = _names()
    assert "329533009" not in v and {"MADELEY LAKE", "ANNIVERSARY"} <= {n["name"] for n in v["329532466"]}
    assert [n["name"] for n in _listed()["wbk:329532466"]["names"]] == ["Madeley Lake"]


@pytest.mark.parametrize("lake, shown, label", [
    ("329500453", "George's Lake", "Unnamed Lake A - Map A"), ("329500505", "Notch Lake", "Unnamed Lake B - Map A"),
    ("329500435", "Goose Lake", "Unnamed Lake C - Map B"), ("329500416", "Loon Lake", "Unnamed Lake D - Map B"),
    ("329500498", "Merland Lake", "Unnamed Lake E - Map B"), ("329500447", "Snake Lake", "Unnamed Lake F - Map B"),
    ("329500561", "Lil Lake", "Unnamed Lake G - Map B"), ("329500475", "Elmer Lake", "Unnamed Lake I - Map B"),
    ("329353216", "Hart Lake", "Hart Lake (Fort St. James)")])
def test_a_lake_shows_its_real_name_and_the_books_label_beside_it(lake, shown, label):
    assert [_display_case(n["name"]) for n in _names()[lake] if n.get("display")] == [shown]
    assert [(n["name"], n["sources"]) for n in _listed()[f"wbk:{lake}"]["names"]] == [(label, ["regulation"])]


@pytest.mark.parametrize("lake, other", [("329370938", "North Fork Lake"), ("329452108", "Howlong Lake"), ("329459181", "Nonie Lake"),
                                         ("329480853", "Boot Lake"), ("328963521", "Carol Lake")])
def test_another_lakes_name_is_neither_said_nor_searched(lake, other):
    assert f"wbk:{lake}" not in _listed()
    assert other.casefold() not in {n["name"].casefold() for n in _names()[lake]}


def test_west_badger_is_the_other_name_of_spooney_lakes():
    assert [(n["name"], n["sources"]) for n in _listed()["wbk:329321011"]["names"]] == [("West Badger Lake", ["stocking"])]


def test_heal_lake_is_no_longer_offered():
    assert "329676412" not in _names()
    row = matches.load(under_test.curated().stocking.matches)["lakes"]["00212VICT"]
    assert row["state"] == "held" and not row["items"]
    charts = json.loads(under_test.curated().bathymetry.charts.read_text(encoding="utf-8"))
    assert "00073401" in charts["left_out"] and "00073401" not in charts["charts"]
