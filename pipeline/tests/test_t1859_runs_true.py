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


# ---- a run stays where DFO has seen its fish (owner 2026-12-28) -------------------------------------------------------------

LAKE, OUT = 500, "100-200000"
INFLOWS = {1: "100-200000-600000", 2: "100-200000-700000", 3: "100-200000-800000"}


def _psf(cuid, name, species="Sockeye"):
    return TimedRun(key=f"psf:{cuid}", source="psf", species=species, slot=species, name=name, label=None,
                    curve=tuple([100] * PENTADS), peak=None, window=None, cuid=cuid)


def _dfo(gfe, name, wsc, species="Sockeye", label=None):
    return TimedRun(key=f"dfo:{gfe}:{species}:-", source="dfo", species=species, slot=species, name=name, label=label,
                    curve=tuple([100] * PENTADS), peak=None, window=None, years=5, first_year=2000, last_year=2010, wsc=wsc)


def _lake_with_creeks():
    """The sea <- 1 <- 10 (the lake's outflow) <- the lake <- three creeks of two pieces: 101 the mouth, 102 above it, and so on;
    400 is a creek of another river, below the lake."""
    rows = {1: (BIG, "B", 0, 200_000, 9, []), 10: (OUT, "N", 0, 5_000, 6, [1]), LAKE: (OUT, "", 0, 0, 0, [10]),
            400: (EAST, "E", 0, 5_000, 5, [1])}
    for i, code in INFLOWS.items():
        rows[100 * i + 1] = (code, f"I{i}", 0, 1_000, 5, [LAKE])
        rows[100 * i + 2] = (code, f"I{i}", 1_000, 9_000, 5, [100 * i + 1])
    a = atlas(rows, lakes=[LAKE])
    a.names.update({s: frozenset() for s in rows})
    a.names.update({s: frozenset({n}) for n, ss in {"scotch creek": (101, 102), "eagle river": (201, 202), "far creek": (400,)}.items()
                    for s in ss})
    a.point.update({s: (0.0, 0.0) for s in rows})
    return a


def _bound(monkeypatch, a, psf, dfo, areas):
    monkeypatch.setattr(B, "in_polygons", lambda points, polygons: areas)
    per, report = B.bind(a, psf, dfo, {})
    runs = [*psf, *dfo]
    return {s: {(runs[i].key, B.RELATIONS[rel]) for i, rel in v if runs[i].source == "psf"} for s, v in per.items()}, report


def test_a_lakes_sockeye_go_up_the_river_dfo_saw_them_in(monkeypatch):
    """PSF's sockeye area is the lake and its shore: Scotch Creek and the Washwash lie outside it, and had no run."""
    a = _lake_with_creeks()
    got, report = _bound(monkeypatch, a, [_psf(7, "Shuswap")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1]), _dfo(2, "FAR CREEK", EAST)],
                         {7: {LAKE, 10}})
    assert got[101] == got[102] == got[LAKE] == {("psf:7", "spawning")}
    assert 201 not in got, "no DFO survey: nothing says that the sockeye are there"
    assert got[400] == set(), "a river that does not run into the lake"
    assert report["psf_sections_dfo_saw"] == {"psf:7": 2}


def test_only_the_run_dfo_names(monkeypatch):
    """The creeks of the Early Stuart have no summer run. A west coast "fall" says nothing."""
    a, two = _lake_with_creeks(), [_psf(7, "Stuart-Early Stuart (cyclic)"), _psf(8, "Stuart-Summer (cyclic)")]
    both = {("psf:7", "spawning"), ("psf:8", "spawning")}
    for label, want in (("Early Stuart", {("psf:7", "spawning")}), ("summer", {("psf:8", "spawning")}), ("late", set()),
                        ("fall", both), (None, both)):
        got, _ = _bound(monkeypatch, a, two, [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label=label)], {7: {LAKE, 10}, 8: {LAKE, 10}})
        assert got[102] == want, label


def test_a_bent_lake_is_the_areas_by_its_streams(monkeypatch):
    """The middle of Owikeno Lake lies on a shore outside the area. The nearest area below would be the outflow's."""
    a = _lake_with_creeks()
    areas = {7: {301, 302}, 8: {10}}
    got, _ = _bound(monkeypatch, a, [_psf(7, "Owikeno"), _psf(8, "Wannock")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], areas)
    assert got[102] == set(), "one of three streams: not its lake, and an area with no lake in it is no lake's sockeye"
    areas[7] |= {201, 202}
    got, _ = _bound(monkeypatch, a, [_psf(7, "Owikeno"), _psf(8, "Wannock")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], areas)
    assert got[102] == {("psf:7", "spawning")}


def test_a_small_creek_dfo_saw_takes_its_own_areas_run_and_no_neighbours(monkeypatch):
    a = _lake_with_creeks()
    for s in (101, 102):
        a.order[s] = 1
    seen = [_dfo(1, "SCOTCH CREEK", INFLOWS[1], "Coho")]
    # 7 holds the long upper piece, 8 the short one at the mouth: the creek lies in 7
    got, _ = _bound(monkeypatch, a, [_psf(7, "Home", "Coho"), _psf(8, "Next", "Coho")], seen, {7: {102, 10}, 8: {101, 400}})
    assert got[101] == got[102] == {("psf:7", "spawning")}
    # the same creek without a survey, and a run of another fish: nothing
    got, _ = _bound(monkeypatch, a, [_psf(7, "Home", "Coho")], [], {7: {102, 10}})
    assert 102 not in got
    got, _ = _bound(monkeypatch, a, [_psf(7, "Home", "Chum")], seen, {7: {102, 10}})
    assert got[102] == set()


def test_a_neighbours_run_does_not_come_back(monkeypatch):
    """The Quesnel: DFO sees coho there, and the North Thompson's area holds a corner of it. The run stays away."""
    a, inside = _two_rivers(4)
    a.point.update({s: (0.0, 0.0) for s in a.sids})
    a.names.update({s: frozenset({"quesnel river"}) if a.wsc[s] == EAST else frozenset() for s in a.sids})
    got, report = _bound(monkeypatch, a, [_psf(7, "North Thompson", "Coho")], [_dfo(1, "QUESNEL RIVER", EAST, "Coho")], {7: inside})
    assert got[1000] == got[1299] == set() and report["psf_sections_dfo_saw"] == {}


def test_a_creek_in_the_corner_does_not_bring_the_run_back_down_the_river(monkeypatch):
    """One small creek with a coho survey lies in the corner of the Quesnel that the North Thompson's area holds."""
    a, inside = _two_rivers(4)
    creek = 5000
    a.sids.append(creek)
    a.wsc[creek], a.order[creek], a.length_m[creek], a.down[creek] = f"{EAST}-900000", 1, 500, [1298]
    a.point.update({s: (0.0, 0.0) for s in a.sids})
    a.names.update({s: frozenset() for s in a.sids})
    a.names[creek] = frozenset({"corner creek"})
    seen = [_dfo(1, "CORNER CREEK", a.wsc[creek], "Coho")]
    got, _ = _bound(monkeypatch, a, [_psf(7, "North Thompson", "Coho")], seen, {7: inside | {creek}})
    assert got[creek] == set() and not any(1000 <= s < 1300 for s in got)
    # the same creek on the run's own river takes it
    a.wsc[creek], a.down[creek] = f"{NORTH}-900000", [100]
    seen = [_dfo(1, "CORNER CREEK", a.wsc[creek], "Coho")]
    got, _ = _bound(monkeypatch, a, [_psf(7, "North Thompson", "Coho")], seen, {7: inside | {creek}})
    assert got[creek] == {("psf:7", "spawning")}


def test_only_the_bare_pieces_take_a_run_and_its_way_down_is_painted(monkeypatch):
    a = _lake_with_creeks()
    # the lower piece is in the area already: the upper one takes that run, and no other changes
    got, report = _bound(monkeypatch, a, [_psf(7, "Shuswap")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {LAKE, 10, 101}})
    assert got[101] == got[102] == {("psf:7", "spawning")} and report["psf_sections_dfo_saw"] == {"psf:7": 1}
    # DFO saw them in the upper piece alone: the piece between it and the lake is on their way
    a.names[101] = frozenset({"other name"})
    got, _ = _bound(monkeypatch, a, [_psf(7, "Shuswap")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {LAKE, 10}})
    assert (got[102], got[101]) == ({("psf:7", "spawning")}, {("psf:7", "passage")})
    # a stream that has a run of its own keeps it alone
    got, _ = _bound(monkeypatch, a, [_psf(7, "Shuswap"), _psf(8, "Own")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])],
                    {7: {LAKE, 10}, 8: {101, 102}})
    assert got[102] == {("psf:8", "spawning")}


def test_only_sockeye_follow_the_lake(monkeypatch):
    a = _lake_with_creeks()
    got, _ = _bound(monkeypatch, a, [_psf(7, "Lake", "Coho"), _psf(8, "Lake")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1], "Coho")],
                    {7: {LAKE, 10}, 8: {LAKE, 10}})
    assert got[101] == got[102] == set()


def test_two_streams_do_not_make_a_lake_an_areas():
    a = _lake_with_creeks()
    up = B.lake_inflows(a)
    assert up == {LAKE: [101, 201, 301]}
    assert B.with_its_lakes({201, 301}, up) == {201, 301, LAKE} and B.with_its_lakes({301}, up) == {301}
    a.order[101] = 2
    assert B.lake_inflows(a) == {}


def test_a_lake_whose_middle_is_on_land_says_spawning(monkeypatch):
    """Takla, Owikeno, Long and Nitinat Lake said "Passes through here"."""
    a = _lake_with_creeks()
    got, _ = _bound(monkeypatch, a, [_psf(7, "Nitinat", "Coho")], [], {7: {101, 102, 201, 202, 301, 302}})
    assert got[LAKE] == {("psf:7", "spawning")} and got[10] == {("psf:7", "passage")}


def test_a_run_that_only_passed_spawns_where_dfo_saw_it(monkeypatch):
    """The Washwash: its top is in the area, so the run passed down the river DFO counts it in."""
    a = _lake_with_creeks()
    a.names[102] = frozenset({"other name"})
    got, _ = _bound(monkeypatch, a, [_psf(7, "Owikeno")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {LAKE, 10, 102}})
    assert got[101] == {("psf:7", "spawning")}


def test_a_run_of_another_name_on_its_way_does_not_stand_in(monkeypatch):
    """The Adams: the early summer run passes, and DFO counts the late one in the river."""
    a = _lake_with_creeks()
    a.names[102] = frozenset({"other name"})
    got, _ = _bound(monkeypatch, a, [_psf(7, "Shuswap-Late"), _psf(8, "Adams-Early Summer")],
                    [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label="late")], {7: {LAKE, 10}, 8: {102}})
    assert got[101] == {("psf:7", "spawning"), ("psf:8", "passage")}


def _edge(top, others, extra=()):
    """`_two_rivers` with the east river another run's from its section `others` up, and `top` sections of it the first run's,
    on a side branch (sids 3000..) that joins it at section 250."""
    a, own = _two_rivers(0)
    side = f"{EAST}-800000"
    for i in range(top):
        a.sids.append(3000 + i)
        a.order[3000 + i], a.wsc[3000 + i], a.blk[3000 + i] = 3, side, "S"
        a.m0[3000 + i], a.m1[3000 + i], a.length_m[3000 + i] = i, i + 1, 1
        a.down[3000 + i] = [2999 + i] if i else [1250]
    a.point.update({s: (0.0, 0.0) for s in a.sids})
    return a, own | {3000 + i for i in range(top)} | set(extra), {1000 + i for i in range(others, 300)}


def test_a_run_with_an_edge_on_anothers_river_does_not_go_down_it(monkeypatch):
    """The early Stikine chinook had one section above the Iskut, which is the late run's."""
    two = [_psf(7, "Early", "Chinook"), _psf(8, "Late", "Chinook")]
    down = {s for s in range(1000, 1251)}

    def early(top, others, extra=(), runs=two):
        a, mine, theirs = _edge(top, others, extra)
        got, _ = _bound(monkeypatch, a, runs, [], {7: mine, 8: theirs})
        return {s for s in down if any(k == "psf:7" for k, _ in got.get(s, ()))}
    assert early(4, 0) == set()
    # also where the river's mouth runs back into the run's area
    assert early(4, 0, extra=[2]) == set()
    # the late run holds 36 sections, under ten times the early one's 4 (whose own do not count): no edge
    assert early(4, 264, extra=[2]) == down
    # 12 sections are more than a fiftieth of the river
    assert early(12, 0) == down
    # a river whose mouth it holds
    assert early(4, 0, extra=[1000]) == down


def test_what_makes_an_edge():
    """Each limit alone, on a river with 1,000 spawnable sections: the run has 10 there and 90 elsewhere."""
    trib, small = f"{EAST}-100000", f"{EAST}-200000"

    def edge(n=10, tot=100, others=100, spawnable=1000, seeds=(5,), mouth=1, above=None, sizes=None):
        return B.edge_only(EAST, {EAST: n, **(above or {})}, tot, set(seeds), {EAST: mouth}, {EAST: spawnable, **(sizes or {})}, {EAST: others})
    assert edge()
    assert edge(n=1, others=10, spawnable=5) and not edge(n=2, spawnable=5), "one section is an edge of any river"
    assert edge(spawnable=500) and not edge(spawnable=499), "a fiftieth of the river"
    assert edge(tot=40) and not edge(tot=39), "a quarter of the run"
    assert edge(others=100) and not edge(others=99), "ten times as many of the others"
    assert not edge(seeds=(1, 5)), "it holds the mouth"
    # a whole tributary is the run's own water (the Portland coho on the Kincolith); a part of one, or a small one, is not
    assert not edge(above={trib: 10}, sizes={trib: 11})
    assert edge(above={trib: 10}, sizes={trib: 12}) and edge(above={small: 9}, sizes={small: 9})


def _river_through_a_lake():
    """Scotch Creek's code goes on above a small lake (600) of its own: 103 flows into that lake, which flows into 102."""
    a = _lake_with_creeks()
    code = INFLOWS[1]
    a.sids += [600, 103]
    a.lake.add(600)
    a.wsc.update({600: code, 103: code})
    a.blk.update({600: "", 103: "I1"})
    a.m0.update({600: 0, 103: 9_000})
    a.m1.update({600: 0, 103: 12_000})
    a.order.update({600: 0, 103: 5})
    a.length_m.update({600: 0, 103: 3_000})
    a.down.update({600: [102], 103: [600]})
    a.point.update({600: (0.0, 0.0), 103: (0.0, 0.0)})
    a.names.update({600: frozenset(), 103: frozenset({"scotch creek"})})
    return a


def test_a_lakes_sockeye_stay_below_another_lakes_area(monkeypatch):
    """The Widgeon's sockeye were put on the upper Pitt: one code, and Pitt Lake's own run in between."""
    a = _river_through_a_lake()
    got, _ = _bound(monkeypatch, a, [_psf(7, "Low"), _psf(8, "High-Late")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label="summer")],
                    {7: {LAKE, 10}, 8: {600}})
    assert ("psf:7", "spawning") in got[101] and ("psf:7", "spawning") in got[102]
    assert got[103] == set() and got[600] == {("psf:8", "spawning")}


def test_the_streams_own_area_does_not_reach_over_another_runs_lake(monkeypatch):
    """The Harrison: its river-type sockeye hold the river below the lake, and the code goes on at the lake's head."""
    a = _river_through_a_lake()
    seen = [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label="summer")]
    areas = {7: {101, 102}, 8: {600}}
    got, _ = _bound(monkeypatch, a, [_psf(7, "River"), _psf(8, "Lake-Late")], seen, areas)
    assert got[103] == set() and ("psf:7", "spawning") in got[102] and got[600] == {("psf:8", "spawning")}
    # with no other run's lake between, the whole stream is its own
    got, _ = _bound(monkeypatch, a, [_psf(7, "River")], seen, {7: {101, 102}})
    assert got[103] == {("psf:7", "spawning")}


def test_what_the_streams_own_area_leaves_goes_to_the_lake_below_it(monkeypatch):
    a = _river_through_a_lake()
    got, _ = _bound(monkeypatch, a, [_psf(7, "River"), _psf(8, "Lake")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {101, 102}, 8: {600}})
    assert got[103] == {("psf:8", "spawning")}
    # also where the area gives its run to another piece: here a trickle on the side, inside the area
    a.sids.append(104)
    for of, v in ((a.wsc, INFLOWS[1]), (a.blk, "side"), (a.m0, 0), (a.m1, 300), (a.order, 1), (a.length_m, 300), (a.point, (0.0, 0.0)),
                  (a.names, frozenset({"scotch creek"}))):
        of[104] = v
    got, _ = _bound(monkeypatch, a, [_psf(7, "River"), _psf(8, "Lake")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {101, 102, 104}, 8: {600}})
    assert (got[103], got[104]) == ({("psf:8", "spawning")}, {("psf:7", "spawning")})


def test_the_areas_own_pieces_and_other_fish_ask_no_lake(monkeypatch):
    a = _river_through_a_lake()
    # the top piece is a trickle inside the area: the lake below it takes nothing from the area
    a.order[103] = 1
    seen = [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label="summer")]
    got, _ = _bound(monkeypatch, a, [_psf(7, "River"), _psf(8, "Lake-Late")], seen, {7: {101, 102, 103}, 8: {600}})
    assert ("psf:7", "spawning") in got[103]
    # coho do not care whose sockeye use the lake
    got, _ = _bound(monkeypatch, a, [_psf(7, "River", "Coho"), _psf(8, "Lake")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1], "Coho")],
                    {7: {101, 102}, 8: {600}})
    assert got[103] == {("psf:7", "spawning")}


def test_the_areas_own_reach_comes_before_a_lake_further_down(monkeypatch):
    """The top piece runs into its own area first, and only then into the other run's lake."""
    a = _lake_with_creeks()
    a.sids.append(103)
    for of, v in ((a.wsc, INFLOWS[1]), (a.blk, "I1"), (a.m0, 9_000), (a.m1, 10_000), (a.order, 5), (a.length_m, 1_000), (a.down, [102]),
                  (a.point, (0.0, 0.0)), (a.names, frozenset({"scotch creek"}))):
        of[103] = v
    seen = [_dfo(1, "SCOTCH CREEK", INFLOWS[1], label="summer")]
    got, _ = _bound(monkeypatch, a, [_psf(7, "River"), _psf(8, "Lake-Late")], seen, {7: {101, 102}, 8: {LAKE, 10}})
    assert got[103] == {("psf:7", "spawning")}


def test_two_runs_that_share_a_lake_both_spawn_where_both_only_passed(monkeypatch):
    a = _lake_with_creeks()
    a.names[102] = frozenset({"other name"})
    got, _ = _bound(monkeypatch, a, [_psf(7, "One"), _psf(8, "Two")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])],
                    {7: {LAKE, 10, 102}, 8: {LAKE, 10, 102}})
    assert got[101] == {("psf:7", "spawning"), ("psf:8", "spawning")}


def test_a_piece_that_comes_to_no_lake_goes_with_its_stream(monkeypatch):
    """The Kimsquit below its lake, and a side channel of Scotch Creek that leads nowhere."""
    a = _lake_with_creeks()
    a.sids.append(104)
    for of, v in ((a.wsc, INFLOWS[1]), (a.blk, "side"), (a.m0, 0), (a.m1, 300), (a.order, 5), (a.length_m, 300), (a.point, (0.0, 0.0)),
                  (a.names, frozenset({"scotch creek"}))):
        of[104] = v
    got, _ = _bound(monkeypatch, a, [_psf(7, "Shuswap")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {LAKE, 10}})
    assert got[104] == got[102] == {("psf:7", "spawning")}
    # the river below the lake: the run only passed it, and DFO counts it there
    a.names[10] = frozenset({"kimsquit river"})
    got, _ = _bound(monkeypatch, a, [_psf(7, "Kimsquit")], [_dfo(1, "KIMSQUIT RIVER", OUT)], {7: {LAKE, 101, 102}})
    assert got[10] == {("psf:7", "passage")}, "no surveyed piece comes down to the lake: it stays a passage"


def test_a_run_that_spawns_in_part_of_a_stream_goes_on_passing_the_rest(monkeypatch):
    """Only a run that passes the WHOLE stream becomes a spawning one there: the area says where the others spawn."""
    a = _lake_with_creeks()
    got, _ = _bound(monkeypatch, a, [_psf(7, "Owikeno")], [_dfo(1, "SCOTCH CREEK", INFLOWS[1])], {7: {LAKE, 10, 102}})
    assert (got[102], got[101]) == ({("psf:7", "spawning")}, {("psf:7", "passage")})


def test_dfos_other_code_for_a_stream_finds_it_by_name_and_place(monkeypatch):
    """NuSEDS has another code for Slesse Creek than the FWA."""
    import dataclasses
    a = _lake_with_creeks()
    a.point.update({201: (-121.0, 49.0), 202: (-121.0, 49.1), 400: (-121.0, 49.5)})
    a.names[400] = frozenset({"eagle river"})

    def seen(name, lat, code="100-999999"):
        r = dataclasses.replace(_dfo(1, name, code, "Coho"), lon=-121.0, lat=lat)
        monkeypatch.setattr(B, "in_polygons", lambda points, polygons: {})
        return set(B.bind(a, [], [r], {})[0])
    assert seen("EAGLE RIVER", 49.0) == {201, 202}, "the nearest of two streams of that name, whole"
    assert seen("EAGLE RIVER", 48.8) == set(), "too far"
    assert seen("EAGLE RIVER - SHORE", 49.0) == set(), "a beach of the lake is not the river"
