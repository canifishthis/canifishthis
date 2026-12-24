"""T1801: the closed part of Seton, Morice and Prudhomme lakes, coloured on the Game fish map (owner 2026-12-23, answer A: solid red, only
on closed days). The shapes are places; the days come from the closures they belong to, over the real curated rows."""
from __future__ import annotations

import json
import sqlite3

import pytest
from pyproj import Transformer
from shapely.geometry import Point, Polygon

from pipeline.common.calendar_spec import reading_day
from pipeline.deliver import closed_parts as CP
from pipeline.deliver.export import read as RD
from pipeline.tests import curated_reader as CR

SETON, MORICE = "seton_lake_above_the_dam", "morice_lake_outlet"
PRUDHOMME = "prudhomme_lake_south_of_the_highway_bridge"
ALBERS = Transformer.from_crs(4326, 3005, always_xy=True).transform


def _db(tmp_path, parts):
    """The curated rows of the shapes' closures, each bound to its lake."""
    db = sqlite3.connect(CR.bundle(tmp_path, *(p["entry_id"] for p in parts)))
    for n, p in enumerate(parts, 1):
        db.execute("INSERT INTO item (ord, item_id, name) VALUES (?,?,?)", (n, p["item_id"], p["id"]))
        db.execute("INSERT INTO item_section (ord, sid) VALUES (?,?)", (n, n))
        db.execute("INSERT INTO ruleset (set_id, entry_id, rule_id, via) VALUES (?,?,?,'reach')", (n, p["entry_id"], p["rule_id"]))
        db.execute("INSERT INTO section_ruleset (sid, set_id, key_ix) VALUES (?,?,1)", (n, n))
    return db


def _ground(ring) -> Polygon:
    return Polygon([ALBERS(*q) for q in ring])


def test_the_three_lakes_wear_their_closures_own_days(tmp_path):
    parts, payload = CP.load(), {}
    assert CP.stamp(payload, _db(tmp_path, parts), parts) == 3
    got = payload["lp"]
    assert {k: (v["d"], v["i"]) for k, v in got.items()} == {
        SETON: ([[reading_day(4, 1), reading_day(5, 31)]], "wbk:329505191"), MORICE: ([[1, 366]], "wbk:329385412"),
        PRUDHOMME: ([[reading_day(8, 1), reading_day(10, 31)]], "wbk:329679837")}
    assert [got[p["id"]]["g"] for p in parts] == [p["ring"] for p in parts]


def test_the_shapes_are_small_valid_parts_and_morices_edge_goes_through_the_books_point():
    ground = {p["id"]: _ground(p["ring"]) for p in CP.load()}
    assert all(g.is_valid for g in ground.values())
    assert {k: round(g.area / 1e4, 1) for k, g in ground.items()} == {SETON: 4.7, MORICE: 2.1, PRUDHOMME: 1.5}
    sign = Transformer.from_crs(26909, 3005, always_xy=True).transform(602539.02, 5997165.96)
    assert Point(*sign).distance(ground[MORICE].exterior) < 2


def test_every_shape_says_its_evidence():
    for p in CP.load():
        missing = [w for w in ("OWNER ", "BOOK p.", "FOR:", "WHY THIS LINE:", "AGAINST:", "ALTERNATIVES:", "HOW SURE:")
                   if w not in p["note"]]
        assert not missing, (p["id"], missing)


def test_no_shape_is_no_key_and_a_shape_that_lost_its_rule_stops_the_build(tmp_path):
    parts, payload = CP.load(), {}
    db = _db(tmp_path, parts)
    assert CP.stamp(payload, db, []) == 0 and payload == {}
    with pytest.raises(ValueError, match="no such rule in the bundle"):
        CP.stamp({}, db, [{**parts[0], "rule_id": "gone"}])
    with pytest.raises(ValueError, match="not bound to wbk:1"):
        CP.stamp({}, db, [{**parts[0], "item_id": "wbk:1"}])


@pytest.mark.parametrize("change", ["may_target = 1", "take = 1, may_target = NULL", "undrawn_part = NULL", "while_ = '[\"spear_fishing\"]'",
                                    "species = '[\"RB\"]'", "type = 'tackle_restriction'"])
def test_a_rule_that_is_no_closure_of_the_undrawn_part_draws_nothing(tmp_path, change):
    parts = CP.load()
    db = _db(tmp_path, parts)
    db.execute(f"UPDATE rule SET {change}")
    with pytest.raises(ValueError, match="not a closure of every game fish held as an undrawn part"):
        CP.stamp({}, db, parts)


@pytest.mark.parametrize("extra", [{"weekdays": ["Sat"]}, {"unparsed": ["until the signs come down"]}, {"dates": []}, {"open_ended": True},
                                   {"hours": {"start": {"at": "06:00"}, "end": {"at": "20:00"}}}])
def test_a_closure_with_more_than_dates_is_refused(extra):
    when = {"dates": [{"from_month": 4, "from_day": 1, "to_month": 5, "to_day": 31}]}
    assert CP.day_runs(json.dumps(when)) == [[reading_day(4, 1), reading_day(5, 31)]]
    with pytest.raises(ValueError, match="more than dates, which the map cannot draw"):
        CP.day_runs(json.dumps({**when, **extra}))


def test_the_page_is_told_which_closed_parts_the_map_colours(tmp_path):
    """`not_yet_mapped.drawn` on the three closures with a shape, on no other undrawn part of their rows or of the Shuswap's."""
    parts = CP.load()
    rows = [*(p["entry_id"] for p in parts), "r3:shuswap_lake_see_maps_on_page_28_includes_little_shuswap_lak@3-26"]
    db = sqlite3.connect(CR.bundle(tmp_path, *rows))
    records = [RD._rule_record(r, "") for r in RD._rows(db, "SELECT * FROM rule")]
    held = [r for r in records if "not_yet_mapped" in r]
    assert {r["id"] for r in held if r["not_yet_mapped"].get("drawn")} == {f"{p['entry_id']}::{p['rule_id']}" for p in parts}
    assert any("shuswap" in r["entry_id"] for r in held)
