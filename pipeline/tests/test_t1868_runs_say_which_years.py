"""(T1868) When a DFO run is in the water: enough years, and not a run DFO no longer finds; and two runs of one site that
DFO tells apart by number only are two runs."""
from __future__ import annotations

from pipeline.runtiming.feed import bind as B
from pipeline.runtiming.feed import build as F
from pipeline.runtiming.timing import PENTADS, TimedRun
from pipeline.tests.test_t1859_runs_true import atlas


def run(key="dfo:1:Coho:-", curve=(100,) * PENTADS, **kw):
    kw = {"source": "dfo", "species": "Coho", "slot": "Coho", "name": "Test Creek", "label": None, "peak": None, "window": None,
          "years": 4, "first_year": 1990, "last_year": 2004, **kw}
    return TimedRun(key=key, curve=tuple(curve), **kw)


def days_in(r):
    return [i for i, on in enumerate(F.present(r)) if on]


def test_one_surveyed_year_marks_no_day():
    """The Muchalat's coho: in January in one year of four, which is 25 %."""
    curve = [25, 50, 75] + [0] * (PENTADS - 3)
    assert days_in(run(curve=curve)) == [1, 2]
    # of three years one is 33 %, two are 67 %; of twenty-five, a quarter as before (6 years are 24 %, 7 are 28 %)
    assert days_in(run(curve=[33, 67] + [0] * (PENTADS - 2), years=3)) == [1]
    assert days_in(run(curve=[24, 28] + [0] * (PENTADS - 2), years=25)) == [1]


def test_a_day_inside_the_runs_own_dates_keeps_its_mark():
    """The Sustut's coho, three surveys that hardly meet: "Most years Sep 15 – Oct 15" and no mark on October 1."""
    curve = [0] * 51 + [33, 67, 33, 33, 33, 33, 33, 33] + [0] * (PENTADS - 59)
    assert days_in(run(curve=curve, years=3, window=("Sep 15", "Oct 15"))) == list(range(51, 58))
    # over New Year
    assert days_in(run(curve=[33] * PENTADS, years=3, window=("Dec 20", "Jan 8"))) == [0, 1, 70, 71, 72]


def test_a_run_dfo_counts_at_zero_year_after_year_is_not_in_the_water():
    zeros = lambda a, b: tuple((y, 0) for y in range(a, b))                              # noqa: E731
    assert days_in(run(counts=zeros(2013, 2021))) == []
    assert F.months_of(run(counts=zeros(2013, 2021))) == 0 and F.pentads_of(run(counts=zeros(2013, 2021))) == "0" * 19
    # the adult count stands in where there is no total, as on the page
    assert days_in(run(adults=zeros(2013, 2021))) == []
    whole = list(range(PENTADS))
    assert days_in(run(counts=zeros(2013, 2020))) == whole                               # seven: sockeye come one year in four
    assert days_in(run(counts=(*zeros(2010, 2020), (2022, 3)))) == whole
    # a survey dated the fish in the stream after most of those counts
    assert days_in(run(counts=zeros(2000, 2010))) == whole
    assert days_in(run()) == whole


def test_two_numbered_runs_of_one_site_are_both_kept():
    """The Orford's chum: DFO's run 1 in September and October, run 2 in November."""
    a = atlas({1: ("900", "O", 0, 1_000, 5, [])})
    a.point[1] = (0.0, 0.0)
    site = {"wsc": "900", "species": "Chum", "slot": "Chum", "lon": 0.0, "lat": 0.0, "site_kind": "Stream"}
    first, second = run(key="dfo:816:Chum:1", **site), run(key="dfo:816:Chum:2", **site)
    per, _ = B.bind(a, [], [first, second], {})
    assert per == {1: {(0, B.OBSERVED), (1, B.OBSERVED)}}
    # two sites on one stream: the nearest speaks, with both its runs, whatever the other's number
    for number in ("2", "-"):
        far = run(key=f"dfo:817:Chum:{number}", **{**site, "lon": 0.01})
        per, _ = B.bind(a, [], [far, first, second], {})
        assert per == {1: {(1, B.OBSERVED), (2, B.OBSERVED)}}


def test_a_small_run_on_two_rivers_is_never_lost_whole():
    """Eight sections, four on each of two long rivers: each looks like the edge of an area, but they are all it has."""
    rows = {1: ("100", "B", 0, 200_000, 9, []), 2: ("100", "B", 200_000, 1_000_000, 9, [1])}
    for i in range(300):
        rows[10 + i] = ("100-200000", "N", i * 100, i * 100 + 100, 5, [9 + i] if i else [1])
        rows[1000 + i] = ("100-600000", "E", i * 100, i * 100 + 100, 5, [999 + i] if i else [2])
    a, inside = atlas(rows), {306, 307, 308, 309, 1296, 1297, 1298, 1299}
    assert B.drop_river_spill(inside, a, B.spawnable_by_code(a)) == inside
