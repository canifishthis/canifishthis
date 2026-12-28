"""T796 S3 (owner 2026-11-16: "take out the lakes but add a note"; RULINGS Z10): a lake that lies mostly outside an
ecological reserve or park its polygon only reaches into is taken out of it by name, and its page says so once.

Cold Fish Lake (0.1% inside the Gladys Lake Ecological Reserve) has an item; the Cormier Creek pond (28% inside the
Blue/Dease Rivers reserve) is folded into its creek, so it is named by its section handle — the creek stays inside.
Each test builds its own small data.
"""
from __future__ import annotations

import json
import sqlite3

import pytest

from pipeline.atlas.registry import outside_area_items
from pipeline.common.models.registry import RegistryItem
from pipeline.deliver.bundle import outside_note as N

GLADYS = "area:ecological_reserves:gladys_lake_ecological_reserve"
DEASE = "area:ecological_reserves:blue_dease_rivers_ecological_reserve"
DEFS = [{"id": "ecological_reserves", "tile_layer": "eco_reserve",
         "outside_items": {"gladys_lake_ecological_reserve": ["wbk:329529449"],
                           "blue_dease_rivers_ecological_reserve": ["lake:329638447"]}}]


def _registry():
    return {GLADYS: RegistryItem(id=GLADYS, name=GLADYS, kind="area", section_ids=("lake:329529449", "s1")),
            DEASE: RegistryItem(id=DEASE, name=DEASE, kind="area",
                                section_ids=("lake:329638447", "359561868:53628")),
            "wbk:329529449": RegistryItem(id="wbk:329529449", name="Cold Fish Lake", kind="lake",
                                          section_ids=("lake:329529449",)),
            "gnis:20010": RegistryItem(id="gnis:20010", name="Cormier Creek", kind="stream",
                                       section_ids=("359561868:53588", "lake:329638447", "359561868:53628"))}


def test_a_lake_with_no_item_leaves_the_area_by_its_section_only():
    """The pond named `lake:<id>` leaves the reserve; the creek's inside section stays (naming the creek's item would
    take it out too). Idempotent (the sidecars step applies the pass again); an unknown lake section is refused.
    MUTATION: refuse a `lake:` id that is not an item and the build stops."""
    once = outside_area_items(_registry(), DEFS)
    assert once[DEASE].section_ids == ("359561868:53628",)
    assert once[GLADYS].section_ids == ("s1",)
    assert outside_area_items(dict(once), DEFS) == once
    with pytest.raises(SystemExit, match="no section of this build"):
        outside_area_items(_registry(), [{"id": "ecological_reserves",
                                          "outside_items": {"blue_dease_rivers_ecological_reserve": ["lake:1"]}}])


def _bundle(tmp_path):
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE item (ord INTEGER, item_id TEXT, name TEXT, kind TEXT); CREATE TABLE item_section (ord INTEGER, sid INTEGER);"
                     "CREATE TABLE entry (entry_id TEXT, extents TEXT, pages TEXT, authority TEXT);"
                     "CREATE TABLE rule (entry_id TEXT, rule_id TEXT, type TEXT, verbatim TEXT, closure_grade TEXT, conditions TEXT, "
                     "when_ TEXT, take INTEGER, may_target INTEGER);"
                     "CREATE TABLE section_note (sid INTEGER PRIMARY KEY, note TEXT NOT NULL);")
    db.executemany("INSERT INTO item VALUES (?, ?, ?, ?)", [(1, "wbk:329529449", "Cold Fish Lake", "lake"),
                                                         (2, "gnis:20010", "Cormier Creek", "stream")])
    db.executemany("INSERT INTO item_section VALUES (?, ?)", [(1, 1804040), (2, 739996), (2, 1912509)])
    db.execute("INSERT INTO entry VALUES ('zp:superior_closures', ?, '[9]', NULL)",
               (json.dumps([{"op": "within", "area_kind": "national_parks"},
                            {"op": "within", "area_kind": "ecological_reserves"}]),))
    db.execute("INSERT INTO entry VALUES ('r6:somewhere', ?, '[55]', NULL)",
               (json.dumps([{"op": "within", "area_kind": "ecological_reserves"}]),))
    db.execute("INSERT INTO rule VALUES ('zp:superior_closures', 'superior_closures.r3', 'retention_limit', 'No Fishing', 'full', NULL, NULL, NULL, NULL)")
    db.execute("INSERT INTO rule VALUES ('r6:somewhere', 'somewhere.r1', 'bait_restriction', 'Bait ban', NULL, NULL, NULL, NULL, NULL)")   # no closure: not its page
    # a closure whose extent is on the RULE (the Chilkoot row's): its page counts
    db.execute("INSERT INTO entry VALUES ('r6:dease', '[]', '[50]', NULL)")
    db.execute("INSERT INTO rule VALUES ('r6:dease', 'dease.r1', 'retention_limit', 'No Fishing', 'full', ?, NULL, NULL, NULL)", (json.dumps({"extents": [
        {"op": "within", "area_id": "area:ecological_reserves:blue_dease_rivers_ecological_reserve"}]}),))
    layers = tmp_path / "layers"
    layers.mkdir()
    (layers / "eco_reserve.geojsonl").write_text("".join(json.dumps({"type": "Feature", "properties": p}) + "\n" for p in (
        {"area_id": "GLADYS LAKE ECOLOGICAL RESERVE", "name": "Gladys Lake Ecological Reserve"},
        {"area_id": "BLUE/DEASE RIVERS ECOLOGICAL RESERVE", "name": "Blue/Dease Rivers Ecological Reserve"})))
    return db, layers


def test_each_lake_taken_out_carries_one_note_written_here(tmp_path):
    """Cold Fish Lake's section and the Cormier pond's section each get one sentence naming the reserve by its map
    name and the closing rows' pages (a rule's own extent counts: p.50 here); the creek's other sections get none. The
    Cormier pond is held by its creek's item, whose page shows the note on a stretch longer than the pond: the note
    names the pond. MUTATION: no note and the page says nothing
    of the reserve beside it."""
    db, layers = _bundle(tmp_path)
    got = N.write(db, DEFS, layers, {"lake:329638447": 1912509})
    assert got == {
        1804040: "Mostly outside Gladys Lake Ecological Reserve: its closure (B.C. Synopsis p.9) does not apply here.",
        1912509: "The pond on Cormier Creek here lies mostly outside Blue/Dease Rivers Ecological Reserve: its "
                 "closure (B.C. Synopsis p.9, 50) does not apply to the pond."}
    assert dict(db.execute("SELECT sid, note FROM section_note")) == got


def test_a_water_outside_an_area_another_authority_rules_names_that_authority(tmp_path):
    """(T1722) No book page rules a National Wildlife Area: the note names the regulation, never the Synopsis, and says
    where the rule holds: 39% of Vaseux Lake's shore is inside, so "does not apply here" would be false. MUTATION: drop `others` and Vaseux Lake's note cites the Synopsis."""
    db, layers = _bundle(tmp_path)
    (layers / "park.geojsonl").write_text("".join(json.dumps({"type": "Feature", "properties": p}) + "\n" for p in (
        {"area_id": "Open Marsh", "name": "Open Marsh", "kind": "wildlife"},
        {"area_id": "Shut Marsh", "name": "Shut Marsh", "kind": "wildlife_closed"})))
    for slug, when, fam in (("open_marsh", '{"hours": 1}', "wa_open"), ("shut_marsh", None, "wa_shut")):
        db.execute("INSERT INTO entry VALUES (?, '[]', '[]', ?)", (slug, json.dumps({"instrument": "Wildlife Rules"})))
        db.execute("INSERT INTO rule VALUES (?, 'r1', NULL, NULL, NULL, ?, ?, 0, 0)", (slug, json.dumps(
            {"extents": [{"op": "within", "area_id": f"area:{fam}:{slug}"}]}), when))
    defs = [{"id": "wa_open", "tile_layer": "park", "tile_kind": "wildlife", "outside_items": {"open_marsh": ["wbk:329529449"]}},
            {"id": "wa_shut", "tile_layer": "park", "tile_kind": "wildlife_closed",
             "outside_items": {"shut_marsh": ["lake:329638447"]}}]
    assert N.write(db, defs, layers, {"lake:329638447": 1912509}) == {
        1804040: "Partly in Open Marsh. That part and its shore have their own fishing rules (Wildlife Rules).",
        1912509: "The pond on Cormier Creek here is partly in Shut Marsh. That part and its shore are closed to fishing "
                 "(Wildlife Rules)."}


def test_a_listed_water_the_bundle_does_not_hold_stops_the_build(tmp_path):
    """Never a silent missing note: a listed lake with no section, or an area no tile names, stops the build."""
    db, layers = _bundle(tmp_path)
    with pytest.raises(SystemExit, match="lake:329638447 has no section"):
        N.write(db, DEFS, layers, {})
    defs = [{"id": "ecological_reserves", "tile_layer": "eco_reserve",
             "outside_items": {"tow_hill_ecological_reserve": ["wbk:329529449"]}}]
    with pytest.raises(SystemExit, match="no tile names this area"):
        N.write(db, defs, layers, {})


def test_the_curated_lakes_are_the_owners_nine():
    """The owner's list (2026-11-16, S3 option 1): the nine lakes and ponds mostly outside, each named once. A lake with
    an item of its own by its item (Cold Fish Lake), the others by their section handle — never a creek's item."""
    from pipeline.atlas.splits.area_splits import load_area_split_defs
    listed = {i for _d, _k, _s, items in N.outside_listed(load_area_split_defs()) for i in items}
    nine = {"wbk:329529449", "lake:329531505", "lake:329165788", "lake:329167166", "lake:329167101",
            "lake:328981611", "lake:329381384", "lake:329261118", "lake:329638447"}
    assert nine <= listed
    # Kennedy Lake (Pacific Rim, RULINGS Z11), and (T1722, Z10) four waters the National Wildlife Areas only reach into:
    # two Columbia ponds (4% and 33% inside), one at Marshall-Stevenson (21%), and Vaseux Lake (0.4 of 279 ha)
    assert listed - nine == {"wbk:329083511", "lake:329094013", "lake:329093929", "lake:329467832", "wbk:329459123"}
    assert not any(i.startswith("gnis:") for i in listed)


def test_the_pages_read_the_grades_given_before_the_bundle_stores_them(tmp_path):
    """The note is written BEFORE the parts (a noted section is a part of its own), when `rule.closure_grade` is not
    stored yet: the grades are handed in. MUTATION: read the empty column and the note loses its page."""
    db, _ = _bundle(tmp_path)
    db.execute("UPDATE rule SET closure_grade = NULL")
    key = "area:ecological_reserves:gladys_lake_ecological_reserve"
    grades = {("zp:superior_closures", "superior_closures.r3"): "full", ("r6:somewhere", "somewhere.r1"): None,
              ("r6:dease", "dease.r1"): "full"}
    assert N.closing_pages(db, "ecological_reserves", key, grades) == [9]
    assert N.closing_pages(db, "ecological_reserves", key) == []
