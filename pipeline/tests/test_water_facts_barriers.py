"""T1332: the barriers builder (`pipeline/atlas/water_facts/barriers.py`, `barriers_fwa.py`): the 100 m snap, km from
the mouth along the water, the falls merge (100 m on one line, the same name within 1 km, position / name / height by
source, OSM's share), dams (WRIS first, the 600 m rule), rapids, fishways, the reach classes. Unit tests on small built
inputs and one small built world end to end; the coverage of the real facts stage's sidecar near the measured counts
(SPEC.md) in the data test at the end."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest

from pipeline.atlas.water_facts import barriers as B
from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts import wrong_river as W
from pipeline.atlas.water_facts.barriers_fwa import Snapper, Stems
from pipeline.atlas.water_facts.base import Sources
from pipeline.atlas.water_facts.index import AtlasIndex
from pipeline.tests import under_test
from pipeline.tests.conftest import need

FACTS_HINT = "python -m pipeline build (the facts stage: python -m pipeline.atlas.water_facts)"


def _p(src, kind, pos, *, iid="gnis:1", blk=100, m=None, name=None, height=None, fid=None):
    f = B.Feature(src, fid or f"{src}{pos}", kind, name, height)
    return B.Placed(f, iid, blk, pos if m is None else m, float(pos))


# ---- small readings -------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("v, h", [("15", 15.0), ("15 m", 15.0), ("15m", 15.0), ("~8", 8.0), ("100 ft", 30.48),
                                  ("0", None), ("600", None), ("tall", None), ("", None), (None, None)])
def test_osm_height(v, h):
    assert B.osm_height(v) == (pytest.approx(h) if h is not None else None)


def test_km_and_metres_round_half_up():
    assert [B.q_km(m) for m in (0, 49.9, 50, 149.9, 150, 12345)] == [0, 0, 1, 1, 2, 123]
    assert [B.q_m(h) for h in (None, 0.2, 0.4, 0.5, 4.49, 12.5)] == [None, 1, 1, 1, 4, 13]     # a stated height: >= 1 m


def test_clusters_chain_within_100_m_on_one_line():
    ps = [_p("fiss", "falls", 0), _p("fwa", "falls", 90), _p("osm", "falls", 180), _p("fiss", "falls", 281),
          _p("fwa", "falls", 300, blk=200)]
    got = [[p.f.fid for p in c] for c in B.clusters(ps)]
    assert got == [["fiss0", "fwa90", "osm180"], ["fiss281"], ["fwa300"]]


# ---- falls ----------------------------------------------------------------------------------------------------------
def test_falls_merge_takes_position_fiss_name_fwa_height_fiss():
    rep = B.Counter()
    got = B.merge_falls([_p("fiss", "falls", 1000, height=7.0), _p("fwa", "falls", 1060, name="Big Falls"),
                         _p("osm", "falls", 1040, name="Big Fall", height=9.0)], rep)
    assert len(got) == 1
    f = got[0]
    assert (f.pos, f.name, f.height) == (1000.0, "Big Falls", 7.0)
    assert (f.pos_src, f.name_src, f.height_src) == ("fiss", "fwa", "fiss") and not f.leans_on_osm


def test_falls_leaning_on_osm():
    rep = B.Counter()
    a = B.merge_falls([_p("fiss", "falls", 1000), _p("osm", "falls", 1030, name="Osm Falls")], rep)[0]
    assert a.name == "Osm Falls" and a.name_src == "osm" and a.leans_on_osm
    b = B.merge_falls([_p("fwa", "falls", 1000, name="X Falls"), _p("osm", "falls", 1020, height=12.0)], rep)[0]
    assert b.pos_src == "fwa" and b.height_src == "osm" and b.leans_on_osm
    c = B.merge_falls([_p("osm", "falls", 5000, name="Lone Falls")], rep)[0]
    assert c.pos_src == "osm" and c.leans_on_osm


def test_the_same_name_within_1_km_on_one_stream_is_one_falls():
    rep = B.Counter()
    got = B.merge_falls([_p("fwa", "falls", 1000, name="Twin Falls"),
                         _p("fwa", "falls", 1900, blk=300, name="TWIN FALLS"),        # another line, 900 m on
                         _p("fiss", "falls", 1950, blk=300, height=20.0),
                         _p("fwa", "falls", 3100, name="Twin Falls"),                 # 2.1 km on: another falls
                         _p("fwa", "falls", 1500, iid="gnis:2", name="Twin Falls")], rep)
    assert [(f.iid, f.pos, f.height) for f in got] == [("gnis:1", 1000.0, 20.0), ("gnis:1", 3100.0, None),
                                                       ("gnis:2", 1500.0, None)]
    assert rep["falls: the same name twice within 1 km"] == 1


def test_an_unnamed_falls_near_a_named_one_is_that_falls():
    """Cascade Creek: an unnamed FISS falls of 30 m and OSM's "Cascade Falls" of 30 m, 150 m apart, are one falls."""
    rep = B.Counter()
    got = B.merge_falls([_p("fiss", "falls", 6150, height=30.0), _p("osm", "falls", 6000, name="Cascade Falls"),
                         _p("fiss", "falls", 6350, height=4.0),                        # 350 m: another one
                         _p("fiss", "falls", 6100, iid="gnis:2", height=8.0)], rep)    # another stream
    assert [(f.iid, f.pos, f.name, f.height) for f in got] == [
        ("gnis:1", 6150.0, "Cascade Falls", 30.0), ("gnis:1", 6350.0, None, 4.0), ("gnis:2", 6100.0, None, 8.0)]
    f = got[0]
    assert (f.pos_src, f.name_src, f.height_src) == ("fiss", "osm", "fiss") and f.leans_on_osm    # the name is OSM's
    assert rep["falls: an unnamed falls within 300 m of a named one"] == 1
    g = B.merge_falls([_p("fwa", "falls", 1000, name="Big Falls"), _p("fiss", "falls", 1250, height=12.0)], B.Counter())
    assert [(f.pos, f.height, f.leans_on_osm) for f in g] == [(1250.0, 12.0, False)]


def test_rapids_one_per_name_and_never_a_falls():
    m = lambda pos, name, iid="gnis:1": B.Merged(iid, float(pos), name, None, "fwa", "fwa", None)  # noqa: E731
    rep = B.Counter()
    r = B.same_name([m(21000, "Horseshoe Falls"), m(21400, "Horseshoe Falls"), m(21900, "HORSESHOE FALLS"),
                     m(23100, "Horseshoe Falls"), m(21500, "Other Rapids"), m(21000, "Horseshoe Falls", "gnis:2")],
                    rep, "rapids")
    assert [(x.iid, x.pos, x.name) for x in r] == [("gnis:1", 21000.0, "Horseshoe Falls"),
                                                  ("gnis:1", 21500.0, "Other Rapids"),
                                                  ("gnis:1", 23100.0, "Horseshoe Falls"),
                                                  ("gnis:2", 21000.0, "Horseshoe Falls")]
    falls = [m(21300, "Horseshoe Falls"), m(5000, "Other Rapids")]
    kept = B.not_a_falls(r, falls, rep)
    assert [(x.iid, x.pos, x.name) for x in kept] == [("gnis:1", 21500.0, "Other Rapids"),
                                                     ("gnis:1", 23100.0, "Horseshoe Falls"),
                                                     ("gnis:2", 21000.0, "Horseshoe Falls")]
    assert rep["rapids: the name of a falls within 1 km"] == 1 and rep["rapids: the same name twice within 1 km"] == 2


@pytest.mark.parametrize("name, said", [
    ("Pool, Falls of the", "Falls of the Pool"), ("Waves, Fall of the", "Fall of the Waves"), ("Drowned, Rapids of the", "Rapids of the Drowned"),
    ("Mushbowl, The", "The Mushbowl"), ("Emperor Falls", "Emperor Falls"), ("", None), (None, None),
])
def test_a_name_the_gazetteer_turned_round_is_said_the_right_way(name, said):
    assert B.fwa_name(name) == said


@pytest.mark.parametrize("kind, name, is_", [
    ("rapids", "Emperor Falls", "falls"), ("rapids", "Falls of the Pool", "falls"), ("falls", "Goat River Rapids", "rapids"),
    ("rapids", "Hell Rapids", "rapids"), ("rapids", "The Mushbowl", "rapids"), ("falls", "Moyie Falls", "falls"), ("falls", None, "falls"),
    ("rapids", "Falls Creek Rapids", "rapids"), ("rapids", "Falls Creek Canyon", "rapids"), ("rapids", "Fall of the Waves", "falls"), ("dam", "Stave Falls", "dam"),
])
def test_a_falls_or_rapids_is_what_its_name_says(kind, name, is_):
    assert B.fwa_kind(kind, name) == is_


def test_falls_shown_named_or_5_m():
    m = lambda n, h: B.Merged("i", 0.0, n, h, "fiss", None, None)  # noqa: E731
    assert B.shown(m("A Falls", None)) and B.shown(m(None, 5.0)) and not B.shown(m(None, 4.9)) \
        and not B.shown(m(None, None))


# ---- dams -----------------------------------------------------------------------------------------------------------
def test_wris_first_and_the_600_m_rule():
    rep = B.Counter()
    got = B.merge_dams([
        _p("wris", "dam", 1000, name="Main Dam", height=30.0), _p("fiss", "dam", 1050, height=12.0),  # one: WRIS
        _p("fiss", "dam", 1500),                                       # unnamed, 500 m from WRIS: that dam
        _p("fwa", "dam", 1550, name="Old Weir"),                       # names it; FISS places it
        _p("fiss", "dam", 1700, blk=300),                              # unnamed, 700 m: kept
        _p("fiss", "dam", 1400, iid="gnis:2"),                         # another stream: kept
    ], rep)
    assert sorted((d.iid, d.pos, d.name, d.height) for d in got) == [
        ("gnis:1", 1000.0, "Main Dam", 30.0), ("gnis:1", 1500.0, "Old Weir", None),
        ("gnis:1", 1700.0, None, None), ("gnis:2", 1400.0, None, None)]
    assert rep["dams: an unnamed dam within 600 m of a WRIS dam"] == 0       # 1500 joined the named cluster


def test_an_unnamed_dam_near_wris_is_dropped():
    rep = B.Counter()
    got = B.merge_dams([_p("wris", "dam", 1000, name="Main Dam"), _p("fiss", "dam", 1599)], rep)
    assert [d.pos for d in got] == [1000.0]
    assert rep["dams: an unnamed dam within 600 m of a WRIS dam"] == 1
    got = B.merge_dams([_p("wris", "dam", 1000, name="Main Dam"), _p("fiss", "dam", 1601)], B.Counter())
    assert [d.pos for d in got] == [1000.0, 1601.0]


def test_rows_sorted_none_last_and_one_row_per_key():
    rep = B.Counter()
    ms = [B.Merged("b", 1000.0, None, 3.0, "fiss", None, "fiss"), B.Merged("b", 1020.0, None, 8.0, "fiss", None, "fiss"),
          B.Merged("b", 1000.0, "Z Falls", None, "fwa", "fwa", None), B.Merged("a", 5.0, None, None, "fwa", None, None)]
    assert B.rows(ms, True, rep, "falls") == [("a", 0, None, None), ("b", 10, "Z Falls", None), ("b", 10, None, 8)]
    assert rep["falls: two at one km with one name"] == 1


# ---- reach ----------------------------------------------------------------------------------------------------------
def _seg(lo, hi, sal, st=None):
    return (float(lo), float(hi), sal, st)


def test_reach_classes():
    spans = {100: [(0.0, 1000.0)]}
    rc = lambda segs, fish="salmon": B.reach_class(spans, {100: segs}, fish, 100)  # noqa: E731
    assert rc([_seg(0, 1000, "INFERRED")]) == B.Reach("whole", None)
    assert rc([_seg(0, 960, "OBSERVED"), _seg(960, 1000, "NATURAL_BARRIER")]).cls == "whole"     # 96 %
    assert rc([_seg(0, 940, "OBSERVED"), _seg(940, 1000, "NATURAL_BARRIER")]) == B.Reach("lower", 940.0)
    assert rc([_seg(0, 1000, "NATURAL_BARRIER")]) == B.Reach("none", None)
    assert rc([_seg(0, 400, "INFERRED"), _seg(400, 1000, None)]) == B.Reach(None, None)   # 40 % modelled
    assert rc([_seg(0, 600, "INFERRED"), _seg(600, 1000, None)]).cls == "whole"                 # 60 %, all access
    assert rc([_seg(0, 1000, "INFERRED", "NATURAL_BARRIER")], "steelhead").cls == "none"
    assert rc([]) == B.Reach(None, None)


def test_reach_limit_on_the_main_stem():
    spans = {100: [(0.0, 2000.0)], 300: [(0.0, None)]}
    segs = {100: [_seg(0, 1200, "INFERRED"), _seg(1200, 2000, "NATURAL_BARRIER")],
            300: [_seg(0, 900, "INFERRED"), _seg(900, 3000, "NATURAL_BARRIER")]}
    assert B.reach_class(spans, segs, "salmon", 100) == B.Reach("lower", 1200.0)
    # the accessible part only on another line: lower, no top on the main stem
    segs = {100: [_seg(0, 2000, "NATURAL_BARRIER")], 300: [_seg(0, 3000, "INFERRED")]}
    assert B.reach_class(spans, segs, "salmon", 100) == B.Reach("lower", None)


def test_a_dam_below_the_limit():
    """Capilano: the model's limit at 32.5 km, Cleveland Dam at 6.1 km (the model counts natural barriers only)."""
    assert B.dam_below("lower", 325, [61]) == 1
    assert B.dam_below("lower", 61, [61]) == 1 and B.dam_below("lower", 60, [61]) == 0
    assert B.dam_below("lower", 325, []) == 0
    assert B.dam_below("whole", None, [900]) == 1 and B.dam_below("whole", None, []) == 0   # the limit is the top
    assert B.dam_below("lower", None, [1]) is None                     # a limit off the main stem: no km to compare
    assert B.dam_below("none", None, [1]) is None and B.dam_below(None, None, [1]) is None


# ---- the network: snap, km from the mouth ---------------------------------------------------------------------------
def _streams_gpkg(path, lines):
    """lines: [(blk, drm, coords, magnitude, watershed_key[, waterbody_key])] -> a gpkg `streams` layer (EPSG:3005,
    with its R-tree)."""
    import geopandas as gpd
    from shapely.geometry import LineString
    recs = []
    for k, (blk, drm, coords, mag, ws, *wbk) in enumerate(lines):
        g = LineString(coords)
        recs.append({"LINEAR_FEATURE_ID": k + 1, "BLUE_LINE_KEY": blk, "DOWNSTREAM_ROUTE_MEASURE": float(drm),
                     "LENGTH_METRE": g.length, "EDGE_TYPE": 1000, "STREAM_ORDER": 3, "STREAM_MAGNITUDE": mag,
                     "WATERBODY_KEY": wbk[0] if wbk else None, "WATERSHED_KEY": ws, "geometry": g})
    gpd.GeoDataFrame(recs, crs=3005).to_file(path, layer="streams", driver="GPKG", engine="pyogrio")
    return path


#: a river (line 100, west to east from x=0), a side line 300 leaving it at x=2000 and running north, an unnamed
#: line 400 joining it at x=3000 from the south (no water owns it); the river runs through lake 55 from 3200 to 3400,
#: and Trib Creek (line 500) flows into the lake from the north, its first 100 m inside it
NETWORK = [(100, 0, [(0, 0), (2000, 0)], 20, 100), (100, 2000, [(2000, 0), (3200, 0)], 15, 100),
           (100, 3200, [(3200, 0), (3400, 0)], 15, 100, 55), (100, 3400, [(3400, 0), (5000, 0)], 15, 100),
           (300, 0, [(2000, 0), (2000, 1500)], 3, 300), (400, 0, [(3000, -10), (3000, -900)], 1, 400),
           (500, 0, [(3300, 0), (3300, 100)], 1, 500, 55), (500, 100, [(3300, 100), (3300, 800)], 1, 500)]


def _ix(tmp_path, items, handles):
    a = tmp_path / "atlas"
    a.mkdir(exist_ok=True)
    (a / "registry.json").write_text(json.dumps({"items": items}))
    (a / "section_handles.txt").write_text("\n".join(handles) + "\n")
    return AtlasIndex(a)


RIVER = [{"id": "gnis:1", "name": "Big River", "kind": "stream", "section_ids": ["100:500", "300:0"]},
         {"id": "gnis:9", "name": "Below", "kind": "stream", "section_ids": ["100:0"]},
         {"id": "wbk:55", "name": "Mid Lake", "kind": "lake", "section_ids": ["lake:55"], "ref_ids": ["wbk:55"]},
         {"id": "gnis:5", "name": "Trib Creek", "kind": "stream", "section_ids": ["500:100"]}]
HANDLES = ["100:0", "100:500", "300:0", "500:100"]


def test_snap_within_100_m(tmp_path):
    s = Snapper(_streams_gpkg(tmp_path / "fwa.gpkg", NETWORK), "streams")
    try:
        a = s.nearest(1234.0, 60.0)
        assert a.blk == 100 and a.measure == pytest.approx(1234.0) and a.distance == pytest.approx(60.0)
        assert s.nearest(1234.0, 100.5) is None                                  # 100.5 m off: on no line
        assert s.nearest(2010.0, 800.0).blk == 300                               # nearer the side line
        assert s.nearest(2010.0, 800.0, blks=[100]) is None
        assert s.mouths([300, 400]) == {300: (2000.0, 0.0), 400: (3000.0, -10.0)}
    finally:
        s.close()


def test_lake_parts_of_a_line():
    from pipeline.atlas.water_facts.streams_lines import Line
    seg = lambda drm, ln, wbk: Line(100, None, drm, ln, 1000, 3, 5, wbk, 100, None, None)  # noqa: E731
    lp = B.LakeParts({100: [seg(0, 500, None), seg(500, 200, 55), seg(700, 300, 66)]}, [55])
    assert [lp(100, m) for m in (499.9, 500, 650, 699.9, 700, 800)] == [False, True, True, True, False, False]
    assert not lp(200, 600)


def test_a_lakes_outflows():
    from pipeline.atlas.water_facts.streams_lines import Line
    seg = lambda blk, drm, ln, wbk: Line(blk, None, drm, ln, 1000, 3, 5, wbk, blk, None, None)  # noqa: E731
    lp = B.LakeParts({100: [seg(100, 0, 500, None), seg(100, 500, 200, 55), seg(100, 700, 100, 55),
                            seg(100, 800, 300, 66), seg(100, 1100, 50, None)],
                      200: [seg(200, 0, 100, 55), seg(200, 100, 900, None)]}, [55, 66])
    # lake 55 leaves at 500; lake 66, upstream of it on the line, leaves straight into it at 800; inflow 200: none
    assert lp.outlets() == [(100, 500.0), (100, 800.0)]


def test_km_from_the_mouth_along_the_water(tmp_path):
    ix = _ix(tmp_path, RIVER, HANDLES)
    s = Snapper(_streams_gpkg(tmp_path / "fwa.gpkg", NETWORK), "streams")
    try:
        st = Stems(ix.stream_spans_by_item, {"gnis:1": (100, 500.0)}, s)
        st.prepare([("gnis:1", 300)])
        assert st.from_mouth("gnis:1", 100, 1500.0) == (1000.0, "")
        assert st.from_mouth("gnis:1", 300, 700.0) == (pytest.approx(2200.0), "")   # joins at 2000: 1500 + 700
        assert st.from_mouth("gnis:2", 100, 1500.0)[0] is None
    finally:
        s.close()


# ---- one small world, end to end ------------------------------------------------------------------------------------
@pytest.fixture
def no_wrong_rivers(monkeypatch):
    """The small world holds none of the Province's points `wrong_river.ROWS` names, which a build refuses."""
    monkeypatch.setattr(W, "ROWS", ())


def _world(tmp_path):
    import geopandas as gpd
    from shapely.geometry import LineString, Point
    ix = _ix(tmp_path, RIVER, HANDLES)
    fwa = _streams_gpkg(tmp_path / "fwa.gpkg", NETWORK)
    ob = tmp_path / "obstacles.gpkg"
    gpd.GeoDataFrame([
        {"FISH_OBSTACLE_POINT_ID": 1, "OBSTACLE_NAME": "Falls", "HEIGHT": 12.0, "SURVEY_DATE": "1995-01-01",
         "geometry": Point(1500, 30)},
        {"FISH_OBSTACLE_POINT_ID": 2, "OBSTACLE_NAME": "Falls", "HEIGHT": 2.0, "SURVEY_DATE": "1995-01-01",
         "geometry": Point(4000, 20)},                                           # unnamed, 2 m: not shown
        {"FISH_OBSTACLE_POINT_ID": 3, "OBSTACLE_NAME": "Dam", "HEIGHT": None, "SURVEY_DATE": None,
         "geometry": Point(4300, 0)},                                            # 300 m from WRIS: dropped
        {"FISH_OBSTACLE_POINT_ID": 4, "OBSTACLE_NAME": "Beaver Dam", "HEIGHT": None, "SURVEY_DATE": None,
         "geometry": Point(1000, 0)},                                            # not an obstacle kept
        {"FISH_OBSTACLE_POINT_ID": 5, "OBSTACLE_NAME": "Falls", "HEIGHT": 6.0, "SURVEY_DATE": None,
         "geometry": Point(3000, -500)},                                         # on line 400: no water
        {"FISH_OBSTACLE_POINT_ID": 6, "OBSTACLE_NAME": "Falls", "HEIGHT": 9.0, "SURVEY_DATE": None,
         "geometry": Point(3250, 10)},                                           # in the lake on the river's line
    ], crs=3005).to_file(ob, layer="fiss_obstacles", driver="GPKG", engine="pyogrio")
    gpd.GeoDataFrame([
        {"WRIS_DP_SYSID": 1, "DAM_FILE_NUMBER": "D1", "DAM_NAME": "Big Dam", "DAM_HEIGHT": 25.0,
         "DAM_OPERATION_CODE": "Active", "DAM_FUNCTION": "Main", "COMMISSIONED_YEAR": 1960.0,
         "geometry": LineString([(4600, -50), (4600, 50)])},
        {"WRIS_DP_SYSID": 2, "DAM_FILE_NUMBER": "D2", "DAM_NAME": "Saddle", "DAM_HEIGHT": 5.0,
         "DAM_OPERATION_CODE": "Active", "DAM_FUNCTION": "Saddle", "COMMISSIONED_YEAR": 1960.0,
         "geometry": LineString([(4800, -50), (4800, 50)])},
        # its crest in the lake, beside the inflow's line: the dam of the river leaving the lake, at the outflow
        {"WRIS_DP_SYSID": 3, "DAM_FILE_NUMBER": "D3", "DAM_NAME": "Lake Dam", "DAM_HEIGHT": 0.3,
         "DAM_OPERATION_CODE": "Active", "DAM_FUNCTION": "Main", "COMMISSIONED_YEAR": 1960.0,
         "geometry": LineString([(3300, 40), (3310, 40)])},
        # no line within 100 m of its crest; the lake's outflow 180 m from it
        {"WRIS_DP_SYSID": 4, "DAM_FILE_NUMBER": "D4", "DAM_NAME": "Far Dam", "DAM_HEIGHT": None,
         "DAM_OPERATION_CODE": "Active", "DAM_FUNCTION": "Main", "COMMISSIONED_YEAR": 1960.0,
         "geometry": LineString([(3100, 180), (3200, 180)])},
    ], crs=3005).to_file(ob, layer="dams", driver="GPKG", engine="pyogrio")
    obs = tmp_path / "obstructions.gpkg"
    gpd.GeoDataFrame([
        {"OBSTRUCTION_ID": 11, "OBSTRUCTION_TYPE": "Falls", "GNIS_NAME": "Big Falls", "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 1530.0, "geometry": Point(1530, 0)},
        {"OBSTRUCTION_ID": 12, "OBSTRUCTION_TYPE": "Rapids", "GNIS_NAME": "Hell Rapids", "BLUE_LINE_KEY": 300,
         "ROUTE_MEASURE": 400.0, "geometry": Point(2000, 400)},
        {"OBSTRUCTION_ID": 13, "OBSTRUCTION_TYPE": "Rapids", "GNIS_NAME": None, "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 2500.0, "geometry": Point(2500, 0)},
        {"OBSTRUCTION_ID": 14, "OBSTRUCTION_TYPE": "Sinkhole", "GNIS_NAME": None, "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 2600.0, "geometry": Point(2600, 0)},
        {"OBSTRUCTION_ID": 15, "OBSTRUCTION_TYPE": "Falls", "GNIS_NAME": "Low Falls", "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 200.0, "geometry": Point(200, 0)},                     # below the mouth: the water below
        {"OBSTRUCTION_ID": 16, "OBSTRUCTION_TYPE": "Rapids", "GNIS_NAME": "Big Falls", "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 1700.0, "geometry": Point(1700, 0)},                   # the falls' name 170 m on: the falls
        {"OBSTRUCTION_ID": 17, "OBSTRUCTION_TYPE": "Falls", "GNIS_NAME": "Far Falls", "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 9900.0, "geometry": Point(2700, 5)},                   # past the line's end: by its point
        {"OBSTRUCTION_ID": 18, "OBSTRUCTION_TYPE": "Falls", "GNIS_NAME": "Lost Falls", "BLUE_LINE_KEY": 100,
         "ROUTE_MEASURE": 9900.0, "geometry": Point(2700, 900)},                 # and its point is on no line: left out
    ], crs=3005).to_file(obs, layer="fwa_obstructions", driver="GPKG", engine="pyogrio")
    from pyproj import Transformer
    to_ll = Transformer.from_crs(3005, 4326, always_xy=True)
    lon, lat = to_ll.transform(3500, 10)
    osm = tmp_path / "osm.json"
    osm.write_text(json.dumps({"elements": [
        {"type": "node", "id": 7, "lat": lat, "lon": lon, "tags": {"waterway": "waterfall", "name": "Osm Falls"}},
        {"type": "node", "id": 8, "lat": lat, "lon": lon, "tags": {"leisure": "slipway"}}]}))
    to_83 = Transformer.from_crs(3005, 4617, always_xy=True)
    # 4,170 m along (km 42), clear of a 0.1 km edge: at 4650 (4,150 m, exactly half) CI's PROJ, which shifts NAD83 to
    # CSRS by a fraction of a metre where the Mac's ballpark does not, read it as km 41
    lon, lat = to_83.transform(4670, 5)
    cabd = tmp_path / "cabd.json"
    cabd.write_text(json.dumps({"crs": "EPSG:4617", "features": [
        {"geometry": {"type": "Point", "coordinates": [lon, lat]},
         "properties": {"cabd_id": "f1", "structure_name_en": "Big Dam Fishway"}}]}))
    model = tmp_path / "model.gpkg"
    con = sqlite3.connect(model)
    con.execute("create table model_access (fid integer primary key, blue_line_key, downstream_route_measure, "
                "upstream_route_measure, model_access_salmon, model_access_steelhead, dam_hydro_dnstr_ind)")
    con.executemany("insert into model_access values (?, ?, ?, ?, ?, ?, ?)", [
        (1, 100, 0, 1530, "OBSERVED", "INFERRED", 0), (2, 100, 1530, 5000, "NATURAL_BARRIER", "INFERRED", 0),
        (3, 300, 0, 1500, "NATURAL_BARRIER", "INFERRED", 0)])
    con.commit()
    con.close()
    return ix, Sources({"streams": fwa, "fiss_obstacles": ob, "dams": ob,
                        "fwa_obstructions": obs, "osm_access": osm, "cabd_fishways": cabd, "habitat_access": model})


def test_build_end_to_end(tmp_path, no_wrong_rivers):
    ix, src = _world(tmp_path)
    b = B.build(ix, src)
    t = b.tables
    # FISS 12 m at 1500 + the FWA name at 1530, on line 100 from the mouth at 500; Low Falls is the water below's
    assert t["falls"] == [("gnis:1", 10, "Big Falls", 12), ("gnis:1", 22, "Far Falls", None), ("gnis:9", 2, "Low Falls", None)]
    assert t["falls_osm"] == [("gnis:1", 30, "Osm Falls", None)]
    # the two lake dams at the outflow (3200 - 500, on the river leaving the lake, never on the inflow); 0.3 m is 1 m
    assert t["dams"] == [("gnis:1", 27, "Far Dam", None), ("gnis:1", 27, "Lake Dam", 1), ("gnis:1", 41, "Big Dam", 25)]
    assert t["rapids"] == [("gnis:1", 19, "Hell Rapids")]                  # side line: 1500 + 400
    assert t["fishways"] == [("gnis:1", 42, "Big Dam Fishway")]
    # salmon to the falls (1530 - 500 = 1.0 km); steelhead everywhere
    # salmon's limit (1.0 km) below every dam: 0; steelhead's whole stream holds the dams: 1
    assert t["reach"] == [("gnis:1", 2, 10, 0, 1, None, 1), ("gnis:9", 1, None, 0, 1, None, 0)]
    for name, rows in t.items():
        assert S.check_rows(S.TABLE[name], rows, ix.kind) == [], name
    r = b.report
    assert r["fiss falls: on a line no water owns there"] == 1 and r["fiss: not an obstacle the map keeps"] == 1
    assert r["fwa rapids: placed on a side line of its water"] == 1
    assert r["fiss falls: in a lake on its stream's line"] == 1
    # (T1939) typed "Rapids", named Big Falls, 170 m on: read as the falls it names, and one falls with it
    assert r["fwa: Rapids, by its name falls"] == 1 and "rapids: the name of a falls within 1 km" not in r
    assert r["fwa: Sinkhole"] == 1 and r["rapids: unnamed"] == 1 and r["wris: not a standing main dam"] == 1
    assert r["dams: an unnamed dam within 600 m of a WRIS dam"] == 1
    assert r["falls: not shown (unnamed, under 5 m or no height)"] == 1


def test_build_deterministic(tmp_path, no_wrong_rivers):
    ix, src = _world(tmp_path)
    a, b = B.build(ix, src), B.build(ix, src)
    assert a.tables == b.tables and json.dumps(a.report, sort_keys=True) == json.dumps(b.report, sort_keys=True)


def test_a_missing_source_raises(tmp_path, no_wrong_rivers):
    ix, src = _world(tmp_path)
    src.overrides["osm_access"] = tmp_path / "gone.json"
    with pytest.raises(FileNotFoundError, match="fetch_data.py --layers access_points"):
        B.build(ix, src)


# ---- points on a side creek, not the river (T1649) --------------------------------------------------------------------
def _row(kind, x, y):
    return W.WrongRiver("Big River", kind, x, y, "Side Creek", "sure")


def test_a_point_on_a_side_creek_is_left_out_of_the_facts(tmp_path, monkeypatch):
    ix, src = _world(tmp_path)
    monkeypatch.setattr(W, "ROWS", (_row("falls", 1500.4, 30.0),))
    b = B.build(ix, src)
    # the 12 m were the FISS point's; the FWA's own Big Falls stays, at its own place (1530 - 500)
    assert b.tables["falls"] == [("gnis:1", 10, "Big Falls", None), ("gnis:1", 22, "Far Falls", None),
                                 ("gnis:9", 2, "Low Falls", None)]
    assert b.report["fiss: on a side creek, not the river it was given to (T1649)"] == 1


def test_a_listed_point_the_source_no_longer_holds_stops_the_build(tmp_path, monkeypatch):
    ix, src = _world(tmp_path)
    monkeypatch.setattr(W, "ROWS", (_row("dam", 1500.0, 30.0),))             # a falls stands there, no dam
    with pytest.raises(ValueError, match=r"no FISS dam within 1 m of \(1500.0, 30.0\).*Big River.*Side Creek"):
        B.build(ix, src)


def test_only_the_listed_kind_at_the_listed_place_is_left_out():
    o = lambda t, x: {"type": t, "x": x, "y": 0.0}  # noqa: E731
    obs = [o("falls", 0.0), o("dam", 0.0), o("dam", 0.9), o("dam", 1.1)]
    assert W.leave_out(obs, (_row("dam", 0.0, 0.0),)) == [obs[0], obs[3]]
    assert W.leave_out(obs, ()) == obs


def test_the_list_is_the_checked_rows_and_the_fraser_dam():
    """Each point the check found on the wrong river and the app lists (T1649's table), at its place, and the Fraser's
    dam at km 11.2; nothing else."""
    import csv
    from pyproj import Transformer
    to = Transformer.from_crs(4326, 3005, always_xy=True)
    table = Path(__file__).resolve().parents[2] / "tickets/T1649-files/obstacles-on-wrong-stream.csv"
    with open(table, encoding="utf-8", newline="") as f:
        said = [r for r in csv.DictReader(f) if r["verdict"].startswith("wrong-river") and not r["reason"].startswith("NOT LISTED")]
    left = list(W.ROWS)
    for r in said:
        x, y = to.transform(float(r["lon"]), float(r["lat"]))
        hit = [w for w in left if (w.river, w.kind) == (r["app_river"], r["type"]) and abs(w.x - x) < 1 and abs(w.y - y) < 1]
        assert len(hit) == 1, (r["fiss_id"], r["app_river"])
        left.remove(hit[0])
    assert len(said) == 66                                                   # 65 rows: two points are one on Ksi Gingolx
    assert left == [W.WrongRiver("Fraser River", "dam", 1213949.0, 458700.7, "Crescent Slough", "sure")]


# ---- the real sidecar ---------------------------------------------------------------------------------------------
#: {table: (rows, streams)}: the barriers lane's counts (SPEC.md, barriers/report.md: dams 1,207 / 859, rapids 96 / 28,
#: fishways 61 / 44) as the review moved them (2026-11-30): 100 reservoir dams placed at their lake's outflow (Mica,
#: Revelstoke, Bennett ...), rapids one per name within 1 km and never a falls's name
#: ((50, 21) until T1939: "... Falls" mapped as rapids are falls)
MEASURED = {"dams": (1394, 963), "rapids": (37, 12), "fishways": (61, 44)}
MEASURED_FALLS_STREAMS = 993          # falls + falls_osm, shown (named or >= 5 m)
MEASURED_REACH = {"salmon": 7354, "steelhead": 4725}     # answered (whole, lower or none)
#: a dam (a `dams` row) at or below the limit, measured 2026-11-30 (the research's hydro-flag reading said 309 streams)
MEASURED_DAM_BELOW = {"salmon": 348, "steelhead": 234}
TOLERANCE = 0.10


def barrier_coverage(con: sqlite3.Connection) -> dict:
    out = {}
    for t in ("dams", "rapids", "fishways", "falls", "falls_osm"):
        out[t] = con.execute(f"select count(*), count(distinct item_id) from {t}").fetchone()
    out["falls streams"] = con.execute("select count(*) from (select item_id from falls union "
                                       "select item_id from falls_osm)").fetchone()[0]
    for fish in ("salmon", "steelhead"):
        out[fish] = con.execute(f"select count(*) from reach where {fish} is not null").fetchone()[0]
        out[f"{fish} dam below"] = con.execute(
            f"select count(*) from reach where {fish}_dam_below = 1").fetchone()[0]
        out[f"{fish} lower without km"] = con.execute(
            f"select count(*) from reach where {fish} = 2 and {fish}_km is null").fetchone()[0]
    return out


def check_barrier_coverage(cov: dict) -> None:
    for t, (rows, streams) in MEASURED.items():
        assert abs(cov[t][1] - streams) <= max(3, TOLERANCE * streams), (t, cov[t], streams)
        assert abs(cov[t][0] - rows) <= max(3, TOLERANCE * rows), (t, cov[t], rows)
    assert abs(cov["falls streams"] - MEASURED_FALLS_STREAMS) <= TOLERANCE * MEASURED_FALLS_STREAMS, cov
    for fish, n in MEASURED_REACH.items():
        assert abs(cov[fish] - n) <= 0.05 * n, (fish, cov[fish], n)
        assert cov[f"{fish} lower without km"] <= 0.05 * cov[fish], cov
        assert abs(cov[f"{fish} dam below"] - MEASURED_DAM_BELOW[fish]) <= TOLERANCE * MEASURED_DAM_BELOW[fish], cov


@pytest.mark.needs_atlas
def test_real_barrier_coverage_near_the_measured(request):
    db = need(request, "atlas", under_test.generated().water_facts / under_test.atlas(request).name / S.SIDECAR_NAME,
              FACTS_HINT)
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        check_barrier_coverage(barrier_coverage(con))
        # (T1649) no dam stands on the Fraser
        assert con.execute("select km from dams where item_id = 'gnis:39325'").fetchall() == []
    finally:
        con.close()
