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
                     "CREATE TABLE ruleset (set_id INTEGER, entry_id TEXT, rule_id TEXT, via TEXT);"
                     "CREATE TABLE section_ruleset (sid INTEGER, set_id INTEGER);"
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


THIN_ICE = "WARNING! Dangerous thin ice due to aeration!"
MERCURY = "WARNING: lake trout over 45 cm may contain elevated mercury levels. Limit your consumption."


def _with_a_lakes_own_warning(db, bound=True):
    """Bleeker Lake (sections 50 and 51) and the creek its rules reach as a tributary (60)."""
    db.executemany("INSERT INTO entry VALUES (?, '[]', ?)", [
        ("r3:bleeker_lake@3-20", "[29]"), ("z7b:thin_ice", "[64]"), ("r5:jack_of_clubs_lake@5-2", "[45]"), ("r5:owen_lake@5-14", "[46]")])
    db.executemany("INSERT INTO rule VALUES (?, ?, ?, ?, NULL, NULL)", [
        ("r3:bleeker_lake@3-20", "bleeker_lake.r1", "hazard", THIN_ICE),
        ("r3:bleeker_lake@3-20", "bleeker_lake.r2", "bait_restriction", "Bait ban"),
        ("r5:jack_of_clubs_lake@5-2", "jack_of_clubs_lake.r1", "advisory", MERCURY),
        ("r5:owen_lake@5-14", "owen_lake.r1", "advisory", "Do NOT approach or disturb White Pelicans"),
        ("z7b:thin_ice", "thin_ice.r1", "hazard", "Due to aeration projects, dangerous thin ice may exist.")])
    db.executemany("INSERT INTO section_ruleset VALUES (?, ?)", [(50, 1), (51, 1), (60, 2), (70, 3), (80, 4), (90, 5)])
    db.executemany("INSERT INTO ruleset VALUES (?, ?, ?, ?)", [
        (1 if bound else 2, "r3:bleeker_lake@3-20", "bleeker_lake.r1", "reach" if bound else "trib"),
        (2, "r3:bleeker_lake@3-20", "bleeker_lake.r1", "trib"), (1, "r3:bleeker_lake@3-20", "bleeker_lake.r2", "reach"),
        (4, "r5:jack_of_clubs_lake@5-2", "jack_of_clubs_lake.r1", "reach"), (5, "r5:owen_lake@5-14", "owen_lake.r1", "reach"),
        (3, "z7b:thin_ice", "thin_ice.r1", "reach")][0 if bound else 1:])
    return db


def test_a_warning_in_a_waters_own_row_is_said_on_that_water_alone(tmp_path):
    """The lake's two sections, not the creek above it, and never a table's warning; of the advice rows, mercury only. MUTATIONS: read `via` trib too; say
    a table's rows."""
    said = "⚠ WARNING! Dangerous thin ice due to aeration! (B.C. Synopsis p.29)"
    assert N.row_hazard_notes(_with_a_lakes_own_warning(_bundle())) == {
        50: said, 51: said, 80: f"⚠ {MERCURY} (B.C. Synopsis p.45)"}
    db = _with_a_lakes_own_warning(_bundle())
    assert N.write(db, [_def()], tmp_path, {}, hazards=[(KEY, RULE, [30, 50])])[50] == f"{said} {NOTE}"
    with pytest.raises(SystemExit) as stop:
        N.row_hazard_notes(_with_a_lakes_own_warning(_bundle(), bound=False))
    assert str(stop.value) == ("outside_note: warnings that bind no section: "
                               "['r3:bleeker_lake@3-20::bleeker_lake.r1']")


def test_a_tables_warning_about_named_waters_is_said_in_the_approved_words():
    """T2120 (owner 2026-12-29): the Peace River and the two aerated lakes, from Region 7B's tables; the thin ice sentence
    beside the aerator's stays off (the lakes' own rows say it). MUTATIONS: skip every table; say the book's paragraph."""
    from pipeline.common.entry_id import is_water_row
    docs = [json.loads(f.read_text()) for f in under_test.curated().regulations.synopsis.glob("region-*.json")]
    book = {(e["entry_id"], r["rule_id"]): (r, e) for d in docs for e in d["entries"] for r in e.get("rules", ())}
    for (e_id, r_id), (approved, words) in N.TABLE_ROWS.items():
        rule, entry = book[e_id, r_id]
        assert (rule["type"], rule["verbatim"], is_water_row(e_id)) == ("hazard", words, False)
        db = _bundle()
        db.execute("INSERT INTO entry VALUES (?, '[]', ?)", (e_id, json.dumps(entry["source_pages"])))
        db.execute("INSERT INTO rule VALUES (?, ?, 'hazard', ?, NULL, NULL)", (e_id, r_id, words))
        db.execute("INSERT INTO section_ruleset VALUES (70, 3)")
        db.execute("INSERT INTO ruleset VALUES (3, ?, ?, 'reach')", (e_id, r_id))
        assert N.row_hazard_notes(db) == {70: f"⚠ {approved} (B.C. Synopsis p.{entry['source_pages'][0]})"}
        db.execute("UPDATE rule SET verbatim = 'Other words' WHERE rule_id = ?", (r_id,))
        with pytest.raises(SystemExit) as stop:
            N.row_hazard_notes(db)
        assert "read the words of `TABLE_ROWS` again" in str(stop.value)
    assert [x["item_ids"] for x in book["z7b:thin_ice", "thin_ice.r2"][0]["extents"]] == [
        ["wbk:329657335", "wbk:329473810", "wbk:329473885"]]          # Inga Lake and both pieces of the Sundance Lakes


def test_the_warnings_of_the_books_own_rows():
    """20 lakes with thin ice, and the mercury advice at Pinchi, Jack of Clubs and Williston lakes, each for its whole water: the words the
    pages will say. A new kind of warning in a row is read here before an angler reads it."""
    from pipeline.common.entry_id import is_water_row
    got: dict = {}
    for f in sorted(under_test.curated().regulations.synopsis.glob("region-*.json")):
        for e in json.loads(f.read_text())["entries"]:
            for r in e.get("rules") or []:
                if is_water_row(e["entry_id"]) and (
                        r["type"] == "hazard" or (r["type"] == "advisory" and "mercury" in r["verbatim"])):
                    assert (r["rule_id"], [x["op"] for x in r["extents"]]) == (r["rule_id"], ["whole"])
                    got.setdefault(r["verbatim"].rstrip("!"), []).append(e["name"])
    assert {k: len(v) for k, v in got.items()} == {
        "WARNING! Dangerous thin ice due to aeration": 20, "NOTE: see mercury warning on page 75": 1, MERCURY: 1,
        'See mercury warning on page 75 and definition of "stream mouth" on page 80 in the Provincial Regulations': 1,
        'See mercury warning page 57 in Region 7A, and definition of "stream mouth" on page 80': 1}
