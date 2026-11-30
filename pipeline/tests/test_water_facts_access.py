"""T1332: the access builder (`pipeline/atlas/water_facts/access.py`): the public rule, Rec Sites first (the 150 m
dedupe), a pier near a launch is part of it, the per-water rows. Unit tests on small built inputs; the coverage of the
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
    ("boat_launch", {}, {"near_private": True}, "drop"),                       # unnamed, untagged, a parcel near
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
    ("marina", {"name": "Town Marina"}, {"near_private": True}, "drop"),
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
    ("pier", {"name": "Government Wharf"}, {"near_private": True}, "drop"),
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
    assert [p["decision"] for p in osm] == ["drop", "keep", "drop", "keep", "drop", "drop", "keep"]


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
        ("gnis:9", M, -11991000, 5000000, None, OSM, None),
        ("wbk:1", L, -12000000, 5000000, None, REC, None),
        ("wbk:1", D, -12000000, 5000000, None, REC, None),
        ("wbk:1", C, -12000000, 5000000, None, REC, 12),
        ("wbk:1", L, -11999849, 5000000, None, OSM, None),
        ("wbk:1", D, -11999600, 5000000, None, OSM, None)]
    assert A.agreement_problems(rows, orows, points) == []
    kind = {"wbk:1": "lake", "gnis:9": "stream"}
    assert not S.check_rows(S.TABLE["access_points"], points, kind)


def test_a_point_the_counts_do_not_count_is_named():
    rows, orows, (points, _) = _points()
    assert A.agreement_problems(rows, orows, points[:-1]) == ["wbk:1: dock/osm counted 1, points 0"]
    extra = points + [("wbk:1", S.ACCESS_KIND.index("camp"), 1, 1, "Far Camp", S.ACCESS_SOURCE.index("rec"), 3)]
    assert A.agreement_problems(rows, orows, extra) == ["wbk:1: camp_sites counted 12, points 15"]
    assert A.agreement_problems(rows, orows, points + [("wbk:7", 0, 1, 1, None, 1, None)]) == \
        ["wbk:7: launch/osm counted 0, points 1"]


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


# ---- the real facts stage -----------------------------------------------------------------------------------------
#: coverage of the facts stage's first run on the real sources (2026-11-30), lakes / streams, and how far a later run
#: may sit from it. The launch count joins both tables (Rec Sites first, OSM where it adds a launch). The access lane
#: (SPEC.md) measured launch L 606 / S 38, road L 638, campground L 797 / S 156, dock L 185, marina L 23 / S 9. More
#: launches and roads here: a point in reach of an atlas lake and of an unlisted pond or marsh is the lake's (191 Rec
#: Sites points the lane left unmatched, by name all right: "Buckhorn Lake" at Buckhorn Lake), streams by the atlas's
#: own sections. Fewer park campgrounds: BC Parks is tied by OGL data only (the lane's "clean option").
#: Marinas 9 / 6 since review (lane 23 / 9): a marina needs a public signal and a club's is members-only.
MEASURED = {("launch", "lake"): 657, ("launch", "stream"): 65, ("road", "lake"): 721, ("road", "stream"): 190,
            ("camp", "lake"): 766, ("camp", "stream"): 147, ("dock", "lake"): 175, ("dock", "stream"): 25,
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
#: one launch / dock / camp point each; OSM's are the kept slipways, marinas, piers and fishing platforms.
MEASURED_POINTS = {("launch", "rec", "lake"): 588, ("launch", "rec", "stream"): 22, ("launch", "osm", "lake"): 244,
                   ("launch", "osm", "stream"): 72, ("dock", "rec", "lake"): 108, ("dock", "rec", "stream"): 1,
                   ("dock", "osm", "lake"): 127, ("dock", "osm", "stream"): 93, ("marina", "osm", "lake"): 12,
                   ("marina", "osm", "stream"): 7, ("camp", "rec", "lake"): 786, ("camp", "rec", "stream"): 199}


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
    got = Counter((S.ACCESS_KIND[r[1]], S.ACCESS_SOURCE[r[5]], kind[r[0]]) for r in rows["access_points"])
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
