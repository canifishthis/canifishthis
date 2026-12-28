"""(T1859) Where a run spawns, which rivers it passes, and how far the sea is: on small made-up river systems. Codes are the
FWA's own shape: a group is how far up the river it joins, in millionths of that river's length."""
from __future__ import annotations

from pipeline.runtiming.feed import bind as B
from pipeline.runtiming.timing import PENTADS, TimedRun

BIG, NORTH, EAST, RILL = "100", "100-200000", "100-600000", "100-200000-500000"


def atlas(rows, lakes=()):
    """{sid: (code, blue line, m0, m1, order, [down])} -> an Atlas; `lakes` names the sids that are polygons."""
    return B.Atlas(sids=sorted(rows), lake=set(lakes), order={s: r[4] for s, r in rows.items()},
                   length_m={s: r[3] - r[2] for s, r in rows.items()}, wsc={s: r[0] for s, r in rows.items()},
                   blk={s: r[1] for s, r in rows.items()}, m0={s: r[2] for s, r in rows.items()},
                   m1={s: r[3] for s, r in rows.items()}, wbk={}, names={}, down={s: r[5] for s, r in rows.items() if r[5]},
                   item={}, point={}, handles="h", tile_version=None)


def test_the_sea_is_as_far_as_the_rivers_are_long():
    """r22-fish-1: a side channel that leads nowhere read as the sea, and the Nechako was "about 10 km" from it."""
    a = atlas({
        1: (BIG, "B", 0, 500_000, 9, []), 2: (BIG, "B", 500_000, 1_000_000, 9, [1]),
        # a side channel of the big river: the same code, its own line, and no way on
        3: (BIG, "side", 0, 4_000, 9, []),
        # the north river joins at 200 km; its lowest piece flows into the side channel first
        4: (NORTH, "N", 0, 30_000, 6, [3]), 5: (NORTH, "N", 30_000, 100_000, 6, [4]),
        # a lake on it, and a creek into the lake whose place on the river its code says
        6: (NORTH, "", 0, 0, 0, [5]), 7: (RILL, "R", 0, 8_000, 3, [6]),
    }, lakes=[6])
    assert B.km_to_sea(a) == {1: 500.0, 2: 1000.0, 4: 230.0, 5: 300.0, 6: 300.0, 7: 258.0}


def test_a_river_that_enters_from_abroad_counts_its_whole_length():
    """The Columbia's lowest piece in B.C. begins at 1,176 km of its own measure."""
    a = atlas({1: ("300", "C", 1_176_000, 1_900_000, 8, []), 2: ("300-500000", "O", 144_000, 200_000, 6, [])})
    assert B.km_to_sea(a) == {1: 1900.0, 2: 1150.0}


def test_no_distance_where_a_river_on_the_way_is_not_here():
    a = atlas({1: ("800-300000-100000", "Y", 0, 9_000, 4, []), 2: ("800", "Z", 0, 100_000, 8, [])})
    assert B.km_to_sea(a) == {2: 100.0}


def test_a_coastal_river_ends_at_its_second_group():
    a = atlas({1: ("920-252823", "K", 0, 47_000, 5, []), 2: ("920-252823-500000", "L", 0, 2_000, 3, [1])})
    assert B.km_to_sea(a) == {1: 47.0, 2: 25.5}


def test_a_pond_on_a_trickle_is_no_spawning_place():
    rows = {1: (NORTH, "N", 0, 9_000, 6, []), 2: (RILL, "R", 0, 500, 1, [1]), 3: (RILL, "", 0, 0, 0, [2]),
            4: (NORTH, "", 0, 0, 0, [1]), 5: (NORTH, "", 0, 0, 0, [4]), 6: (RILL, "", 0, 0, 0, [])}
    a = atlas(rows, lakes=[3, 4, 5, 6])
    # the pond on the trickle no; the lake on the river yes, and the one above it through it; a pond with no way out no
    assert B.spawning_places(set(rows), "Coho", a) == {1, 4, 5}
    # PSF names a sockeye CU for its one lake: with no bigger water in it, the lake stays
    assert (B.spawning_places({2, 3}, "Sockeye", a), B.spawning_places({2, 3}, "Coho", a)) == ({3}, set())


def _two_rivers(over_the_divide):
    """The north river (sids 10..), the CU's own, and the east one (sids 1000..) with `over_the_divide` sections of it inside."""
    rows = {1: (BIG, "B", 0, 200_000, 9, []), 2: (BIG, "B", 200_000, 1_000_000, 9, [1])}
    for i in range(300):
        rows[10 + i] = (NORTH, "N", i * 100, i * 100 + 100, 5, [9 + i] if i else [1])
        rows[1000 + i] = (EAST, "E", i * 100, i * 100 + 100, 5, [999 + i] if i else [2])
    return atlas(rows), {10 + i for i in range(300)} | {1299 - i for i in range(over_the_divide)}


def test_a_run_is_not_sent_down_the_river_over_the_divide():
    """r22-fish-3: the edge of the North Thompson coho's area crosses a divide, so the page of the Quesnel had them."""
    a, inside = _two_rivers(4)
    held = B.drop_river_spill(inside, a, B.spawnable_by_code(a))
    assert held == {10 + i for i in range(300)}
    assert B.passage(held, a.down, a.wsc) == {1}
    # a hundredth of the CU, and a tenth of that river: it is the CU's water too, and its run goes down it
    a, inside = _two_rivers(40)
    held = B.drop_river_spill(inside, a, B.spawnable_by_code(a))
    assert held == inside and B.passage(held, a.down, a.wsc) == {1, 2} | {1000 + i for i in range(260)}


def test_a_small_creek_that_runs_back_into_the_area_stays():
    """Three pieces of a creek stand outside the area (a simplified edge), its top and its mouth inside: not spill."""
    a, inside = _two_rivers(0)
    for i in range(60):
        a.sids.append(2000 + i)
        a.order[2000 + i], a.wsc[2000 + i] = 3, RILL
        a.down[2000 + i] = [1999 + i] if i else [160]
    inside |= {2057, 2058, 2059}
    assert B.drop_river_spill(inside, a, B.spawnable_by_code(a)) == inside


def test_the_report_names_the_runs_that_lost_sections_over_a_divide(monkeypatch):
    a, inside = _two_rivers(4)
    run = TimedRun(key="psf:7", source="psf", species="Coho", slot="Coho", name="North", label=None,
                   curve=tuple([100] * PENTADS), peak=None, window=None, cuid=7)
    a.point.update({s: (0.0, 0.0) for s in a.sids})
    monkeypatch.setattr(B, "in_polygons", lambda points, polygons: {7: inside})
    per, report = B.bind(a, [run], [], {7: object()})
    assert report["psf_sections_spilt_by_river"] == {"psf:7": 4}
    assert per[1] == {(0, B.PASSAGE)} and 2 not in per and 1299 not in per
