"""T1802 (owner 2026-12-23: "i just want the poolygon on th emap with a label then the note in each waters page"): the
Rubble Creek Landslide Hazard Area is a shape on the map, and every water in it says the book's warning. A warning: it
cuts no river and changes no answer.
"""
from __future__ import annotations

import json
import sqlite3

import pytest

from pipeline.deliver.bundle import outside_note as N
from pipeline.tests import under_test

KEY = "area:hazard_area:rubble_creek_landslide_hazard_area"
RULE = {"entry_id": "z2:rubble_creek", "rule_id": "rubble_creek.r1"}
BOOK = ("NOTICE TO ANGLERS The area known as the Rubble Creek Landslide Hazard Area is a high risk slide area. People who "
        "fish in this area do so at THEIR OWN RISK.")
NOTE = ("⚠ Notice to anglers: The area known as the Rubble Creek Landslide Hazard Area is a high risk slide area. People "
        "who fish in this area do so at THEIR OWN RISK. (B.C. Synopsis p.21) This water is in the area or runs through "
        "it. The area is on the map.")


def _def():
    from pipeline.atlas.splits.area_splits import load_area_split_defs
    return next(a for a in load_area_split_defs() if a["id"] == "hazard_areas")


def _bundle(kind="hazard"):
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE item (ord INTEGER, item_id TEXT, name TEXT, kind TEXT);"
                     "CREATE TABLE item_section (ord INTEGER, sid INTEGER);"
                     "CREATE TABLE entry (entry_id TEXT, extents TEXT, pages TEXT);"
                     "CREATE TABLE rule (entry_id TEXT, rule_id TEXT, type TEXT, verbatim TEXT, closure_grade TEXT, conditions TEXT);"
                     "CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT NOT NULL);")
    db.executemany("INSERT INTO item_section VALUES (?, ?)", [(1, 10), (1, 11), (1, 12), (2, 20)])
    db.execute("INSERT INTO entry VALUES ('z2:rubble_creek', '[]', '[21]')")
    db.execute("INSERT INTO rule VALUES ('z2:rubble_creek', 'rubble_creek.r1', ?, ?, NULL, NULL)", (kind, BOOK))
    return db


def test_a_named_water_says_it_on_every_section_and_a_nameless_one_on_its_own(tmp_path):
    """The Cheakamus (item 1) has one of three sections in the area: all three say it, so its page does and no part of its
    own is made there. Item 2 lies outside; section 30 is a creek with no name. MUTATION: note only the inside sections."""
    db = _bundle()
    assert N.write(db, [_def()], tmp_path, {}, hazards=[(KEY, RULE, [11, 30])]) == {10: NOTE, 11: NOTE, 12: NOTE, 30: NOTE}
    assert dict(db.execute("SELECT sid, note FROM section_note")) == {10: NOTE, 11: NOTE, 12: NOTE, 30: NOTE}


def test_the_area_is_read_from_the_registry_and_an_empty_one_stops_the_build():
    items = [{"id": KEY, "kind": "area", "section_ids": ["b", "a"]}, {"id": "gnis:1", "section_ids": ["c"]}]
    assert N.hazard_sections([_def()], items, {"a": 1, "b": 2, "c": 3}) == [(KEY, RULE, [1, 2])]
    with pytest.raises(SystemExit) as stop:
        N.hazard_sections([_def()], items[1:], {"c": 3})
    assert str(stop.value) == f"outside_note: areas with a notice hold no section of this build: ['{KEY}']"


def test_a_notice_whose_rule_is_gone_or_no_warning_stops_the_build():
    for db in (_bundle(kind="retention_limit"), _bundle()):
        db.execute("DELETE FROM rule WHERE type = 'hazard'")
        with pytest.raises(SystemExit) as stop:
            N.hazard_notes(db, [(KEY, RULE, [11])])
        assert str(stop.value) == f"outside_note: {KEY}: no hazard rule z2:rubble_creek::rubble_creek.r1"


def test_the_curated_area_is_the_provinces_shape_and_cuts_nothing():
    """2,792 ha, the Province's own figure for Crown land file 2405831. MUTATION: `cut: clean` cuts the Cheakamus."""
    import geopandas as gpd

    from pipeline.atlas.splits.area_splits import cut_mode
    ad = _def()
    assert (cut_mode(ad), ad["tile_layer"], ad["notice"]) == (
        None, "hazard_area", {"rubble_creek_landslide_hazard_area": RULE})
    g = gpd.read_file(under_test.curated().waters.added_areas, engine="pyogrio", where=ad["where"]).to_crs(3005)
    assert (list(g["name"]), bool(g.is_valid.all())) == (["Rubble Creek Landslide Hazard Area"], True)
    assert round(g.area.sum() / 1e4) == 2792


def test_the_books_words_are_the_curated_rules():
    doc = json.loads((under_test.curated().regulations.synopsis / "region-2.json").read_text())
    e = next(e for e in doc["entries"] if e["entry_id"] == RULE["entry_id"])
    assert (e["source_pages"], [(r["rule_id"], r["type"], r["verbatim"]) for r in e["rules"]]) == (
        [21], [(RULE["rule_id"], "hazard", BOOK)])
