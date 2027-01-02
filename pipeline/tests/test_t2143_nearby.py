"""(T2143) THE GAUGES NEARBY: who gets a list, who may speak in it, and the file the app reads (`nearby.py`, `paint.encode_near`)."""
from __future__ import annotations

import sqlite3

import pytest

from pipeline.deliver.release import paint
from pipeline.gauges.consume import nearby as nb
from pipeline.gauges.consume.nearby import Gauge
from pipeline.gauges.consume.panels import Member as Donor
from pipeline.gauges.consume.panels import Panels
from pipeline.tests.test_build_panels import AREA, E, N, g

KM = 1000.0


def gauge(st, km, area=100.0, river="", own=False, years=30):
    return Gauge(st, km * KM, 0.0, area, years, river, own)


def donor(st, area=100.0, *, same=False, lead=False, years=30):
    fields = {"station": st, "role": "up", "area_km2": area, "years": (years, 0), "regulated": False, "same_river": same, "lead": lead}
    return Donor(**fields)


# ------------------------------------------------------------------ the weight and the list

def test_the_weight_is_the_tested_one():
    assert nb.weight(0, 1) == 1
    assert nb.weight(25, 1) == pytest.approx(0.36788, abs=1e-5)
    assert nb.weight(0, 10) == nb.weight(0, 0.1) == pytest.approx(0.36788, abs=1e-5)


def test_near_and_like_in_size_count_most_and_far_ones_not_at_all():
    got = {m.station: m.share for m in nb.pick(0, 0, 100, "", [gauge("NEAR", 5), gauge("FAR", 40), gauge("BIG", 5, 1000), gauge("OUT", 201)])}
    assert got == {"NEAR": 15, "FAR": 4, "BIG": 6}


def test_the_same_river_has_shares_of_its_own_and_room_in_the_list():
    same = [gauge(f"S{i}", 100 + i, river="R") for i in range(6)]
    other = [gauge(f"O{i:02}", 5 + i) for i in range(20)]
    got = nb.pick(0, 0, 100, "R", same + other)
    assert [m.station for m in got if m.same_river] == ["S0", "S1", "S2", "S3"]
    assert len(got) == nb.LISTED
    assert max(m.share for m in got if m.same_river) == max(m.share for m in got if not m.same_river) == nb.STEPS


def test_a_gauge_hydat_calls_regulated_speaks_for_its_own_river_only():
    gs = [gauge("LICENCE", 5, river="R", own=True), gauge("FREE", 6)]
    assert [m.station for m in nb.pick(0, 0, 100, "OTHER", gs)] == ["FREE"]
    assert [(m.station, m.same_river) for m in nb.pick(0, 0, 100, "R", gs)] == [("FREE", False), ("LICENCE", True)]


def test_and_only_where_the_river_is_about_its_size():
    gs = [gauge("LICENCE", 5, area=1001, river="R", own=True), gauge("FREE", 6)]
    assert [m.station for m in nb.pick(0, 0, 100, "R", gs)] == ["FREE"]


# ------------------------------------------------------------------ who gets one

@pytest.mark.parametrize("panel, own, want", [
    (None, (), True),
    ((donor("A", 999),), (), False),                    # under 10 times bigger: it fits
    ((donor("A", 1001),), (), True),
    ((donor("A", 9.9),), (), True),                     # and over 10 times smaller
    ((donor("A", 5000, same=True),), (), False),        # its own water's gauge, whatever its size
    ((donor("A", 5000, lead=True),), (), False),
    ((donor("A", 5000),), ("A",), False),
    ((donor("A", 100, years=2),), (), True),            # no flow record: Level only
])
def test_only_a_section_no_gauge_fits_wants_one(panel, own, want):
    assert nb.wants(panel, 100.0, own) is want


WATERS = {"top": "gnis:a", "low": "gnis:a", "own": "gnis:b", "side": "gnis:a-side", "pond": "wbk:1"}
KINDS = {"gnis:a": "stream", "gnis:b": "stream", "gnis:a-side": "stream", "wbk:1": "lake"}


def built(panels=None, *, gauged=(), follows=None, dammed=None, gauges=None, continues=(), speaking=(), most=True):
    graph = g([N("top", 90), N("low", 100), N("own", 100, wsc="200"), N("side", 3), N("pond", 50, kind="lake")],
              [E("top", "low"), E("side", "low")])
    dammed = {s: frozenset({d}) for s, d in (dammed or {}).items()}
    return nb.build(graph, AREA, panels or Panels({}, {}), gauges if gauges is not None else [gauge("G1", 5), gauge("G2", 30)],
                    xy={s: (0.0, 0.0) for s in graph.nodes}, water_of=dict(WATERS), kind_of=KINDS, gauged=set(gauged),
                    follows=follows or {}, dammed=dammed, mostly=dammed if most else {}, speaking=dict(speaking), continues=continues)


def fits():
    p = Panels({}, {})
    p.members[7], p.by_section["own"] = (donor("MINE", same=True),), (7, 100.0)
    return p


def test_a_river_with_its_own_gauge_and_a_lake_get_none():
    got = built(fits(), gauged=("gnis:b",)).by_section
    assert "own" not in got and "pond" not in got
    assert {s: alone for s, (_p, _a, alone) in got.items()} == {"top": True, "low": True, "side": True}


def test_a_river_with_a_gauge_elsewhere_on_it_is_never_called_without_one():
    got = built(gauged=("gnis:a",)).by_section
    assert [got["top"][2], got["low"][2], got["own"][2]] == [False, False, True]


def test_below_a_big_dam_other_rivers_say_nothing():
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("SMALL", 1),), (1, 100.0)
    got = built(p, dammed={"top": "D", "low": "D"})
    assert got.by_section["top"] == (0, 90.0, True)         # it had no answer, and now says why
    assert got.by_section["low"] == (0, 100.0, True)        # its unfit panel stops speaking for flow
    assert got.members[0] == ()


def test_below_a_big_dam_another_rivers_gauge_of_its_size_says_nothing_either():
    """(T2216) The Slocan for the lower Kootenay. MUTATION: ask `wants` before the dam."""
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("SLOCAN", 50),), (1, 100.0)
    assert "low" not in built(p).by_section                 # without a dam the panel stays
    assert built(p, dammed={"low": "D"}).by_section["low"][0] == 0


def test_below_a_big_dam_the_rivers_own_gauge_speaks_only_while_it_transmits():
    """(T2216) Corra Linn's gauge (08NJ158) sends no readings, so its tributaries spoke for it. MUTATION: drop `speaking`."""
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("OWN", 99, same=True), donor("SLOCAN", 50)), (1, 100.0)
    assert built(p, dammed={"low": "D"}, speaking={"SLOCAN": "side"}).by_section["low"][0] == 0
    assert "low" not in built(p, dammed={"low": "D"}, speaking={"OWN": "low"}).by_section
    # a level alone is no flow
    p.members[1] = (donor("OWN", 99, same=True, years=2), donor("SLOCAN", 50))
    assert built(p, dammed={"low": "D"}, speaking={"OWN": "low"}).by_section["low"][0] == 0


def test_a_fitting_panel_stays_where_the_dam_holds_less_than_half_the_water():
    """(T2216 review) The Squamish (28 % behind the Cheakamus dam) and the Stamp (39 %) keep their gauges. MUTATION: ask `dammed` alone."""
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("ELAHO", 50),), (1, 100.0)
    assert "low" not in built(p, dammed={"low": "D"}, most=False, speaking={"ELAHO": "top"}).by_section
    p.members[1] = (donor("SMALL", 1),)
    assert built(p, dammed={"low": "D"}, most=False).by_section["low"][0] == 0        # one that does not fit: T2143's rule


def test_a_gauge_below_the_same_dam_speaks_whatever_its_rivers_name():
    """(T2216 review) The Puntledge's gauge for the Courtenay. Silent, or below another dam, it does not."""
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("PUNTLEDGE", 90),), (1, 100.0)
    said = lambda dams, **kw: built(p, dammed=dams, **kw).by_section.get("low", (None,))[0]  # noqa: E731
    assert said({"low": "D", "top": "D"}, speaking={"PUNTLEDGE": "top"}) is None
    assert said({"low": "D", "top": "D"}) == 0
    assert said({"low": "D", "top": "E"}, speaking={"PUNTLEDGE": "top"}) == 0


def test_a_side_channel_of_a_dammed_river_says_the_dam_too():
    p = Panels({}, {})
    p.members[1], p.by_section["low"], p.by_section["side"] = (donor("SLOCAN", 20),), (1, 100.0), (1, 3.0)
    assert built(p, dammed={"low": "D"}, follows={"side": "low"}).by_section["side"][0] == 0


def test_list_0_is_kept_for_dams():
    """The app words it "Below a dam.": a river with an unfit panel and no gauge in reach stops the build instead."""
    p = Panels({}, {})
    p.members[1], p.by_section["low"] = (donor("SMALL", 1),), (1, 100.0)
    with pytest.raises(ValueError, match="low has a panel that does not fit"):
        built(p, gauges=[gauge("OUT", 500)])


def test_the_pend_d_oreille_enters_below_boundary_dam():
    """Every dam abroad must find its river, by watershed code, at the border."""
    from pyproj import Transformer
    from shapely.geometry import LineString as L
    x, y = Transformer.from_crs("EPSG:4326", "EPSG:3005", always_xy=True).transform(-117.35332, 49.0)
    graph = g([N("top", 65000, wsc="300-602565"), N("trib", 5, wsc="300-602565-1")], [E("trib", "top")])
    geoms = {"top": L([(x, y), (x, y + 900)]), "trib": L([(x + 10, y), (x + 900, y)])}
    assert nb.dam_sections(graph, geoms, AREA, []) == ({"top": "Boundary Dam"}, ["Libby Dam"])


def test_a_side_channel_takes_its_rivers_list_and_size():
    got = built(follows={"side": "low"}).by_section
    assert got["side"][:2] == got["low"][:2]


def test_with_no_gauge_in_reach_a_stream_stays_without_an_answer():
    assert built(gauges=[gauge("OUT", 500)]).by_section == {}


def test_a_dam_governs_until_its_land_is_under_a_fifth():
    graph = g([N("above", 80), N("dam", 100), N("mid", 499), N("wide", 501), N("creek", 5)],
              [E("above", "dam"), E("dam", "mid"), E("mid", "wide"), E("creek", "mid")])
    assert nb.below_dams(graph, AREA, {"dam": "Big"}) == {"dam": {"Big"}, "mid": {"Big"}}
    assert set(nb.below_dams(graph, AREA, {"dam": "Big"}, nb.DAM_MOST)) == {"dam"}
    both = nb.below_dams(graph, AREA, {"above": "Upper", "dam": "Big"})
    assert both["dam"] == {"Upper", "Big"}


def test_a_gauge_on_the_river_under_another_name_is_not_no_gauge():
    """The gauge stands on a lake of the same watershed code: another water in the registry, the same river to the reader."""
    got = built(gauges=[gauge("LAKE", 5, river="100-000000"), gauge("G2", 30)], gauged=("wbk:1",))
    assert got.by_section["low"][2] is False and got.by_section["own"][2] is True


def test_a_gauge_on_the_same_water_under_another_watershed_code_is_on_the_same_river():
    """One river can hold more than one code; then its own gauge speaks first, and is not called another river's."""
    mine = Gauge("MINE", 5 * KM, 0.0, 100.0, 30, "999-000000", True, "gnis:a")
    got = built(gauges=[mine, gauge("G2", 30)], gauged=("gnis:a",))
    lists = {s: {m.station: m.same_river for m in got.members[got.by_section[s][0]]} for s in ("low", "own")}
    assert lists == {"low": {"MINE": True, "G2": False}, "own": {"G2": False}}
    assert got.by_section["low"][2] is False
    # and across a name change: the river goes on under the other name
    on = built(gauges=[mine, gauge("G2", 30)], gauged=("gnis:a",), continues=(("gnis:a", "gnis:b"),))
    assert {m.station: m.same_river for m in on.members[on.by_section["own"][0]]} == {"MINE": True, "G2": False}


def test_a_side_channel_of_a_gauged_river_is_not_called_without_one():
    assert built(follows={"side": "low"}, gauged=("gnis:a",)).by_section["side"][2] is False


def test_a_creeks_dam_beside_a_big_river_is_the_creeks():
    from shapely.geometry import LineString as L
    graph = g([N("creek", 5), N("river", 9000)], [E("creek", "river")])
    geoms = {"creek": L([(0, 500), (0, 0)]), "river": L([(-900, 0), (900, 0)])}
    assert nb.dam_sections(graph, geoms, AREA, [("D", L([(-10, 20), (10, 20)]))], abroad=()) == ({"creek": "D"}, [])
    assert nb.dam_sections(graph, geoms, AREA, [("D", L([(500, -200), (520, -200)]))], abroad=()) == ({"river": "D"}, [])
    assert nb.dam_sections(graph, geoms, AREA, [("D", L([(-10, -400), (10, -400)]))], abroad=()) == ({}, ["D"])


# ------------------------------------------------------------------ the file

def bundle(rows, members, gauges):
    db = sqlite3.connect(":memory:")
    db.executescript("CREATE TABLE near_panel (sid, panel_id, area_km2, alone); CREATE TABLE near_member (panel_id, ord, station, same_river, share);"
                     "CREATE TABLE near_gauge (station, area_km2, years, regulated);")
    db.executemany("INSERT INTO near_panel VALUES (?,?,?,?)", rows)
    db.executemany("INSERT INTO near_member VALUES (?,?,?,?,?)", members)
    db.executemany("INSERT INTO near_gauge VALUES (?,?,?,?)", gauges)
    return db


def test_the_file_says_back_what_the_bundle_holds():
    db = bundle([(3, 1, 12.5, 1), (900, 2, 700.0, 0), (901, 0, 70000.0, 0)],
                [(1, 0, "08AA001", 0, 15), (1, 1, "08AA003", 1, 7), (2, 0, "08AA002", 0, 15)],
                [("08AA001", 10.0, 12, 0), ("08AA002", 650.5, 60, 1), ("08AA003", 5000.0, 33, 0)])
    got = paint.decode_near(paint.encode_near(db, 100.0, handles="0123456789abcdef"))
    assert got["handles"] == "0123456789abcdef"
    assert got["gauges"] == [("08AA001", 10.0, 12, 0), ("08AA002", 650.5, 60, 1), ("08AA003", 5000.0, 33, 0)]
    assert got["lists"] == {0: [], 1: [("08AA001", 0, 15), ("08AA003", 1, 7)], 2: [("08AA002", 0, 15)]}
    assert [(s, p, alone, small) for s, p, _a, alone, small in got["sections"]] == [(3, 1, 1, 0b10), (900, 2, 0, 0), (901, 0, 0, 0)]
    for (_s, _p, a, _n, _m), want in zip(got["sections"], (12.5, 700.0, 70000.0)):
        assert a == pytest.approx(want, rel=0.0251)


def test_the_file_says_back_lists_used_again_and_leaves_out_one_nobody_names():
    rows = [(5, 3, 900.0, 0), (6, 1, 0.004, 1), (7, 0, 3.0, 0), (9, 3, 30.0, 0), (400, 3, 95000.0, 1), (401, 1, 40.0, 0), (402, 0, 5.0, 0), (403, 3, 901.0, 0)]
    db = bundle(rows, [(1, 0, "A", 0, 15), (2, 0, "C", 0, 15), (3, 0, "B", 1, 9), (3, 1, "C", 0, 15)],
                [("A", 10.0, 12, 0), ("B", 650.5, 60, 1), ("C", 5000.0, 33, 0)])
    got = paint.decode_near(paint.encode_near(db, 50.0, handles="0123456789abcdef"))
    assert got["lists"] == {0: [], 1: [("B", 1, 9), ("C", 0, 15)], 2: [("A", 0, 15)]}
    assert [(s, p, alone) for s, p, _a, alone, _m in got["sections"]] == [(s, {3: 1, 1: 2, 0: 0}[p], alone) for s, p, _a, alone in rows]
    assert [m for *_r, m in got["sections"]] == [0, 1, 0, 0b10, 0, 0, 0, 0]
    for (_s, _p, a, _n, _m), (_s2, _p2, want, _n2) in zip(got["sections"], rows):
        assert a == pytest.approx(max(want, 0.01), rel=0.0251)


def test_a_section_with_a_list_that_is_not_there_is_refused():
    with pytest.raises(ValueError, match="names list 2"):
        paint.encode_near(bundle([(3, 2, 1.0, 0)], [(1, 0, "A", 0, 15)], [("A", 1.0, 10, 0)]), 100.0, handles="0123456789abcdef")


def test_a_bundle_from_before_the_tables_is_refused():
    with pytest.raises(ValueError, match="rebuild"):
        paint.encode_near(sqlite3.connect(":memory:"), 100.0, handles="0123456789abcdef")
