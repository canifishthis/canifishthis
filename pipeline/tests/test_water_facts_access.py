"""T1332: the access builder (`pipeline/atlas/water_facts/access.py`): the public rule, Rec Sites first (the 150 m
dedupe), a pier near a launch is part of it, the per-water rows; T1354: a point near a private parcel is possibly
private (a point, never a count), and BC Parks camping reaches every water in or within 50 m of its park. Unit tests on small built inputs; the coverage of the
real facts stage's sidecar near the measured counts (SPEC.md) in the data test at the end."""
from __future__ import annotations

import sqlite3

import pytest

from pipeline.atlas.water_facts import access as A
from pipeline.atlas.water_facts import schema as S
from pipeline.tests import under_test
from pipeline.tests.conftest import need


def _decide(kind, tags, **kw):
    args = dict(in_park=False, near_launch=False, near_private=False)
    args.update(kw)
    return A.osm_decide(kind, tags, **args)[0]


# ---- the public rule --------------------------------------------------------------------------------------------
@pytest.mark.parametrize("kind, tags, kw, want", [
    ("boat_launch", {"access": "private"}, {}, "drop"),
    ("boat_launch", {"mooring": "no"}, {}, "drop"),
    ("boat_launch", {"name": "Private Launch"}, {}, "drop"),
    ("boat_launch", {"access": "customers"}, {}, "restricted"),
    ("boat_launch", {}, {}, "keep"),                                          # no access tag: assumed public
    ("boat_launch", {}, {"near_private": True}, "possibly_private"),           # unnamed, untagged, a parcel near
    ("boat_launch", {}, {"near_private": True, "in_park": True}, "keep"),
    ("boat_launch", {"name": "Town Launch"}, {"near_private": True}, "keep"),
    ("boat_launch", {"access": "yes"}, {"near_private": True}, "keep"),
    ("boat_launch", {"name": "Riondel Boat Club"}, {}, "restricted"),
    # a marina: only on a public signal, never for want of a private tag
    ("marina", {}, {}, "drop"),
    ("marina", {}, {"near_private": True}, "drop"),
    ("marina", {"name": "Kelowna Yacht Club"}, {}, "restricted"),
    ("marina", {"name": "Harrison Yacht Club", "access": "yes"}, {}, "restricted"),
    ("marina", {"name": "Town Marina"}, {}, "keep"),
    ("marina", {"name": "Town Marina"}, {"near_private": True}, "possibly_private"),
    ("marina", {"name": "Lakeview Resort Marina"}, {"near_private": True}, "drop"),   # a resort's: dropped as before
    ("marina", {"name": "Lakeview Resort Marina"}, {}, "drop"),
    ("marina", {"access": "yes"}, {}, "keep"),
    ("marina", {"operator": "City of Kelowna"}, {}, "keep"),
    ("marina", {}, {"in_park": True}, "keep"),
    ("marina", {"fishing": "yes"}, {}, "drop"),                                # fishing=yes speaks for a pier only
    ("pier", {"name": "Sailing Club Dock"}, {}, "restricted"),
    ("marina", {"access": "private"}, {}, "drop"),
    ("campsite", {"access": "yes"}, {}, "drop"),                               # OSM campsites never ship
    ("pier", {}, {}, "drop"),                                                  # no public signal
    ("pier", {"access": "yes"}, {}, "keep"),
    ("pier", {"operator": "Regional District of Nanaimo"}, {}, "keep"),
    ("pier", {"fishing": "yes"}, {}, "keep"),
    ("pier", {}, {"in_park": True}, "keep"),
    ("pier", {"name": "Government Wharf"}, {}, "keep"),
    ("pier", {"name": "Government Wharf"}, {"near_private": True}, "possibly_private"),
    ("pier", {}, {"near_private": True}, "drop"),                              # no public signal, parcel or not
    ("boat_launch", {"access": "private"}, {"near_private": True}, "drop"),   # the other private rules stay
    ("pier", {"name": "Sunny Lodge Dock"}, {}, "drop"),
    ("pier", {"access": "yes"}, {"near_launch": True}, "part_of"),
    ("fishing_platform", {}, {}, "keep"),
    ("fishing_platform", {}, {"near_launch": True}, "part_of"),
])
def test_public_rule(kind, tags, kw, want):
    assert _decide(kind, tags, **kw) == want


def test_rec_sites_road_and_launch_type():
    assert A.rec_road(["Road (4 wheel drive, ...)"], ["4 Wheel Drive", "2 Wheel Drive"]) == S.ROAD.index("2wd")
    assert A.rec_road(["Road (...)"], ["Motorhome"]) == S.ROAD.index("2wd")
    assert A.rec_road(["Road (...)"], ["4 Wheel Drive"]) == S.ROAD.index("4wd")
    assert A.rec_road(["Trail (Multi-use, ...)"], ["Non-Motorized"]) == S.ROAD.index("trail_or_boat")
    assert A.rec_road(["Boat-in (Motor or Canoe/Kayak)"], []) == S.ROAD.index("trail_or_boat")
    assert A.rec_road(["Fly-in"], ["Fly-in"]) is None
    assert A.rec_launch_type(["Boat Launch - Cartop (Unimproved)", "Boat Launch - Concrete"]) == \
        S.LAUNCH_TYPE.index("concrete")
    assert A.rec_launch_type(["Boat Launch - Gravel", "Toilet"]) == S.LAUNCH_TYPE.index("gravel")
    assert A.rec_launch_type(["Toilet"]) is None


# ---- Rec Sites first, piers part of a launch, the rows ------------------------------------------------------------
def _ll(x, y):
    """An invented lon / lat for a test point at metres (x, y): only the points' rows read it."""
    return -120.0 + x / 100_000, 50.0 + y / 100_000


def _osm(sid, kind, x, y, item="wbk:1", tags=None, name=""):
    lon, lat = _ll(x, y)
    return dict(sid=sid, kind=kind, x=x, y=y, lon=lon, lat=lat, item=item,
                tags=dict(tags or {}, **({"name": name} if name else {})), name=name, parks=[], priv=None)


def _rec(sid, x, y, item="wbk:1", structures=(), camps=0, access=(), sub=(), name=""):
    lon, lat = _ll(x, y)
    return dict(sid=sid, x=x, y=y, lon=lon, lat=lat, item=item, structures=list(structures), camps=camps,
                access=list(access), sub=list(sub), name=name, parks=[])


def _world():
    rec = [_rec("rec:1", 0, 0, structures=["Boat Launch - Gravel", "Dock Floating"], camps=12,
                access=["Road (...)"], sub=["4 Wheel Drive"]),
           _rec("rec:2", 5000, 0, item="wbk:2", camps=0)]
    osm = [_osm("osm:n1", "boat_launch", 149, 0, tags={"surface": "concrete"}),   # the Rec Sites launch, 149 m
           _osm("osm:n2", "boat_launch", 151, 0, tags={"surface": "gravel"}),     # its own launch, 151 m
           _osm("osm:n3", "pier", 240, 0, tags={"access": "yes"}),                # 89 m from n2: part of it
           _osm("osm:n4", "pier", 400, 0, tags={"access": "yes"}),                # a dock of its own
           _osm("osm:n5", "marina", 9000, 0, item="gnis:9", tags={"operator": "City of Nine"}),   # a public one
           _osm("osm:n6", "campsite", 9500, 0, item="gnis:9", tags={"access": "yes"}),
           _osm("osm:r7", "fishing_platform", 9900, 0, item="gnis:9")]
    return rec, osm


def test_rec_sites_first_and_part_of():
    rec, osm = _world()
    rep = A.classify_osm(osm, rec, {"wbk:1": "One Lake", "gnis:9": "Nine River"})
    assert [p["decision"] for p in osm] == ["same_as_rec", "keep", "part_of", "keep", "keep", "drop", "drop"]
    assert sum(rep.values()) == len(osm)
    odb = A.osm_per_water(osm)
    assert dict(odb["wbk:1"]) == dict(launches=1, launch_type=S.LAUNCH_TYPE.index("gravel"), marina=None, dock=1)
    assert dict(odb["gnis:9"]) == dict(launches=0, launch_type=None, marina=1, dock=None)


def test_private_parcel_distances():
    # an unnamed, untagged slipway 2.6 m from a parcel (a home's ramp, Osoyoos Lake) is no public launch; one 31 m away is
    osm = [_osm("osm:n1", "boat_launch", 0, 0), _osm("osm:n2", "boat_launch", 5000, 0),
           _osm("osm:n3", "pier", 9000, 0, name="Town Wharf"), _osm("osm:n4", "pier", 12000, 0, name="Town Wharf"),
           _osm("osm:n5", "marina", 15000, 0), _osm("osm:n6", "marina", 18000, 0, name="Town Marina"),
           _osm("osm:n7", "marina", 21000, 0, name="Town Marina")]
    for p, d in zip(osm, (2.6, 31.0, 25.0, 35.0, 15.5, 29.0, 35.0)):
        p["priv"] = d
    A.classify_osm(osm, [], {})
    assert [p["decision"] for p in osm] == ["possibly_private", "keep", "possibly_private", "keep", "drop",
                                            "possibly_private", "keep"]


def test_rows_drop_the_empty_and_absent_zero():
    rec, osm = _world()
    A.classify_osm(osm, rec, {})
    ogl = A.rec_per_water(rec)
    rows, orows, empty = A.rows_of(ogl, A.osm_per_water(osm))
    assert rows == [("wbk:1", 1, S.LAUNCH_TYPE.index("gravel"), S.ROAD.index("4wd"), 12, None, 1)]
    assert empty == 1                                    # rec:2 holds nothing: not written
    assert orows == [("gnis:9", None, None, 1, None), ("wbk:1", 1, S.LAUNCH_TYPE.index("gravel"), None, 1)]
    kind = {"wbk:1": "lake", "wbk:2": "lake", "gnis:9": "stream"}
    assert not S.check_rows(S.TABLE["access"], rows, kind)
    assert not S.check_rows(S.TABLE["access_osm"], orows, kind)


def _points(world=None):
    rec, osm = world or _world()
    A.classify_osm(osm, rec, {"wbk:1": "One Lake", "gnis:9": "Nine River"})
    rows, orows, _ = A.rows_of(A.rec_per_water(rec), A.osm_per_water(osm))
    return rows, orows, A.points_of(rec, osm)


def test_the_points_are_the_counted_points():
    """Stage C: one row per point the counts count. rec:1 (a launch, a dock, 12 camp sites) is three points at its
    centre; osm:n1 is the Rec Sites launch (150 m) and osm:n3 part of n2's launch (100 m): no points; the campsite and
    the named fishing relation are dropped; rec:2 holds nothing."""
    L, D, M, C = (S.ACCESS_KIND.index(k) for k in ("launch", "dock", "marina", "camp"))
    REC, OSM = S.ACCESS_SOURCE.index("rec"), S.ACCESS_SOURCE.index("osm")
    rows, orows, (points, merged) = _points()
    assert merged == 0
    assert points == [
        ("gnis:9", M, -11991000, 5000000, None, OSM, None, None),
        ("wbk:1", L, -12000000, 5000000, None, REC, None, None),
        ("wbk:1", D, -12000000, 5000000, None, REC, None, None),
        ("wbk:1", C, -12000000, 5000000, None, REC, 12, None),
        ("wbk:1", L, -11999849, 5000000, None, OSM, None, None),
        ("wbk:1", D, -11999600, 5000000, None, OSM, None, None)]
    assert A.agreement_problems(rows, orows, points) == []
    kind = {"wbk:1": "lake", "gnis:9": "stream"}
    assert not S.check_rows(S.TABLE["access_points"], points, kind)


def test_a_point_the_counts_do_not_count_is_named():
    rows, orows, (points, _) = _points()
    assert A.agreement_problems(rows, orows, points[:-1]) == ["wbk:1: dock/osm counted 1, points 0"]
    extra = points + [("wbk:1", S.ACCESS_KIND.index("camp"), 1, 1, "Far Camp", S.ACCESS_SOURCE.index("rec"), 3, None)]
    assert A.agreement_problems(rows, orows, extra) == ["wbk:1: camp_sites counted 12, points 15"]
    assert A.agreement_problems(rows, orows, points + [("wbk:7", 0, 1, 1, None, 1, None, None)]) == \
        ["wbk:7: launch/osm counted 0, points 1"]
    # (T1354) a possibly private point is in no count; only an OSM launch, dock or marina may be one
    assert A.agreement_problems(rows, orows, points + [("wbk:7", 0, 1, 1, None, 1, None, 1)]) == []
    assert A.agreement_problems(rows, orows, points + [("wbk:7", 0, 1, 1, None, 0, None, 1)]) == \
        ["wbk:7: a possibly private launch point from rec"]


def test_points_name_and_place():
    """A point's name is its site's / tag's (absent when none); its place is in 1e-5 degrees, half away from zero;
    two sites of one water at one place, kind and name are one row (sites summed, counted)."""
    assert [A.deg5(v) for v in (-120.123455, -120.123454, 49.000005, 0.0)] == [-12012346, -12012345, 4900001, 0]
    rec = [_rec("rec:1", 0, 0, structures=["Boat Launch"], camps=4, name="Twin Site"),
           _rec("rec:2", 0, 0, camps=6, name="Twin Site")]
    pts, merged = A.points_of(rec, [])
    assert merged == 1
    assert [(r[1], r[4], r[6]) for r in pts] == [(S.ACCESS_KIND.index("launch"), "Twin Site", None),
                                                 (S.ACCESS_KIND.index("camp"), "Twin Site", 10)]


def test_a_possibly_private_point_is_a_point_never_a_count():
    """(T1354) An unnamed, untagged slipway 10 m from a private parcel and a named pier 20 m from one come back as
    points flagged possibly private; the counts hold neither (osm_per_water counts the kept only), and the counts and the
    points still agree. A possibly private slipway by a Rec Sites launch is that launch (no point of its own)."""
    L, D = S.ACCESS_KIND.index("launch"), S.ACCESS_KIND.index("dock")
    OSM = S.ACCESS_SOURCE.index("osm")
    rec = [_rec("rec:1", 0, 0, structures=["Boat Launch"])]
    osm = [_osm("osm:n1", "boat_launch", 3000, 0), _osm("osm:n2", "pier", 6000, 0, name="Town Wharf"),
           _osm("osm:n3", "boat_launch", 100, 0), _osm("osm:n4", "boat_launch", 9000, 0)]
    for p, d in zip(osm, (10.0, 20.0, 5.0, None)):
        p["priv"] = d
    A.classify_osm(osm, rec, {"wbk:1": "One Lake"})
    assert [p["decision"] for p in osm] == ["possibly_private", "possibly_private", "same_as_rec", "keep"]
    rows, orows, _ = A.rows_of(A.rec_per_water(rec), A.osm_per_water(osm))
    assert orows == [("wbk:1", 1, None, None, None)]                     # n4 alone: one public launch, no dock
    points, merged = A.points_of(rec, osm)
    assert merged == 0
    assert [(r[1], r[5], r[7]) for r in points if r[5] == OSM] == [(L, OSM, 1), (D, OSM, 1), (L, OSM, None)]
    assert A.agreement_problems(rows, orows, points) == []
    assert not S.check_rows(S.TABLE["access_points"], points, {"wbk:1": "lake"})


def test_a_public_pier_is_never_part_of_a_possibly_private_point():
    """(T1354 review) A fishing=yes pier 50 m from a marina flagged possibly private is a dock of its own; 50 m from a
    kept marina it is part of it. Only a public point absorbs another."""
    osm = [_osm("osm:n1", "marina", 0, 0, name="Bay Marina"), _osm("osm:n2", "pier", 50, 0, tags={"fishing": "yes"}),
           _osm("osm:n3", "marina", 5000, 0, name="Town Marina"), _osm("osm:n4", "pier", 5050, 0, tags={"fishing": "yes"})]
    for q, d in zip(osm, (10.0, None, None, None)):
        q["priv"] = d
    A.classify_osm(list(reversed(osm)), [], {})                     # the input order never matters
    assert [q["decision"] for q in osm] == ["possibly_private", "keep", "keep", "part_of"]


def test_a_shared_stream_line_is_one_line_in_its_own_direction():
    """`_one_line`: one part as it is; parts joined head to tail in their own direction; refused when they do not join,
    or join only by reversing a part (its measures would run the other way)."""
    from shapely.geometry import LineString, MultiLineString
    one = A._one_line(MultiLineString([[(0, 0), (10, 0)]]), 1)
    assert list(one.coords) == [(0, 0), (10, 0)]
    two = A._one_line(MultiLineString([[(0, 0), (10, 0)], [(10, 0), (20, 0)]]), 2)
    assert list(two.coords) == [(0, 0), (10, 0), (20, 0)]
    assert A._one_line(LineString([(5, 5), (0, 0)]), 3).coords[0] == (5, 5)
    with pytest.raises(ValueError, match="fid 4: 2 parts that do not join"):
        A._one_line(MultiLineString([[(0, 0), (10, 0)], [(50, 0), (60, 0)]]), 4)
    with pytest.raises(ValueError, match="fid 5: 2 parts"):            # the second part drawn against the first
        A._one_line(MultiLineString([[(0, 0), (10, 0)], [(20, 0), (10, 0)]]), 5)


def test_a_public_point_at_a_possibly_private_ones_place_speaks_for_it():
    """(T1354) Two OSM points of one water, kind, place and name are one row: possibly private only when both are."""
    a, b, c = (_osm(f"osm:n{k}", "boat_launch", 0, 0, name="Bay Launch") for k in (1, 2, 3))
    a["decision"], b["decision"], c["decision"] = "possibly_private", "keep", "possibly_private"
    assert [r[7] for r in A.points_of([], [a, b])[0]] == [None]
    assert [r[7] for r in A.points_of([], [a, c])[0]] == [1]


def test_rows_are_deterministic():
    def run(order):
        rec, osm = _world()
        osm = [osm[i] for i in order]
        A.classify_osm(osm, rec, {})
        return A.rows_of(A.rec_per_water(rec), A.osm_per_water(osm)), A.points_of(rec[::-1], osm)
    assert run(range(7)) == run(reversed(range(7)))


def test_osm_points_and_parks_shapes():
    doc = {"elements": [{"type": "way", "id": 2, "center": {"lon": -120.0, "lat": 50.0}, "tags": {"leisure": "marina"}},
                        {"type": "node", "id": 1, "lon": -121.0, "lat": 49.0, "tags": {"leisure": "slipway"}},
                        {"type": "node", "id": 3, "lon": -121.0, "lat": 49.0, "tags": {"waterway": "waterfall"}}]}
    assert [r[:2] for r in A.osm_points(doc)] == [("osm:n1", "boat_launch"), ("osm:w2", "marina")]
    with pytest.raises(ValueError, match="centre"):
        A.osm_points({"elements": [{"type": "way", "id": 5, "tags": {"leisure": "slipway"}}]})
    with pytest.raises(ValueError, match="Overpass"):
        A.osm_points({"rows": []})
    parks = {"park-camping-types": [{"isActive": True, "protectedArea": {"orcs": 41}},
                                    {"isActive": False, "protectedArea": {"orcs": 7}},
                                    {"isActive": True, "protectedArea": None}]}
    assert A.camping_parks(parks) == {"41"} and A.orcs_key("0041") == "41"
    with pytest.raises(ValueError):
        A.camping_parks({"protected-areas": []})


# ---- BC Parks camping: every water in or within 50 m of the park (T1354) -----------------------------------------
def test_owned_pieces_cut_a_line_at_its_owners_measures():
    spans = [(0.0, 400.0, "gnis:1"), (400.0, None, "gnis:2")]
    assert A.owned_pieces(spans, 300.0, 600.0) == [("gnis:1", 300.0, 400.0), ("gnis:2", 400.0, 600.0)]
    assert A.owned_pieces(spans, 0.0, 400.0) == [("gnis:1", 0.0, 400.0)]
    assert A.owned_pieces([(500.0, 900.0, "gnis:3")], 0.0, 400.0) == []


def _park_world(tmp_path):
    import json

    import geopandas as gpd
    from shapely.geometry import LineString, box

    from pipeline.atlas.water_facts.base import Sources
    from pipeline.atlas.water_facts.index import AtlasIndex
    a = tmp_path / "atlas"
    a.mkdir()
    items = [{"id": "gnis:1", "name": "In Creek", "kind": "stream", "section_ids": ["100:0"]},
             {"id": "gnis:2", "name": "Near Creek", "kind": "stream", "section_ids": ["200:0"]},
             {"id": "gnis:3", "name": "Far Creek", "kind": "stream", "section_ids": ["200:1000"]},
             {"id": "wbk:7", "name": "In Lake", "kind": "lake", "section_ids": ["lake:7"], "ref_ids": ["wbk:7"]},
             {"id": "wbk:8", "name": "Near Lake", "kind": "lake", "section_ids": ["lake:8"], "ref_ids": ["wbk:8"]},
             {"id": "wbk:9", "name": "Far Lake", "kind": "lake", "section_ids": ["lake:9"], "ref_ids": ["wbk:9"]},
             {"id": "wbk:10", "name": "Near Bog", "kind": "wetland", "section_ids": [], "ref_ids": ["wbk:10"]}]
    (a / "registry.json").write_text(json.dumps({"items": items}))
    (a / "section_handles.txt").write_text("100:0\n200:0\n200:1000\n")
    fwa = tmp_path / "fwa.gpkg"
    # the park is the box (0, 0)-(1000, 1000). Line 200 runs east from 30 m off it: Near Creek owns its first 1000 m
    # (30 m from the park), Far Creek the rest (1030 m from it): one FWA line, two waters, cut at 1000 m
    lines = [(100, LineString([(500, -500), (500, 500)])), (200, LineString([(1030, 0), (3030, 0)]))]
    gpd.GeoDataFrame([{"BLUE_LINE_KEY": b, "DOWNSTREAM_ROUTE_MEASURE": 0.0, "LENGTH_METRE": g.length, "geometry": g}
                      for b, g in lines], crs=3005).to_file(fwa, layer="streams", driver="GPKG", engine="pyogrio")
    polys = {"lakes": [(7, box(100, 100, 200, 200)), (8, box(1040, 500, 1100, 600)), (9, box(1060, 700, 1100, 800))],
             "manmade_waterbodies": [], "wetlands": [(10, box(-45, 100, -10, 200))]}
    for layer, rows in polys.items():
        gpd.GeoDataFrame({"WATERBODY_KEY": [w for w, _ in rows]}, geometry=[g for _, g in rows], crs=3005).to_file(
            fwa, layer=layer, driver="GPKG", engine="pyogrio")
    src = Sources({k: fwa for k in ("streams", "lakes", "manmade_waterbodies", "wetlands")})
    return AtlasIndex(a), src, box(0, 0, 1000, 1000)


def test_a_camping_park_reaches_every_water_in_or_within_50_m(tmp_path):
    """The lake and creek inside, the lake 40 m off and the creek 30 m off are reached; the lake 60 m off, the far part
    of a line another water owns, and a wetland (no access row is a wetland's) are not; a park with no water: empty."""
    from shapely.geometry import box
    ix, src, park = _park_world(tmp_path)
    got = A.park_waters(ix, src, {"41": park, "42": box(50_000, 50_000, 50_100, 50_100)})
    # (T1939) and says which are in the park and which only near it
    assert got == {"41": {"gnis:1": True, "gnis:2": False, "wbk:7": True, "wbk:8": False}, "42": {}}
    rep = A.park_report(got, ix.kind)
    assert rep["parks: camping (park, water) pairs, lake"] == 2 and rep["parks: camping (park, water) pairs, stream"] == 2
    assert (rep["parks: camping (park, water) pairs, lake only near"], rep["parks: camping (park, water) pairs, stream only near"]) == (1, 1)
    assert rep["parks: camping reaches 4 water(s)"] == 1 and rep["parks: camping reaches 0 water(s)"] == 1


def test_a_water_only_near_a_camping_park_gets_that_parks_name():
    """(T1939, "We want name in 1.1.0") One name per water that is in no camping park: the first by name, never one that keeps no camping line."""
    names = A.park_names({"protected-areas": [
        {"orcs": 41, "protectedAreaName": "Say Nuth Khaw Yum Park [a.k.a. Indian Arm Park]"}, {"orcs": "0042", "protectedAreaName": " Zeta\u200b  Park "},
        {"orcs": 43, "protectedAreaName": "Alpha Park"}, {"orcs": 44, "protectedAreaName": None}, {"orcs": None, "protectedAreaName": "No Number"}]})
    assert names == {"41": "Say Nuth Khaw Yum Park (Indian Arm Park)", "42": "Zeta Park", "43": "Alpha Park"}
    skipped = next(iter(A.NO_PARK_CAMPING))
    reached = {"42": {"a": False, "b": False, "c": False}, "43": {"a": False, "b": True, skipped: False}, "41": {"d": False}}
    assert A.parks_near(reached, names) == [("a", "Alpha Park"), ("c", "Zeta Park"), ("d", "Say Nuth Khaw Yum Park (Indian Arm Park)")]
    assert A.parks_near({"44": {"b": True}}, names) == []
    with pytest.raises(ValueError, match="names no protected area for camping park"):
        A.parks_near({"44": {"e": False}}, names)
    with pytest.raises(ValueError, match="no `protected-areas` list"):
        A.park_names({})
    row = lambda i, park: (i, None, None, None, None, park, None)                    # noqa: E731
    assert A.near_problems([row("a", 0), row("b", 1), row("c", None)], [("a", "Alpha Park")]) == []
    assert A.near_problems([row("a", 0), row("b", 1)], [("b", "Alpha Park")]) == ["a: park_near", "b: park_near"]


def test_a_shore_that_crosses_the_parks_edge_a_little_is_near_it(tmp_path):
    """(T1939) Two maps' edges never agree to the metre: under 1 % of a lake, or 100 m of a stream, in the park is not "in a park"."""
    from shapely.geometry import box
    ix, src, _ = _park_world(tmp_path)
    # In Lake is 100 m wide from x = 100; In Creek climbs to y = 500
    said = lambda *b: A.park_waters(ix, src, {"41": box(*b)})["41"]                  # noqa: E731
    assert (said(0, 0, 100.9, 1000), said(0, 0, 101.1, 1000)) == ({"wbk:7": False}, {"wbk:7": True})
    assert (said(400, 401, 600, 1000), said(400, 399, 600, 1000)) == ({"gnis:1": False}, {"gnis:1": True})


# ---- the real facts stage -----------------------------------------------------------------------------------------
#: coverage of the facts stage's first run on the real sources (2026-11-30), lakes / streams, and how far a later run
#: may sit from it. The launch count joins both tables (Rec Sites first, OSM where it adds a launch). The access lane
#: (SPEC.md) measured launch L 606 / S 38, road L 638, campground L 797 / S 156, dock L 185, marina L 23 / S 9. More
#: launches and roads here: a point in reach of an atlas lake and of an unlisted pond or marsh is the lake's (191 Rec
#: Sites points the lane left unmatched, by name all right: "Buckhorn Lake" at Buckhorn Lake), streams by the atlas's
#: own sections. Fewer park campgrounds: BC Parks is tied by OGL data only (the lane's "clean option").
#: Marinas 9 / 6 since review (lane 23 / 9): a marina needs a public signal and a club's is members-only.
#: (T1354) Campgrounds L 2050 / S 2136 (were 766 / 147): a camping park reaches every lake and stream in it or within
#: 50 m (side run 2026-11-30: 3,637 park-water pairs, 1,458 lake / 2,179 stream; the audit's 3,631).
MEASURED = {("launch", "lake"): 657, ("launch", "stream"): 65, ("road", "lake"): 721, ("road", "stream"): 190,
            ("camp", "lake"): 2050, ("camp", "stream"): 2136, ("dock", "lake"): 175, ("dock", "stream"): 25,
            ("marina", "lake"): 9, ("marina", "stream"): 6}
TOLERANCE = 0.05
FACTS_HINT = "python -m pipeline build (the facts stage: python -m pipeline.atlas.water_facts)"


def access_coverage(con: sqlite3.Connection, kind: dict) -> dict:
    def waters(sql):
        return {r[0] for r in con.execute(sql)}
    got = {"launch": waters("select item_id from access where launches is not null")
           | waters("select item_id from access_osm where launches is not null"),
           "road": waters("select item_id from access where road is not null"),
           "camp": waters("select item_id from access where camp_sites is not null or park_camping is not null"),
           "dock": waters("select item_id from access where dock is not null")
           | waters("select item_id from access_osm where dock is not null"),
           "marina": waters("select item_id from access_osm where marina is not null")}
    return {(f, k): sum(1 for i in ids if kind.get(i) == k) for f, ids in got.items() for k in ("lake", "stream")}


def check_access_coverage(cov: dict) -> None:
    for key, n in MEASURED.items():
        assert abs(cov[key] - n) <= max(5, TOLERANCE * n), (key, cov[key], n)


@pytest.mark.needs_atlas
def test_real_access_coverage_near_the_measured(request):
    from pipeline.atlas.water_facts.index import AtlasIndex
    atlas = under_test.atlas(request)
    db = need(request, "atlas", under_test.generated().water_facts / atlas.name / S.SIDECAR_NAME, FACTS_HINT)
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        check_access_coverage(access_coverage(con, AtlasIndex(atlas).kind))
    finally:
        con.close()


#: the points of the same first run (stage C, 2026-11-30): {(kind, source, water kind): points}. A Rec Sites site is
#: one launch / dock / camp point each; OSM's are the kept slipways, marinas, piers and fishing platforms. (T1354) The
#: possibly private ones (`_pp`, side run 2026-11-30: 93 at 61 waters, the audit's 93 at 61) apart.
MEASURED_POINTS = {("launch", "rec", "lake"): 588, ("launch", "rec", "stream"): 22, ("launch", "osm", "lake"): 244,
                   ("launch", "osm", "stream"): 72, ("dock", "rec", "lake"): 108, ("dock", "rec", "stream"): 1,
                   ("dock", "osm", "lake"): 127, ("dock", "osm", "stream"): 93, ("marina", "osm", "lake"): 12,
                   ("marina", "osm", "stream"): 7, ("camp", "rec", "lake"): 786, ("camp", "rec", "stream"): 199,
                   ("launch_pp", "osm", "lake"): 55, ("launch_pp", "osm", "stream"): 23, ("dock_pp", "osm", "lake"): 3,
                   ("dock_pp", "osm", "stream"): 1, ("marina_pp", "osm", "lake"): 4, ("marina_pp", "osm", "stream"): 7}


@pytest.mark.needs_atlas
def test_real_points_agree_with_the_counts(request):
    """Every water's counts in `access` / `access_osm` are its points in `access_points` (the builder refuses a run
    that disagrees; this holds the sidecar on disk to it), and the points sit near the first run's."""
    from collections import Counter

    from pipeline.atlas.water_facts.index import AtlasIndex
    atlas = under_test.atlas(request)
    db = need(request, "atlas", under_test.generated().water_facts / atlas.name / S.SIDECAR_NAME, FACTS_HINT)
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        rows = {t: [tuple(r) for r in con.execute(f"select * from {t}")]
                for t in ("access", "access_osm", "access_points")}
    finally:
        con.close()
    assert A.agreement_problems(rows["access"], rows["access_osm"], rows["access_points"]) == []
    kind = AtlasIndex(atlas).kind
    got = Counter((S.ACCESS_KIND[r[1]] + ("_pp" if r[7] else ""), S.ACCESS_SOURCE[r[5]], kind[r[0]])
                  for r in rows["access_points"])
    for key, n in MEASURED_POINTS.items():
        assert abs(got[key] - n) <= max(5, TOLERANCE * n), (key, got[key], n)


def _parcels(path, rows, crs=3005):
    import geopandas as gpd
    gpd.GeoDataFrame({"OWNER_TYPE": [r[0] for r in rows]}, geometry=[r[1] for r in rows], crs=crs).to_file(
        path, layer="parcels_by_owner_type", driver="GPKG", engine="pyogrio")


def test_private_distance_is_the_nearest_part_of_the_private_polygon_only(tmp_path):
    """(T1333) The private-parcel rule reads the dissolved Private polygon: a point's distance is its nearest part's,
    inside a part is 0, beyond the radius is None, and another owner type's polygon never counts."""
    from shapely.geometry import MultiPolygon, box

    from pipeline.atlas.water_facts.access_geo import Pt, private_distance
    from pipeline.atlas.water_facts.base import Sources
    gpkg = tmp_path / "parcels.gpkg"
    _parcels(gpkg, [("Crown Provincial", MultiPolygon([box(500, 0, 600, 100)])),
                    ("Private", MultiPolygon([box(0, 0, 100, 100), box(200, 0, 300, 100), box(0, 145, 100, 200)]))])
    pts = [Pt("a", 110, 50, ""), Pt("b", 190, 50, ""), Pt("c", 50, 50, ""), Pt("d", 400, 50, ""),
           Pt("e", 490, 50, ""), Pt("f", 160, 50, ""), Pt("g", 50, 120, "")]    # g: two parts in reach, 20 m and 25 m
    src = Sources({"parcels_by_owner_type": gpkg})
    assert private_distance(src, pts, 30.0) == [10.0, 10.0, 0.0, None, None, None, 20.0]
    assert private_distance(src, [], 30.0) == []


def test_private_distance_refuses_a_file_without_one_private_polygon(tmp_path):
    from shapely.geometry import box

    from pipeline.atlas.water_facts.access_geo import Pt, private_distance
    from pipeline.atlas.water_facts.base import Sources
    gpkg = tmp_path / "parcels.gpkg"
    _parcels(gpkg, [("Crown Provincial", box(0, 0, 10, 10))])
    with pytest.raises(ValueError, match="want one 'Private' polygon"):
        private_distance(Sources({"parcels_by_owner_type": gpkg}), [Pt("a", 0, 0, "")], 30.0)


def test_private_distance_refuses_a_polygon_not_in_bc_albers(tmp_path):
    from shapely.geometry import box

    from pipeline.atlas.water_facts.access_geo import Pt, private_distance
    from pipeline.atlas.water_facts.base import Sources
    gpkg = tmp_path / "parcels.gpkg"
    _parcels(gpkg, [("Private", box(-120, 50, -119, 51))], crs=4326)
    with pytest.raises(ValueError, match="EPSG:3005"):
        private_distance(Sources({"parcels_by_owner_type": gpkg}), [Pt("a", 0, 0, "")], 30.0)


# ---- T2137: the lake a site is named for ---------------------------------------------------------------------------
def test_a_site_is_on_the_lake_it_is_named_for(tmp_path):
    """Skimikin Lake's launch and 57 camp sites stood on Tappen Creek, Eulatazella's (called Graveyard by its stocking
    records) on Cluculz Creek. MUTATION: rank by distance alone -> "wbk:2"; read GNIS_NAME_1 alone -> "wbk:2" and "wbk:4"."""
    import geopandas as gpd
    from types import SimpleNamespace
    from shapely.geometry import box
    from pipeline.atlas.water_facts import access_geo as G
    x, y = 1_400_000.0, 700_000.0
    rows = [(1, "Skimikin Lake", box(x + 300, y, x + 900, y + 500)), (2, None, box(x + 20, y, x + 60, y + 40)),                 # a creek's pool nearer by
            (3, "Eulatazella Lake", box(x + 9300, y, x + 9900, y + 500)), (4, None, box(x + 9020, y, x + 9060, y + 40)),
            (5, "Bear Lake", box(x + 20_300, y, x + 20_900, y + 500)), (6, None, box(x + 20_020, y, x + 20_060, y + 40)),
            (7, "Cecil Lake", box(x + 30_009, y, x + 30_100, y + 40)), (8, "Roberts Lake", box(x + 30_338, y, x + 30_900, y + 500))]
    path = tmp_path / "w.gpkg"
    for layer in ("lakes", "manmade_waterbodies", "wetlands"):
        df = gpd.GeoDataFrame({"WATERBODY_KEY": [r[0] for r in rows], "GNIS_NAME_1": [r[1] for r in rows],
                               "GNIS_NAME_2": [None] * 8, "GNIS_NAME_3": [None] * 8}, geometry=[r[2] for r in rows], crs=3005)
        (df if layer == "lakes" else df.iloc[:1].assign(geometry=[box(0, 0, 1, 1)])).to_file(path, layer=layer, engine="pyogrio")
    src = SimpleNamespace(path=lambda k: path, layer=lambda k: k)
    ix = SimpleNamespace(lakes_by_wbk={n: [f"wbk:{n}"] for n in range(1, 9)}, waters={},
                         kind={f"wbk:{n}": "lake" for n in range(1, 9)})
    added = G.added_names([{"target": {"wbks": ["3"]}, "names": [{"name": "GRAVEYARD"}]}, {"target": {"wbks": ["5"]}, "names": [{"name": "BEAR"}]},
                           {"target": {"gnis_ids": ["9"]}, "names": [{"name": "No Lake"}]}])
    pts = [G.Pt("rec:a", x, y, "Skimikin Lake"), G.Pt("rec:b", x + 9000, y, "Graveyard Lake West"), G.Pt("rec:c", x + 20_000, y, "Bear Creek"),
           G.Pt("rec:d", x + 20_000, y, ""), G.Pt("rec:e", x + 30_000, y, "Cecil / Roberts Lake")]
    assert G.match_points(pts, ix, src, added)[0] == ["wbk:1", "wbk:3", "wbk:6", "wbk:6", "wbk:7"]


def test_a_lakes_name_is_held_as_whole_words():
    from pipeline.atlas.water_facts.access_geo import holds_name
    assert holds_name("Graveyard Lake West", ["GRAVEYARD"]) and holds_name("SKIMIKIN LAKE", ["Skimikin Lake"])
    assert not holds_name("Bear Creek", ["BEAR"]) and not holds_name("Big Bear Lakeside", ["BEAR"]) and not holds_name("", ["BEAR", ""]) and not holds_name("Upper Bear Lake", ["Bear Lake"])


def test_a_site_named_for_several_lakes_is_on_the_nearest_of_them():
    """REC3173 is 9 m from Cecil Lake and 338 m from Roberts Lake. MUTATION: `holds_name` on the name as it stands -> Cecil is no lake of it."""
    from pipeline.atlas.water_facts.access_geo import holds_name
    for said in ("Cecil / Roberts Lake", "Cecil/Roberts Lakes", "Cecil & Roberts Lake", "CECIL AND ROBERTS LAKES"):
        assert [holds_name(said, [n]) for n in ("Cecil Lake", "Roberts Lake", "CECIL", "Lake Roberts", "Bert Lake")] == [True, True, True, False, False], said
    assert not holds_name("Bear Creek / Roberts Lake", ["Bear Lake"]) and not holds_name("Upper Bear / Roberts Lake", ["Bear Lake"])
    assert not holds_name("Bear / Roberts Creek", ["Bear Lake"])
