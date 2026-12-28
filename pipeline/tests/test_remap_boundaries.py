"""remap_boundaries re-points entries at renamed auto boundaries, keyed on the stable `ref`."""

import json
from dataclasses import replace

from pipeline.common.models import RegistryBoundary, RegistryItem
from pipeline.regs.parsing.remap_boundaries import apply_remap, build_remap


def _item(iid, name, boundaries):
    return {iid: RegistryItem(id=iid, name=name, kind="stream", section_ids=(f"{iid}:0",),
                              boundaries=tuple(RegistryBoundary(id=i, label=l, kind="lake", ref=r)
                                               for i, l, r in boundaries))}


def test_remap_follows_the_ref_not_the_name():
    """Renaming the item renames its auto boundaries; `ref` is what stays stable across the rebuild."""
    old = _item("gnis:39492", "McArthur Island Slough",
                [("mcarthur_island_slough__kamloops_lake", "Kamloops Lake", "lake:329")])
    new = _item("gnis:39492", "Thompson River",
                [("thompson_river__kamloops_lake", "Kamloops Lake", "lake:329")])
    assert build_remap(old, new) == ({
        "mcarthur_island_slough__kamloops_lake": "thompson_river__kamloops_lake"}, {})


def test_unchanged_boundary_is_not_in_the_remap():
    same = _item("gnis:1", "River X", [("river_x__foo_lake", "Foo Lake", "lake:1")])
    assert build_remap(same, same) == ({}, {})


def test_a_ref_missing_from_the_new_registry_is_not_guessed():
    old = _item("gnis:1", "River X", [("river_x__gone_lake", "Gone Lake", "lake:99")])
    new = _item("gnis:1", "River X", [("river_x__foo_lake", "Foo Lake", "lake:1")])
    assert build_remap(old, new) == ({}, {"river_x__gone_lake": "its water has no boundary at that place now"})


def test_a_cut_two_rivers_share_stays_on_its_own_river():
    """The Tranquille and the Thompson each have a boundary at the same lake: same `ref`, two waters. By `ref` alone a
    Tranquille rule moved to the Thompson."""
    thompson = _item("gnis:39492", "Thompson River", [("thompson_river__kamloops_lake", "Kamloops Lake", "lake:329")])
    tranquille = _item("gnis:2", "Tranquille River", [("tranquille_river__kamloops_lake", "Kamloops Lake", "lake:329")])
    assert build_remap({**tranquille, **thompson}, {**tranquille, **thompson}) == ({}, {})
    renamed = _item("gnis:2", "Tranquille Creek", [("tranquille_creek__kamloops_lake", "Kamloops Lake", "lake:329")])
    assert build_remap({**tranquille, **thompson}, {**renamed, **thompson}) == (
        {"tranquille_river__kamloops_lake": "tranquille_creek__kamloops_lake"}, {})


def test_an_id_that_names_another_place_now_is_not_left_on_it():
    """A readable id is made from names: a rebuild can hand `mill_creek__foo` to another Mill Creek."""
    old = _item("gnis:1", "Mill Creek", [("mill_creek__foo", "Foo", "lake:1")])
    another = _item("gnis:2", "Mill Creek", [("mill_creek__foo", "Foo", "lake:9")])
    renamed = _item("gnis:1", "Mill Creek A", [("mill_creek_a__foo", "Foo", "lake:1")])
    assert build_remap(old, {**another, **renamed}) == ({"mill_creek__foo": "mill_creek_a__foo"}, {})
    assert build_remap(old, another) == (
        {}, {"mill_creek__foo": "its water has no boundary at that place now, and the id names another place"})
    two = _item("gnis:1", "X", [("x__foo", "Foo", "lake:1"), ("x__foo_2", "Foo", "lake:2")])
    traded = _item("gnis:1", "X", [("x__foo", "Foo", "lake:2"), ("x__foo_2", "Foo", "lake:1")])
    assert build_remap(two, traded) == ({"x__foo": "x__foo_2", "x__foo_2": "x__foo"}, {})


def test_an_absorbed_items_cut_follows_its_survivor_and_two_successors_are_reported():
    old = _item("gnis:1", "Slough", [("slough__foo_lake", "Foo Lake", "lake:1")])
    new = _item("gnis:9", "River X", [("river_x__foo_lake", "Foo Lake", "lake:1")])
    new["gnis:9"] = replace(new["gnis:9"], aliases=("gnis:1",))
    assert build_remap(old, new) == ({"slough__foo_lake": "river_x__foo_lake"}, {})
    two = _item("gnis:1", "River X", [("river_x__in", "Foo Lake", "lake:1"), ("river_x__out", "Foo Lake", "lake:1")])
    assert build_remap(old, two) == ({}, {"slough__foo_lake": "2 boundaries could be it: river_x__in, river_x__out"})


def test_a_dead_cut_an_entry_still_names_is_reported_and_left(tmp_path):
    p = tmp_path / "region-3.json"
    p.write_text(json.dumps({"region": "3", "entries": [_entry("gnis:1#a", ["river_x__gone_lake"])]}), encoding="utf-8")
    before = p.read_text()
    report = apply_remap(tmp_path, {}, lost={"river_x__gone_lake": "why"})
    assert report == {"changed": [], "lost": [("3", "gnis:1#a", "river_x__gone_lake", "why")]}
    assert p.read_text() == before


def _entry(eid, splits, *, entry_splits=None):
    e = {
        "entry_id": eid, "name": "X", "region": "3", "regs_verbatim": "**No Fishing**",
        "rules": [{"rule_id": "x.r1", "type": "retention_limit", "verbatim": "No Fishing",
                   "species": ["ALL_GAME_FISH"], "take": 0, "may_target": False,
                   "extents": [{"op": "upstream_of", "splits": splits}]}],
    }
    if entry_splits:
        e["extents"] = [{"op": "upstream_of", "splits": entry_splits}]
    return e


def test_rewrites_the_bound_split_id(tmp_path):
    p = tmp_path / "region-3.json"
    p.write_text(json.dumps({"region": "3", "entries": [
        _entry("gnis:39492#a", ["mcarthur_island_slough__kamloops_lake"])]}), encoding="utf-8")
    apply_remap(tmp_path, {"mcarthur_island_slough__kamloops_lake": "thompson_river__kamloops_lake"})
    e = json.loads(p.read_text())["entries"][0]
    assert e["rules"][0]["extents"][0]["splits"] == ["thompson_river__kamloops_lake"]


def test_rewrites_the_entrys_own_reach(tmp_path):
    """The entry's reach is `extents`; the prose era called it `scope`, and reading `scope` left
    every entry-level split id dead after a registry rebuild."""
    p = tmp_path / "region-3.json"
    p.write_text(json.dumps({"region": "3", "entries": [
        _entry("gnis:1", ["keep__me"], entry_splits=["old__id"])]}), encoding="utf-8")
    apply_remap(tmp_path, {"old__id": "new__id"})
    e = json.loads(p.read_text())["entries"][0]
    assert e["extents"][0]["splits"] == ["new__id"]


def test_unaffected_entry_and_dry_run_write_nothing(tmp_path):
    p = tmp_path / "region-3.json"
    p.write_text(json.dumps({"region": "3", "entries": [_entry("gnis:1", ["river_x__foo_lake"])]}),
                 encoding="utf-8")
    before = p.read_text()
    assert apply_remap(tmp_path, {"other__id": "new__id"})["changed"] == []
    assert p.read_text() == before
    assert apply_remap(tmp_path, {"river_x__foo_lake": "y__foo_lake"}, dry_run=True)["changed"]
    assert p.read_text() == before
