"""Which gauges speak for each watershed group.

A watershed group is a region — 3,600 km2 on average — and the Province's 246 of them tile
British Columbia exactly once with no overlap. That flatness is what makes this simple: a
group either has gauges in it or it does not, and the one next door is a different river
system rather than a bigger version of this one, so there is nothing to inherit.

THIS USED TO ELECT ONE. `resolve` returned the largest-catchment station per group, and the
tests below its old name asserted, carefully, that the biggest one won. The election was the
bug: it made a group's colour hostage to a single station, so a group went blank whenever
that one station had no climatology (13 groups, KISP among them, choosing SKEENA RIVER AT
HAZELTON) or simply was not transmitting (Chilliwack, six gauges, grey because the one named
was quiet). The whole roster ships now and the client combines it.
"""

from pipeline.gauges.consume.basins import groups_to_measure, land_inside, roster, sections_in_groups

YEARS = {st: {"discharge": {"years": 40}, "level": {"years": 40}}
         for st in ("S", "small", "big", "mid", "aaa", "bbb", "known", "unknown")}


def test_a_group_with_one_gauge_takes_it():
    assert roster({"LFRA": [("S", 500.0)]}, YEARS) == {"LFRA": [("S", 500.0, 40, 40, 0, 500.0)]}


def test_every_gauge_in_the_group_ships_not_just_the_largest():
    """The failure this replaced: one station named, and the group blank whenever that one
    station had nothing to say — however many others were reporting."""
    got = roster({"LFRA": [("small", 12.0), ("big", 4000.0), ("mid", 300.0)]}, YEARS)
    assert [r[0] for r in got["LFRA"]] == ["big", "mid", "small"]


def test_a_group_with_no_gauge_gets_no_rows():
    """Absent, not a neighbour's number. Groups do not nest, so there is nothing upstream
    to borrow from — the map draws it as unmeasured, which is the honest answer."""
    assert roster({"LFRA": []}, YEARS) == {}
    assert roster({}, YEARS) == {}


def test_the_order_is_the_same_every_build():
    """A file that reorders when the query planner changes its mind is a diff nobody can
    read, and the client's tie-breaking would move with it."""
    a = roster({"LFRA": [("bbb", 100.0), ("aaa", 100.0)]}, YEARS)
    b = roster({"LFRA": [("aaa", 100.0), ("bbb", 100.0)]}, YEARS)
    assert a == b == {"LFRA": [("aaa", 100.0, 40, 40, 0, 100.0), ("bbb", 100.0, 40, 40, 0, 100.0)]}


def test_a_station_with_no_area_sorts_last_but_still_ships():
    """`None` is not "very large" — but it is not disqualifying either, because a gauge with
    an unrecorded catchment still measures water. It weighs least, and it is still there when
    it is the only one reporting."""
    got = roster({"LFRA": [("unknown", None), ("known", 50.0)]}, YEARS)
    assert [r[0] for r in got["LFRA"]] == ["known", "unknown"]
    assert got["LFRA"][1][1] == 0.0


def test_the_record_length_travels_with_the_station():
    """The client weights by it, so a station whose record is unknown must arrive as 0 years
    rather than as a missing field the client has to guess about."""
    got = roster({"A": [("S", 1.0)], "B": [("T", 2.0)]}, {"S": {"discharge": {"years": 12}}})
    assert got["A"] == [("S", 1.0, 12, 0, 0, 1.0)]
    assert got["B"] == [("T", 2.0, 0, 0, 0, 2.0)]


def test_the_record_is_per_quantity_never_the_last_row():
    """T110: 08LD001 has 115 years of discharge and 7 of level. The roster used to carry ONE number — whichever
    `gauge_stats` row came last, the level one — so the Flow field weighed it as a 7-year record. Each quantity now
    travels with its own (mutation: rows built from one `years_of` value fail this)."""
    stats = {"08LD001": {"discharge": {"years": 115}, "level": {"years": 7}}}
    assert roster({"A": [("08LD001", 9.0)]}, stats) == {"A": [("08LD001", 9.0, 115, 7, 0, 9.0)]}


def test_a_dams_gauge_carries_its_mark_and_the_land_it_drains_in_the_group():
    """(T1857) The Columbia at Birchbank: 87,390 km2, of which a small part lies in the Lower Arrow Lake group."""
    got = roster({"LARL": [("big", 87_390.0), ("mid", 1230.0)]}, YEARS, {"big"}, {("LARL", "big"): 2100.0})
    assert got == {"LARL": [("big", 87_390.0, 40, 40, 1, 2100.0), ("mid", 1230.0, 40, 40, 0, 1230.0)]}


def test_only_the_groups_with_both_kinds_of_gauge_are_measured():
    gauged = {"A": [("dam", 9.0), ("free", 1.0)], "B": [("dam", 9.0)], "C": [("free", 1.0), ("other", 2.0)]}
    assert groups_to_measure(gauged, {"dam"}) == ["A"]


def test_the_land_inside_is_told_from_the_streams():
    group_of = {"a1": "A", "a2": "A", "a3": "A", "b1": "B"}
    length = {"a1": 100.0, "a2": 300.0, "a3": 600.0, "b1": 9000.0}
    above = {"river": ["a1", "a2", "b1"], "creek": ["a3"], "small": ["a2"]}
    gauged = {"A": [("river", 5000.0), ("creek", 640.0), ("small", 20.0), ("unplaced", 7.0)]}
    # the river: 400 of the group's 1,000 m of stream, of 1,000 km2; the creek starts in it: its own published land; the
    # third too; a gauge with no place on the network is left to `roster`, which takes its published land
    assert land_inside(gauged, {"A": 1000.0}, group_of, above, length) == {
        ("A", "river"): 400.0, ("A", "creek"): 640.0, ("A", "small"): 20.0}
    # never more than the gauge's published land
    assert land_inside({"A": [("river", 50.0)]}, {"A": 1000.0}, group_of, above, length) == {("A", "river"): 50.0}


def test_a_piece_nobody_drew_has_no_length_and_no_group():
    """The Chilliwack's top piece: measured 22 km, its line ends where it begins, so its shape is a point."""
    import geopandas as gpd
    from types import SimpleNamespace as N

    from shapely.geometry import LineString, MultiLineString, Point, box

    def node(kind, m):
        return N(kind=N(value=kind), length_m=m, up_m=0, down_m=0)

    graph = N(nodes={"drawn": node("stream", 40.0), "two": node("stream", 20.0), "undrawn": node("stream", 22_425.0),
                     "nowhere": node("stream", 5.0), "lake": node("lake", 0.0)})
    geoms = {"drawn": LineString([(10, 10), (10, 50)]), "two": MultiLineString([[(20, 10), (20, 20)], [(20, 30), (20, 40)]]),
             "undrawn": Point(10, 50), "lake": box(0, 0, 5, 5)}
    frame = gpd.GeoDataFrame({"basin_id": ["A"]}, geometry=[box(0, 0, 100, 100)], crs=3005)
    assert sections_in_groups(graph, geoms, frame) == ({"drawn": "A", "two": "A"}, {"drawn": 40.0, "two": 20.0})
