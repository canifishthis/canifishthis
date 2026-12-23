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
        "who fish in this area do so at THEIR OWN RISK. (B.C. Synopsis p.21) The map shows the area.")
PART = NOTE.replace("The map shows", "Only part of this water is in the area. The map shows")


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
    db.executemany("INSERT INTO item_section VALUES (?, ?)", [(1, 10), (1, 11), (1, 12), (2, 20), (3, 30)])
    db.execute("INSERT INTO entry VALUES ('z2:rubble_creek', '[]', '[21]')")
    db.execute("INSERT INTO rule VALUES ('z2:rubble_creek', 'rubble_creek.r1', ?, ?, NULL, NULL)", (kind, BOOK))
    return db


def test_a_named_water_says_it_on_every_section_and_a_nameless_one_on_its_own(tmp_path):
    """The Cheakamus (item 1) has one of three sections in the area: all three say it, and that only
    part of the water is in it. Item 2 lies outside, item 3 (Daisy Lake) wholly inside; section 40 is a creek with no
    name. MUTATION: note only the inside sections."""
    db, want = _bundle(), {10: PART, 11: PART, 12: PART, 30: NOTE, 40: NOTE}
    assert N.write(db, [_def()], tmp_path, {}, hazards=[(KEY, RULE, [11, 30, 40])]) == want
    assert dict(db.execute("SELECT sid, note FROM section_note")) == want


def test_the_area_is_read_from_the_registry_and_an_empty_one_stops_the_build():
    items = [{"id": KEY, "kind": "area", "section_ids": ["b", "a"]}, {"id": "gnis:1", "section_ids": ["c"]}]
    assert N.hazard_sections([_def()], items, {"a": 1, "b": 2, "c": 3}) == [(KEY, RULE, [1, 2])]
    with pytest.raises(SystemExit) as stop:
        N.hazard_sections([_def()], items, {"a": 1})
    assert str(stop.value) == "outside_note: 1 sections of an area with a notice have no handle, e.g. ['b']"
    with pytest.raises(SystemExit) as stop:
        N.hazard_sections([_def()], items[1:], {"c": 3})
    assert str(stop.value) == f"outside_note: areas with a notice hold no section of this build: ['{KEY}']"


def test_a_notice_whose_rule_is_gone_or_no_warning_stops_the_build():
    for db in (_bundle(kind="retention_limit"), _bundle()):
        db.execute("DELETE FROM rule WHERE type = 'hazard'")
        with pytest.raises(SystemExit) as stop:
            N.hazard_notes(db, [(KEY, RULE, [11])])
        assert str(stop.value) == f"outside_note: {KEY}: no hazard rule z2:rubble_creek::rubble_creek.r1"


def test_the_curated_area_is_the_provinces_shape_and_cuts_nothing(monkeypatch):
    """2,792 ha, the Province's own figure for Crown land file 2405831. Each def in the
    file gets its own kind alone, and no part of a river is named by it. MUTATIONS: `cut: clean` cuts the Cheakamus; the
    loader without `where` gives each def all three shapes."""
    from pipeline.atlas.splits import area_splits as A
    from pipeline.deliver.bundle.side_channels import MEMBERSHIP_PLACES, NOT_A_PLACE
    monkeypatch.setattr(A, "_clip_to_bc", lambda *a: None)      # the B.C. outline is a source file; both lie inside it
    ad = _def()
    assert (A.cut_mode(ad), ad["tile_layer"], ad["notice"]) == (
        None, "hazard_area", {"rubble_creek_landslide_hazard_area": RULE})
    got = A.load_area_polys(None, ad)
    assert {n: (p.is_valid, round(p.area / 1e4)) for n, p in got.items()} == {
        "Rubble Creek Landslide Hazard Area": (True, 2792)}
    signs = next(a for a in A.load_area_split_defs() if a["id"] == "sign_zones")
    zones = {"Skeena River — Kispiox confluence sign zone", "Fraser River — Landstrom Bar sign zone"}
    assert (set(A.load_area_polys(None, signs)), set(A.load_area_attrs(signs))) == (zones, zones)
    assert "hazard_area" in NOT_A_PLACE and "hazard_area" not in MEMBERSHIP_PLACES


def test_the_books_words_are_the_curated_rules():
    doc = json.loads((under_test.curated().regulations.synopsis / "region-2.json").read_text())
    e = next(e for e in doc["entries"] if e["entry_id"] == RULE["entry_id"])
    assert (e["source_pages"], [(r["rule_id"], r["type"], r["verbatim"]) for r in e["rules"]]) == (
        [21], [(RULE["rule_id"], "hazard", BOOK)])
