"""(T1191 + T1425) THE PLACE FACTS (`answers/place/facts.py`, spec tickets/T1191-files/place-fact.md v1): `part_place` per
part, `display.areas`, core's `item_place`; the bundle's `area_place` / `part_area` they read; the checks that stop the
release by name; and that a 0.11.x app reads the release as before (ADDITIVE: no format moves, the reassembled store is
the same store).

No data: a hand-made water file and bundle, and the committed trout fixture release (app/fixtures/trout/regs-release).
"""
from __future__ import annotations

import gzip
import hashlib
import json
import shutil
import sqlite3
from pathlib import Path

import pytest

from pipeline.deliver.answers.place import facts as F

REPO = Path(__file__).resolve().parents[2]

RESERVE = ("area:ecological_reserves:skeena_river_ecological_reserve", "SKEENA RIVER ECOLOGICAL RESERVE",
           "ecological_reserves", 1)
WMA = ("area:wma:x_wildlife_management_area", "X WILDLIFE MANAGEMENT AREA", "wma", 0)
PARK = ("area:park:x_park", "X PARK", "park", 0)
NO_ACCESS = ("area:restricted_land_access:range_7", "Range [7]", "restricted_land_access", 1)


def _world() -> sqlite3.Connection:
    """A water file (main: part, str, static) and its bundle (schema b). Waters:
    1 Skeena River (stream): p0 stem in a WMA by share (its rule binds), p1 stem in the reserve from its boundary to the
      Region 7A line, p2 side channels in the reserve (two channels), p3 outside B.C., p4 tidal;
    2 Moose Lake (lake): p0 partly in the reserve (closed by it) and partly in a park whose rule does not bind it;
    3 Theodosia River (stream): p0 stem, p1 side channel reached by Powell Lake's row (wbk:9) by the tributary walk;
    4 Hansen Slough (stream): p0 of side sections alone (no stem part: no host);
    5 Range Creek (stream): p0 stem wholly in no-access land from its boundary, no rule there."""
    con = sqlite3.connect(":memory:")
    con.executescript("""
        CREATE TABLE part (item_ord INTEGER, part_ix INTEGER, lo_s INTEGER, hi_s INTEGER, closed_all_year INTEGER);
        CREATE TABLE str (id INTEGER PRIMARY KEY, text TEXT);
        CREATE TABLE static (k TEXT PRIMARY KEY, j BLOB);
        ATTACH ':memory:' AS b;
        CREATE TABLE b.item (ord INTEGER, item_id TEXT, kind TEXT);
        CREATE TABLE b.part (ord INTEGER, part_ix INTEGER, set_id INTEGER, tidal INTEGER, no_access INTEGER);
        CREATE TABLE b.part_section (ord INTEGER, sid INTEGER, part_ix INTEGER);
        CREATE TABLE b.section_span (sid INTEGER, off_stem INTEGER, lo_m REAL, hi_m REAL);
        CREATE TABLE b.section_touch (a INTEGER, b INTEGER);
        CREATE TABLE b.part_area_held (ord INTEGER, part_ix INTEGER, area TEXT);
        CREATE TABLE b.part_inside (ord INTEGER, part_ix INTEGER, area TEXT, share REAL, how TEXT, cut INTEGER);
        CREATE TABLE b.part_area (ord INTEGER, part_ix INTEGER, area_id TEXT, share REAL);
        CREATE TABLE b.area_place (area_id TEXT, name TEXT, kind TEXT, cut INTEGER);
        CREATE TABLE b.rule (entry_id TEXT, rule_id TEXT, closure_grade TEXT, when_ TEXT, conditions TEXT);
        CREATE TABLE b.entry (entry_id TEXT, extents TEXT, matched TEXT);
        CREATE TABLE b.ruleset (set_id INTEGER, entry_id TEXT, rule_id TEXT, via TEXT);
    """)
    strs = ["mouth", "area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5", "region_line:7A@near:place:Terrace", "source",
            "near:side:[]", "area:Range [7]"]
    con.executemany("INSERT INTO str VALUES (?, ?)", list(enumerate(strs)))
    S = {t: i for i, t in enumerate(strs)}
    con.executemany("INSERT INTO part VALUES (?, ?, ?, ?, NULL)", [
        (1, 0, S["mouth"], S["area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5"]),
        (1, 1, S["area:SKEENA RIVER ECOLOGICAL RESERVE@km63.5"], S["region_line:7A@near:place:Terrace"]),
        (1, 2, S["near:side:[]"], S["near:side:[]"]), (1, 3, None, None), (1, 4, None, None),
        (2, 0, None, None), (3, 0, S["mouth"], S["source"]), (3, 1, S["near:side:[]"], S["near:side:[]"]),
        (4, 0, None, None), (5, 0, S["area:Range [7]"], S["source"])])
    con.executemany("INSERT INTO b.item VALUES (?, ?, ?)", [(1, "gnis:1", "stream"), (2, "gnis:2", "lake"),
                                                            (3, "gnis:3", "stream"), (4, "gnis:4", "stream"),
                                                            (5, "gnis:5", "stream")])
    con.executemany("INSERT INTO b.part VALUES (?, ?, ?, ?, ?)", [
        (1, 0, 15, 0, 0), (1, 1, 11, 0, 0), (1, 2, 11, 0, 0), (1, 3, None, 0, 0), (1, 4, 12, 1, 0),
        (2, 0, 13, 0, 0), (3, 0, 10, 0, 0), (3, 1, 14, 0, 0), (4, 0, 10, 0, 0), (5, 0, 10, 0, 1)])
    secs = [(1, 1, 0, 0), (1, 2, 0, 0), (1, 3, 1, 0), (1, 4, 2, 1), (1, 5, 2, 1), (1, 6, 2, 1), (1, 7, 3, 0),
            (1, 8, 4, 0), (2, 20, 0, 0), (3, 30, 0, 0), (3, 31, 1, 1), (4, 40, 0, 1), (5, 50, 0, 0)]
    con.executemany("INSERT INTO b.part_section VALUES (?, ?, ?)", [(o, s, p) for o, s, p, _ in secs])
    con.executemany("INSERT INTO b.section_span VALUES (?, ?, NULL, NULL)", [(s, off) for _o, s, _p, off in secs])
    con.executemany("INSERT INTO b.section_touch VALUES (?, ?)", [(4, 5), (3, 4)])
    con.executemany("INSERT INTO b.area_place VALUES (?, ?, ?, ?)", [RESERVE, WMA, PARK, NO_ACCESS])
    con.executemany("INSERT INTO b.part_area_held VALUES (?, ?, ?)", [
        (1, 1, "SKEENA RIVER ECOLOGICAL RESERVE"), (1, 2, "SKEENA RIVER ECOLOGICAL RESERVE"),
        (1, 1, "MU GROUP 6-1"),                                     # a cut area that is no place: never a fact
        (5, 0, "Range [7]")])
    con.executemany("INSERT INTO b.part_area VALUES (?, ?, ?, ?)", [
        (1, 0, WMA[0], 0.97), (2, 0, RESERVE[0], 0.4), (2, 0, PARK[0], 0.5)])
    con.executemany("INSERT INTO b.entry VALUES (?, ?, ?)", [
        ("zp:superior_closures", '[{"op": "within", "area_kind": "ecological_reserves"}]', "[]"),
        ("r4:x_wma", "[]", "[]"), ("r2:powell_lake", "[]", '["wbk:9"]')])
    con.executemany("INSERT INTO b.rule VALUES (?, ?, ?, ?, ?)", [
        ("zp:superior_closures", "r3", "full", None, "{}"),
        ("r4:x_wma", "r1", None, None, json.dumps({"extents": [{"op": "within", "area_id": WMA[0]}]})),
        ("r2:powell_lake", "r1", "full", None, "{}")])
    con.executemany("INSERT INTO b.ruleset VALUES (?, ?, ?, ?)", [
        (11, "zp:superior_closures", "r3", "reach"), (13, "zp:superior_closures", "r3", "reach"),
        (14, "r2:powell_lake", "r1", "trib"), (15, "r4:x_wma", "r1", "reach")])
    return con


def _facts(con=None):
    con = con or _world()
    rows, areas = F.part_place_rows(con, "b")
    return {(o, p): json.loads(j) for o, p, j in rows}, areas, rows, con


def test_every_part_has_its_shape_and_a_side_part_counts_its_channels():
    f, *_ = _facts()
    assert {k: v["shape"] for k, v in f.items()} == {
        (1, 0): "stem", (1, 1): "stem", (1, 2): "side", (1, 3): "outside", (1, 4): "tidal", (2, 0): "piece",
        (3, 0): "stem", (3, 1): "side", (4, 0): "stem", (5, 0): "stem"}
    assert f[(1, 2)]["ch"] == 2 and f[(3, 1)]["ch"] == 1 and f[(1, 1)]["ch"] == 0
    assert all(v["v"] == 1 for v in f.values())


def test_areas_whole_by_the_cut_or_share_part_only_where_the_rule_binds():
    f, *_ = _facts()
    # the reserve: whole by the cut (`part_area_held`), its Province closure by family binds; the MU group is no place
    assert f[(1, 1)]["areas"] == [{"a": RESERVE[0], "in": "whole", "binds": "closes"}]
    # the WMA: whole by its measured share, its own rule (area_id) binds
    assert f[(1, 0)]["areas"] == [{"a": WMA[0], "in": "whole", "binds": "rules"}]
    # a lake (never cut) partly in the reserve that closes it: "part"; partly in a park whose rule does not bind: absent
    assert f[(2, 0)]["areas"] == [{"a": RESERVE[0], "in": "part", "binds": "closes"}]
    # no rule there: whole all the same, binds null
    assert f[(5, 0)]["areas"] == [{"a": NO_ACCESS[0], "in": "whole", "binds": None}]
    assert f[(1, 3)]["areas"] == []                         # outside B.C.: no rule set, no area


def test_a_closure_of_some_hours_is_a_rule_of_the_area_and_never_closes_it():
    """(T1722) "Closed: <area>" stood over a creek open by day. MUTATION: drop the `when` test in `_set_binds` -> "closes"."""
    con, night = _world(), json.dumps({"hours": [{"from": "sunset", "to": "sunrise"}]})
    con.execute("UPDATE b.rule SET closure_grade = 'full', when_ = ? WHERE entry_id = 'r4:x_wma'", (night,))
    assert _facts(con)[0][(1, 0)]["areas"] == [{"a": WMA[0], "in": "whole", "binds": "rules"}]
    con.execute("UPDATE b.rule SET when_ = NULL WHERE entry_id = 'r4:x_wma'")
    assert _facts(con)[0][(1, 0)]["areas"] == [{"a": WMA[0], "in": "whole", "binds": "closes"}]


def test_a_closure_with_dates_gives_the_area_rules_it_does_not_close_it():
    """(T1753) Wood River in Hamber Park: "No Fishing within Hamber Provincial Park, Sept 1-Nov 30". The tag said "Closed:
    Hamber Park" on July 18, over "Open". With dates the area has rules; with none it closes."""
    con = _world()
    con.execute("UPDATE b.rule SET closure_grade = 'full' WHERE entry_id = 'r4:x_wma'")
    assert _facts(con)[0][(1, 0)]["areas"] == [{"a": WMA[0], "in": "whole", "binds": "closes"}]
    con.execute("UPDATE b.rule SET when_ = ? WHERE entry_id = 'r4:x_wma'", (json.dumps(
        {"dates": [{"from_month": 9, "from_day": 1, "to_month": 11, "to_day": 30}]}),))
    assert _facts(con)[0][(1, 0)]["areas"] == [{"a": WMA[0], "in": "whole", "binds": "rules"}]


def test_why_side_parts_say_their_reason_and_stem_parts_only_inside_from_a_boundary():
    f, *_ = _facts()
    assert f[(1, 2)]["why"] == [{"kind": "area", "a": RESERVE[0]}]
    assert f[(3, 1)]["why"] == [{"kind": "drains", "w": "wbk:9"}]      # Powell Lake's row, by the tributary walk
    # design rule 4: wholly inside, the rule binds, an end is its boundary -> "Inside <short>"; no-access land too
    assert f[(1, 1)]["why"] == [{"kind": "area", "a": RESERVE[0]}]
    assert f[(5, 0)]["why"] == [{"kind": "area", "a": NO_ACCESS[0]}]
    # inside the WMA whose rule binds, but neither end is its boundary: no reason
    assert f[(1, 0)]["why"] == []
    assert f[(1, 3)]["why"] == [{"kind": "outside"}] and f[(1, 4)]["why"] == [{"kind": "tidal"}]
    assert f[(4, 0)]["why"] == []                          # a water of side sections alone has no host


def test_an_end_on_a_region_line_carries_its_region():
    f, *_ = _facts()
    assert f[(1, 1)]["rb"] == {"lo": None, "hi": "7A"}
    assert f[(1, 0)]["rb"] == {"lo": None, "hi": None}
    assert F.region_of_token("region:5|7A@km3.2") == "5|7A" and F.region_of_token("mouth") is None


def test_display_areas_name_every_area_used_from_the_one_words_table():
    _f, areas, *_ = _facts()
    assert areas == {
        NO_ACCESS[0]: {"kind": "no_access", "long": "Range", "short": "Range"},
        RESERVE[0]: {"kind": "eco_reserve", "long": "Skeena River Ecological Reserve",
                     "short": "Skeena River Eco Reserve"},
        WMA[0]: {"kind": "wma", "long": "X Wildlife Management Area", "short": "X WMA"}}
    from pipeline.deliver.answers.display.part import area_place_words
    assert area_place_words("Glacier National Park of Canada") == {"long": "Glacier National Park of Canada",
                                                                  "short": "Glacier National Park"}


def test_a_bundle_without_the_place_tables_is_refused():
    con = _world()
    con.execute("DROP TABLE b.part_area")
    with pytest.raises(F.PlaceFactError, match="part_area"):
        F.part_place_rows(con, "b")


def test_write_part_place_writes_the_table_and_the_static():
    con = _world()
    assert F.write_part_place(con, "b") == 10
    assert con.execute("SELECT count(*) FROM part_place").fetchone()[0] == 10
    areas = json.loads(con.execute("SELECT j FROM static WHERE k = 'display.areas'").fetchone()[0])
    assert set(areas) == {RESERVE[0], WMA[0], NO_ACCESS[0]}


# ---- the checks: each fails by name ---------------------------------------------------------------------------------

def _bad(mutate):
    f, areas, rows, con = _facts()
    rows = [(o, p, json.dumps(mutate((o, p), json.loads(j)))) for o, p, j in rows]
    return F.check_part_place(con, [r for r in rows if r[2] != "null"], areas)


def test_the_checks_pass_on_good_facts():
    f, areas, rows, con = _facts()
    assert F.check_part_place(con, rows, areas) == []


# mutation: drop the `want - got` line in check_part_place and a missing part is not caught -> this test fails
def test_check_no_row():
    assert any(b.startswith("no_row: item 1 part 0") for b in _bad(lambda k, v: None if k == (1, 0) else v))


# mutation: drop the shape test in check_part_place -> this test fails
def test_check_no_shape():
    assert any(b.startswith("no_shape: item 2 part 0") for b in _bad(lambda k, v: {**v, "shape": None} if k == (2, 0)
                                                                      else v))


# mutation: drop the `areas` membership test in check_part_place -> this test fails
def test_check_area_unknown():
    out = _bad(lambda k, v: {**v, "areas": [{"a": "area:park:nowhere", "in": "whole", "binds": None}]}
               if k == (1, 0) else v)
    assert any(b.startswith("area_unknown: item 1 part 0") for b in out)


# mutation: drop the `ch >= 1` test in check_part_place -> this test fails
def test_check_side_channels():
    assert any(b.startswith("side_channels: item 1 part 2") for b in _bad(lambda k, v: {**v, "ch": 0}
                                                                          if k == (1, 2) else v))


# (owner 2026-12-08: "side_why = warn, the build goes on") mutation: drop the empty-`why` test in side_why_warnings
# -> the first test fails; put side_why back among check_part_place's stops -> the second and third fail
def test_side_why_is_a_warning_listing_the_parts():
    f, areas, rows, con = _facts()
    rows = [(o, p, json.dumps({**json.loads(j), "why": []}) if (o, p) == (3, 1) else j) for o, p, j in rows]
    assert F.side_why_warnings(rows) == [
        "side_why: item 3 part 1 is a side part with no nameable reason (fold it, T1240)"]
    assert F.check_part_place(con, rows, areas) == []


def test_a_side_part_with_no_reason_warns_and_the_write_goes_on(capsys):
    con = _world()
    con.execute("DELETE FROM b.ruleset WHERE set_id = 14")       # Theodosia's channel loses its reason
    assert F.write_part_place(con, "b") > 0
    out = capsys.readouterr().out
    assert "WARNING (T1191, T1240): 1 side part(s) with no nameable reason; the build goes on:" in out
    assert "side_why: item 3 part 1" in out
    assert con.execute("SELECT COUNT(*) FROM part_place").fetchone()[0] > 0


def test_a_failed_check_stops_the_write_by_name(monkeypatch):
    con = _world()
    real = F.part_place_rows
    monkeypatch.setattr(F, "part_place_rows", lambda c, b="b": (lambda r: ([x for x in r[0] if (x[0], x[1]) != (1, 0)], r[1]))(real(c, b)))
    with pytest.raises(F.PlaceFactError, match="no_row: item 1 part 0"):
        F.write_part_place(con, "b")


# ---- item_place (T1425) ---------------------------------------------------------------------------------------------

def _core() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    con.executescript("""
        CREATE TABLE item (ord INTEGER PRIMARY KEY, item_id TEXT, name TEXT, pieces INTEGER);
        ATTACH ':memory:' AS b;
        CREATE TABLE b.part_geo (ord INTEGER, part_ix INTEGER, mid_sid INTEGER, mid_lon REAL, mid_lat REAL,
                                 w REAL, s REAL, e REAL, n REAL);
    """)
    con.executemany("INSERT INTO item VALUES (?, ?, ?, ?)", [
        (1, "gnis:1", "Moose Lake", 1), (2, "gnis:2", "moose  LAKE", 1), (3, "gnis:3", "Fish Lake", 1),
        (4, "gnis:4", "Moose Lake", 0)])                       # no pieces: not a search water
    con.executemany("INSERT INTO b.part_geo VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
        (1, 0, 1, -120.1234564, 50.0, -120.2, 49.9, -120.0, 50.1),
        (2, 0, 2, -121.0, 51.0, -121.5, 50.5, -120.5, 51.5),   # far from its box's middle
        (2, 1, 3, -121.01, 51.01, None, None, None, None),     # no box: counts as its mid; nearest the middle
        (3, 0, 4, -122.0, 52.0, None, None, None, None)])
    return con


def test_item_place_only_for_shared_names_at_the_apps_point():
    con = _core()
    rows = dict(F.item_place_rows(con, "b"))
    assert set(rows) == {1, 2}                              # "Moose Lake" twice (case and spaces aside); Fish Lake once
    assert json.loads(rows[1]) == {"v": 1, "pt": [-120.123456, 50.0]}   # microdegrees, as the release's geo
    assert json.loads(rows[2])["pt"] == [-121.0, 51.0]
    assert F.write_item_place(con, "b") == 2


# MUTATION: casefold and collapse spaces only (the old key) -> the accent and apostrophe pairs are two names.
def test_same_name_key_is_the_apps_search_key():
    assert F.same_name_key("Trépanier  Creek") == F.same_name_key("Trepanier Creek") == "trepanier creek"
    assert F.same_name_key("O\u2019Brien Lake") == F.same_name_key("O'Brien Lake") == F.same_name_key("OBrien lake")


def test_point_of_geo_rows_is_the_mid_nearest_the_box_middle_first_on_a_tie():
    rows = [(-121_000_000, 51_000_000, -121_500_000, 50_500_000, -120_500_000, 51_500_000),
            (-121_010_000, 51_010_000, None, None, None, None)]
    assert F.point_of_geo_rows(rows) == (-121.0, 51.0)
    tie = [(1_000_000, 0, 0, -1_000_000, 2_000_000, 1_000_000), (1_000_000, 0, None, None, None, None)]
    assert F.point_of_geo_rows(tie) == (1.0, 0.0)
    assert F.point_of_geo_rows([(0, 0, None, None, None, None)]) is None


# mutation: drop the shared-name test in check_item_place -> this test fails
def test_check_item_place_missing():
    con = _core()
    assert any(b.startswith("item_place_missing: gnis:2") for b in F.check_item_place(con, [(1, "{}")]))
    with pytest.raises(F.PlaceFactError, match="item_place_missing: gnis:1"):
        con.execute("DELETE FROM b.part_geo WHERE ord = 1")
        F.write_item_place(con, "b")


# ---- the bundle: area_place, part_area ------------------------------------------------------------------------------

def _catalog(tmp_path, areas):
    import geopandas as gpd
    gpd.GeoDataFrame({"area_id": [a[0] for a in areas], "name": [a[1] for a in areas], "kind": [a[2] for a in areas],
                      "cut": [bool(a[3]) for a in areas]}, geometry=[a[4] for a in areas],
                     crs="EPSG:3005").to_file(tmp_path / "area_catalog.gpkg", layer="areas")


def test_part_area_measures_membership_places_and_a_lakes_cut_places(tmp_path):
    from shapely.geometry import LineString, box
    from pipeline.deliver.bundle import side_channels as SC
    _catalog(tmp_path, [(*PARK, box(0, 0, 50, 100)), (*RESERVE, box(0, 0, 100, 100)),
                        ("area:region:r5", "Region 5", "region", 1, box(0, 0, 100, 100)),
                        ("area:indigenous_land:x", "X 1", "indigenous_land", 0, box(0, 0, 100, 100))])
    db = sqlite3.connect(":memory:")
    db.executescript("""
        CREATE TABLE item (ord INTEGER, kind TEXT);
        CREATE TABLE part (ord INTEGER, part_ix INTEGER, key_ix INTEGER);
        CREATE TABLE part_section (ord INTEGER, sid INTEGER, part_ix INTEGER);
        INSERT INTO item VALUES (1, 'stream'), (2, 'lake');
        INSERT INTO part VALUES (1, 0, 1), (2, 0, 1), (1, 1, NULL);
        INSERT INTO part_section VALUES (1, 1, 0), (2, 2, 0), (1, 3, 1);
    """)
    geo = {1: LineString([(10, 10), (90, 10)]), 2: box(40, 40, 140, 60), 3: LineString([(0, 0), (1, 1)])}
    assert [r[0] for r in SC.area_place_rows(tmp_path)] == [RESERVE[0], PARK[0]]   # places only, by id
    assert SC.part_area_rows(db, geo, tmp_path) == [
        (1, 0, PARK[0], 0.5),                 # a stream: membership places only (its cut areas: part_area_held)
        (2, 0, PARK[0], 0.1), (2, 0, RESERVE[0], 0.6)]    # a lake: the reserve too, by area


# ---- what a 0.11.x app reads ----------------------------------------------------------------------------------------

def test_no_format_moves_so_every_0_11_app_still_reads_the_release():
    """ADDITIVE: the formats a release built from this code writes are read by the newest recorded 0.11 app, as before."""
    from pipeline.deliver.release import app_gate
    from pipeline.deliver.release.build import built_formats
    apps = app_gate.table()
    v011 = max((v for v in apps if v.startswith("0.11.")), key=app_gate.ver)
    m = {"files": {n: {"format": f} for n, f in built_formats().items()}}
    need = app_gate.needs(m, apps)
    # T1446 (batch 4) raised tile-keys/1 to 0.12.0 on purpose (keyed tiles, MUST_KNOW): not a T1191 format move.
    raised_elsewhere = {"tile-keys/1"}
    need = {k: v for k, v in need.items() if k not in raised_elsewhere}
    assert all(v is not None and app_gate.ver(v) <= app_gate.ver(v011) for v in need.values()), need


def _repack(rel: Path, src: Path, m: dict, name: str, sqls: list[str]) -> None:
    """Run `sqls` on file `name` of the release `rel` (a copy of `src`, manifest `m`) and write it back, stamped."""
    f = m["files"][name]
    path = rel.parent / f["url"].replace(src.name, rel.name)
    raw = rel / "raw.sqlite"
    raw.write_bytes(gzip.decompress(path.read_bytes()))
    c = sqlite3.connect(raw)
    for sql in sqls:
        c.execute(sql)
    c.commit()
    c.close()
    b = raw.read_bytes()
    raw.unlink()
    path.write_bytes(gzip.compress(b, 9, mtime=0))
    f.update({"sha256": hashlib.sha256(b).hexdigest(), "bytes": len(b)})


def _without_facts(src: Path, dst: Path) -> Path:
    """A copy of the release `src` as a build before the facts wrote it: the fixture is cut from a release whose water
    file carries them (T1606), so they are taken out. Its core is cut without `item_place`."""
    shutil.copytree(src, dst)
    m = json.loads((dst / "manifest.json").read_text())
    _repack(dst, src, m, "water", ["DROP TABLE part_place", "DELETE FROM static WHERE k = 'display.areas'"])
    (dst / "manifest.json").write_text(json.dumps(m))
    return dst


def _with_facts(src: Path, dst: Path) -> Path:
    """A copy of the release `src` whose water file carries a `part_place` table and the `display.areas` static, and
    whose core carries `item_place`: what this code adds to a release."""
    shutil.copytree(src, dst)
    m = json.loads((dst / "manifest.json").read_text())
    for name, add in (("water", ["CREATE TABLE part_place (item_ord INTEGER, part_ix INTEGER, j TEXT)",
                                 "INSERT INTO part_place VALUES (1, 0, '{\"v\":1}')",
                                 "INSERT INTO static (k, j) VALUES ('display.areas', CAST('{}' AS BLOB))"]),
                      ("core", ["CREATE TABLE item_place (item_ord INTEGER PRIMARY KEY, j TEXT)"])):
        _repack(dst, src, m, name, add)
    (dst / "manifest.json").write_text(json.dumps(m))
    return dst


def _tables(rel: Path, name: str, tmp: Path) -> dict:
    m = json.loads((rel / "manifest.json").read_text())
    p = tmp / f"{rel.name}-{name}.sqlite"
    p.write_bytes(gzip.decompress((rel.parent / m["files"][name]["url"]).read_bytes()))
    c = sqlite3.connect(p)
    try:
        return {t: c.execute(f"SELECT * FROM {t} ORDER BY 1").fetchall()
                for (t,) in c.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    finally:
        c.close()


# the trout fixture's one release, found by its folder (a pinned id goes stale when the fixture is re-cut: test_test_anchors)
_FIXTURES = sorted((REPO / "app/fixtures/trout/regs-release").glob("r-*"))
assert len(_FIXTURES) == 1, _FIXTURES
FIXTURE = _FIXTURES[0]


def test_a_release_with_the_facts_is_the_old_release_plus_the_added_tables(tmp_path):
    """Every table an old app reads holds the same rows; the only differences are the added table and static row."""
    old = _without_facts(FIXTURE, tmp_path / "old" / FIXTURE.name)
    new = _with_facts(old, tmp_path / "rel" / FIXTURE.name)
    for name in ("water", "core"):
        a, b = _tables(old, name, tmp_path), _tables(new, name, tmp_path / "rel")
        added = set(b) - set(a)
        assert added == ({"part_place"} if name == "water" else {"item_place"})
        for t in a:
            got = [r for r in b[t] if not (t == "static" and r[0] == F.AREAS_STATIC)]
            assert got == a[t], f"{name}.{t} moved"


def test_the_reassembled_store_is_the_same_store_with_the_facts(tmp_path):
    """The regs store put back from the release (`store.release.province_store`) is the store as built: the
    `display.areas` static is the release's, never the store's."""
    from pipeline.deliver.store.common import store_digest
    from pipeline.deliver.store.release import province_store
    old = _without_facts(FIXTURE, tmp_path / "old" / FIXTURE.name)
    new = _with_facts(old, tmp_path / "rel" / FIXTURE.name)
    a, b = province_store(old, verify=False), province_store(new, verify=False)
    try:
        assert store_digest(a.con) == store_digest(b.con)
    finally:
        a.close()
        b.close()


# mutation: without the DELETE of `AREAS_STATIC` in province_store the reassembled store gains a static row -> fails
def test_mutation_keeping_the_static_moves_the_reassembled_store(tmp_path, monkeypatch):
    from pipeline.deliver.store.common import store_digest
    from pipeline.deliver.store.release import province_store
    old = _without_facts(FIXTURE, tmp_path / "old" / FIXTURE.name)
    new = _with_facts(old, tmp_path / "rel" / FIXTURE.name)
    monkeypatch.setattr(F, "AREAS_STATIC", "no.such.static")
    a, b = province_store(old, verify=False), province_store(new, verify=False)
    try:
        assert store_digest(a.con) != store_digest(b.con)
    finally:
        a.close()
        b.close()


# ---- a closed area inside another part (T1759) ----------------------------------------------------------------------

def _stem_fact(closes=None, binds="closes"):
    return {"shape": "stem", "areas": [{"a": closes, "in": "whole", "binds": binds}] if closes else [],
            "why": [{"kind": "area", "a": closes}] if closes else []}


def test_a_part_is_around_the_reserve_that_closes_a_piece_in_its_middle():
    """The Nimpkish River: "Davie River confluence → Source" runs on both sides of the reserve's 1.1 km."""
    er = "area:ecological_reserves:nimpkish_river_ecological_reserve"
    stem = {(1, 0): [(0, 69379)], (1, 1): [(69379, 87529), (88645, 117018)], (1, 2): [(87529, 88645)]}
    facts = [(1, 0, _stem_fact()), (1, 1, _stem_fact()), (1, 2, _stem_fact(er))]
    shut = {(1, 2)}
    assert F.areas_around(facts, stem, shut) == {(1, 1): [er]}
    # the reserve at the end of a part, not in its middle: the name does not run over it
    assert F.areas_around(facts, {**stem, (1, 1): [(69379, 87529)]}, shut) == {}
    # an area that only gives its own rules, and an open piece inside a closed area (the Beaverfoot), add no words
    assert F.areas_around(facts[:2] + [(1, 2, _stem_fact(er, "rules"))], stem, shut) == {}
    assert F.areas_around([(1, 1, _stem_fact(er)), (1, 2, _stem_fact())], stem, {(1, 1)}) == {}


def test_a_part_is_around_only_what_is_closed_all_year_while_it_is_open():
    er, stem = "area:parks:p", {(1, 1): [(0, 5), (8, 10)], (1, 2): [(5, 8)]}
    facts = [(1, 1, _stem_fact()), (1, 2, _stem_fact(er))]
    assert F.areas_around(facts, stem, {(1, 2)}) == {(1, 1): [er]}
    assert F.areas_around(facts, stem, set()) == {}                 # a park closed for some months only
    assert F.areas_around(facts, stem, {(1, 1), (1, 2)}) == {}      # the part itself is closed all year
    # both lie in the closed park: "Inside the park, except the park" is never said
    assert F.areas_around([(1, 1, _stem_fact(er)), facts[1]], stem, {(1, 2)}) == {}
