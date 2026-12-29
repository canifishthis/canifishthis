"""T1332: the lakes builder (`pipeline/atlas/water_facts/lakes.py`): survey matching, the latest survey holding each
value, the sentinels, the outlet elevation. Unit tests on small built inputs; the coverage of the real facts stage's
sidecar near the measured counts (SPEC.md) in the data test at the end."""
from __future__ import annotations

import sqlite3
from collections import Counter

import pytest
from shapely.geometry import box

from pipeline.atlas.water_facts import lakes as L
from pipeline.atlas.water_facts import schema as S
from pipeline.atlas.water_facts.streams_lines import Line
from pipeline.tests import under_test
from pipeline.tests.conftest import need


def _sv(sid, date, **v):
    return {"LAKE_SURVEY_ID": sid, "SURVEY_DATE": date, **v}


# ---- the latest survey holding each value --------------------------------------------------------------------------
def test_each_value_from_the_latest_survey_holding_it():
    drops = Counter()
    p = L.pick_latest([
        _sv(1, "1975-07-01Z", MAXIMUM_DEPTH=20.0, MEAN_DEPTH=6.0, SECCHI_DEPTH=4.0),
        _sv(2, "1992-08-15Z", MAXIMUM_DEPTH=22.5, SECCHI_DEPTH=None),
        _sv(3, None, MAXIMUM_DEPTH=30.0, SECCHI_DEPTH=9.0),                  # undated: oldest
        _sv(4, "1992-08-15Z", SURFACE_AREA=50.0, LITTORAL_AREA=20.0),         # same day, higher id: later
    ], drops)
    assert p["max_depth"] == (22.5, 1992)
    assert p["mean_depth"] == (6.0, 1975)
    assert p["secchi"] == (4.0, 1975)
    assert p["shoal"] == (40.0, 1992)
    assert not drops


def test_t1686_nobody_sees_deeper_than_the_bottom():
    """Honeymoon Lake: 8.1 m deep, "see down to 20 m". Left out and counted, also from another survey; clear to the bottom stays."""
    drops = Counter()
    p = L.pick_latest([_sv(1, "1975-07-01Z", MAXIMUM_DEPTH=8.1), _sv(2, "1992-08-15Z", SECCHI_DEPTH=20.0)], drops)
    assert (p, dict(drops)) == ({"max_depth": (8.1, 1975)}, {"secchi > the lake's max": 1})
    assert L.pick_latest([_sv(1, "1975-07-01Z", MAXIMUM_DEPTH=3.0, SECCHI_DEPTH=3.0)], Counter())["secchi"] == (3.0, 1975)


# ---- the corrections made by hand (T1648) --------------------------------------------------------------------------
def _row(water, **v):
    return {"water": water, "name": water, "why": "a chart", **v}


def test_a_survey_filed_under_another_lakes_number_goes_to_its_own():
    """One Lake's survey is filed as Two Lake, whose own is filed under a third number: each gets its own, past the size check."""
    one, two, old, small = (_sv(1, "1972-07-11Z", MAXIMUM_DEPTH=109.7, SECCHI_DEPTH=2.1), _sv(2, "1972-07-10Z", MAXIMUM_DEPTH=6.7),
                            _sv(3, "1950-01-01Z", MAXIMUM_DEPTH=6.0), _sv(4, "1990-01-01Z", MAXIMUM_DEPTH=1.0))
    rows = [_row("two", drop=[1, 99], take=[2]), _row("one", take=[1], say={"max_depth": [29.9, 1972]}, chart="1"), _row("elsewhere", drop=[7])]
    cls = Counter()
    sizes = lambda m: {i: [s for s in ss if s is not small] for i, ss in m.items()}     # noqa: E731
    got = L.correct_surveys({"two": [one, old, small], "other": [old]}, [one, two, old, small], rows, {"one", "two", "other"}, cls, sizes)
    assert got == {"two": [old, two], "other": [old], "one": [one]}
    assert dict(cls) == {"corrected_by_hand": 2, "corrected_lake_not_here": 1, "corrected_drop_not_there": 1}
    assert L.say(L.pick_latest(got["two"], Counter()), rows[0], Counter()) == {"max_depth": (6.7, 1972)}
    assert L.say(L.pick_latest(got["one"], Counter()), rows[1], Counter()) == {"max_depth": (29.9, 1972), "secchi": (2.1, 1972)}


def test_a_lake_left_with_no_right_number_says_none():
    got = L.correct_surveys({"a": [_sv(1, "1990-01-01Z", MAXIMUM_DEPTH=16.0)]}, [], [_row("a", drop=[1])], {"a"}, Counter())
    assert got == {}
    assert L.say({"max_depth": (35.0, 1995), "secchi": (13.8, 1995)}, _row("a", say={"max_depth": None}), Counter()) == {"secchi": (13.8, 1995)}
    assert L.say({"max_depth": (35.0, 1995)}, None, Counter()) == {"max_depth": (35.0, 1995)}


def test_a_survey_to_take_that_the_table_does_not_hold_stops_the_build():
    with pytest.raises(ValueError, match="takes survey 5, which the survey table does not hold"):
        L.correct_surveys({}, [], [_row("a", take=[5])], {"a"}, Counter())


@pytest.mark.parametrize("rows, said", [
    ([_row("a")], "changes nothing"),
    ([_row("a", drop=[1]), _row("a", drop=[2])], "named twice"),
    ([_row("a", take=[1]), _row("b", take=[1])], "survey 1 is given to a too"),
    ([_row("a", say={"max_depth": [900, 1972]}, chart="1")], "max_depth says"),
    ([_row("a", say={"depth": [9, 1972]}, chart="1")], "depth says"),
    ([_row("a", say={"max_depth": [9, 1972]})], "names no chart"),
    ([_row("a", drops=[1])], "a row holds"),
    ([_row("a", drop=["1"])], "named by its number"),
    ([_row("a", drop=[1], take=[1])], "survey 1 is both taken off and given"),
    ([_row("a", say={"shoal": [300, 1972]}, chart="1")], "shoal says"),
    ([_row("a", say={"secchi": [200, 1972]}, chart="1")], "secchi says"),
    ([_row("a", say={"max_depth": [9, 72]}, chart="1")], "max_depth says"),
    ([_row("a", say={"max_depth": [9, True]}, chart="1")], "max_depth says"),
    ([_row("a", say={"max_depth": [5, 1972], "mean_depth": [50, 1972]}, chart="1")], "deeper than its deepest place"),
])
def test_a_correction_that_is_not_whole_is_refused(rows, said):
    with pytest.raises(ValueError, match=said):
        L.check_corrections({"schema": L.CORRECTIONS_SCHEMA, "lakes": rows})


def test_the_curated_corrections_are_whole():
    rows = L.load_corrections()
    assert rows and all(r["why"].endswith(".") for r in rows)
    dropped = {s for r in rows for s in r.get("drop", ())}
    assert dropped


def test_the_clarity_is_the_middle_reading_of_its_latest_day():
    """T1846: Quesnel Lake, four readings of one day, the odd one last by its number."""
    day = [_sv(i, "1973-07-09Z", SECCHI_DEPTH=v) for i, v in enumerate((8.5, 6.7, 5.5, 1.2), 2726)]
    older = _sv(9000, "1960-01-01Z", SECCHI_DEPTH=2.0)
    assert L.pick_latest([older, *day], Counter())["secchi"] == (6.7, 1973)
    assert L.pick_latest(day[1:], Counter())["secchi"] == (5.5, 1973)
    # a survey of that day with no clarity in it changes nothing, and other values still come from the last survey
    assert L.pick_latest([*day, _sv(2730, "1973-07-09Z", MAXIMUM_DEPTH=9.0)], Counter()) == {"secchi": (6.7, 1973), "max_depth": (9.0, 1973)}


def test_undated_survey_counts_only_alone():
    assert L.pick_latest([_sv(9, None, MAXIMUM_DEPTH=3.0)], Counter())["max_depth"] == (3.0, None)


@pytest.mark.parametrize("vals, gone, reason", [
    (dict(MAXIMUM_DEPTH=3475.7), "max_depth", "max_depth > 520 m"),
    (dict(MAXIMUM_DEPTH=520.1), "max_depth", "max_depth > 520 m"),
    (dict(MAXIMUM_DEPTH=10.0, MEAN_DEPTH=9999.0), "mean_depth", "mean_depth >= 9999"),
    (dict(MAXIMUM_DEPTH=10.0, MEAN_DEPTH=12.0), "mean_depth", "mean_depth > the survey's max"),
    (dict(MEAN_DEPTH=580.0), "mean_depth", "mean_depth > 520 m"),      # T1340: Kinbasket 1980, no max beside it
    (dict(SECCHI_DEPTH=999.9), "secchi", "secchi >= 99.9"),
    (dict(SECCHI_DEPTH=99.9), "secchi", "secchi >= 99.9"),
    (dict(SECCHI_DEPTH=45.0), "secchi", "secchi > 40 m"),
    (dict(SECCHI_DEPTH=40.1), "secchi", "secchi > 40 m"),
    (dict(SURFACE_AREA=10.0, LITTORAL_AREA=30.0), "shoal", "shoal > 100 %"),
])
def test_sentinels_dropped_and_counted(vals, gone, reason):
    drops = Counter()
    out = L.survey_values(_sv(1, "2000-01-01", **vals), drops)
    assert gone not in out and drops[reason] == 1


def test_values_at_the_edge_kept():
    out = L.survey_values(_sv(1, "2000-01-01", MAXIMUM_DEPTH=520.0, MEAN_DEPTH=520.0, SECCHI_DEPTH=40.0,
                              ACAT_REPORT_URL="http://x/viewReport.do?reportId=123"), Counter())
    assert out == {"max_depth": 520.0, "mean_depth": 520.0, "secchi": 40.0, "report": 123}
    assert L.survey_values(_sv(1, None, PERCENT_LITTORAL_AREA=100.0), Counter()) == {"shoal": 100.0}


def test_zero_is_absent():
    assert L.survey_values(_sv(1, None, MAXIMUM_DEPTH=0, MEAN_DEPTH=0.0, SECCHI_DEPTH=0), Counter()) == {}


def test_a_mean_deeper_than_the_lakes_max_from_another_survey_is_dropped():
    drops = Counter()
    p = L.pick_latest([_sv(1, "1970-01-01", MAXIMUM_DEPTH=8.0), _sv(2, "1990-01-01", MEAN_DEPTH=9.0)], drops)
    assert "mean_depth" not in p and drops["mean_depth > the lake's max (another survey)"] == 1


@pytest.mark.parametrize("mx,mn,shoal,fits", [
    (65, 30, 77.7, False), (65, 30, 22.3, True),       # a deep lake said to be mostly shallow, and turned round
    (9, 1.7, 8.7, False), (9, 1.7, 91.3, True),        # a shallow lake said to be mostly deep, and turned round
    (30, 10, 50, True), (5, 2, 10, True),              # both ways round are possible; no water of 6 m to judge by
])
def test_t1648_a_share_the_average_rules_out_is_not_told(mx, mn, shoal, fits):
    drops = Counter()
    got = L.survey_values(_sv(1, "1980-01-01", MAXIMUM_DEPTH=mx, MEAN_DEPTH=mn, PERCENT_LITTORAL_AREA=shoal), drops)
    assert (got.get("shoal") == shoal) is fits and ("shoal" in got) is fits
    assert dict(drops) == ({} if fits else {"shoal share the survey's mean rules out": 1})


def test_survey_date_forms():
    import datetime as dt
    assert L.survey_date("1973-06-26Z") == "1973-06-26"
    assert L.survey_date(dt.datetime(1990, 5, 4, 12)) == "1990-05-04"
    assert L.survey_date(None) is None
    import pandas as pd
    assert L.survey_date(pd.NaT) is None and L.survey_date(pd.Timestamp("1988-09-01")) == "1988-09-01"
    with pytest.raises(ValueError):
        L.survey_date("June 1973")


# ---- matching ------------------------------------------------------------------------------------------------------
def _match(surveys, cands, names):
    cls = Counter()
    return dict(L.match_surveys(surveys, cands, names, cls)), cls


def test_match_classes():
    a, b, c = box(0, 0, 10, 10), box(20, 0, 30, 10), box(40, 0, 50, 10)
    cands = {"ONE": [("wbk:1", a)], "TWO": [("wbk:2", b), ("wbk:3", c)], "FAR": [("wbk:4", a)]}
    names = {"wbk:1": ("Elk Lake",), "wbk:2": ("Bear Lake",), "wbk:3": ("Wolf Lake",), "wbk:4": ("Fox Lake",)}
    sv = [
        dict(LAKE_SURVEY_ID=1, WATERBODY_IDENTIFIER="ONE", GAZETTED_NAME="ELK L.", _geom=box(1, 1, 5, 5)),
        dict(LAKE_SURVEY_ID=2, WATERBODY_IDENTIFIER="ONE", GAZETTED_NAME="MOOSE LAKE", _geom=box(1, 1, 5, 5)),
        dict(LAKE_SURVEY_ID=3, WATERBODY_IDENTIFIER="TWO", GAZETTED_NAME="LAKE WOLF", _geom=box(25, 0, 45, 5)),
        dict(LAKE_SURVEY_ID=4, WATERBODY_IDENTIFIER="TWO", GAZETTED_NAME="TWIN LAKES", _geom=box(29, 0, 41, 5)),
        dict(LAKE_SURVEY_ID=5, WATERBODY_IDENTIFIER="TWO", GAZETTED_NAME="TWIN LAKES", _geom=box(21, 0, 41, 5)),
        dict(LAKE_SURVEY_ID=6, WATERBODY_IDENTIFIER="FAR", GAZETTED_NAME="FOX LAKE", _geom=box(80, 80, 90, 90)),
        dict(LAKE_SURVEY_ID=7, WATERBODY_IDENTIFIER="NONE", GAZETTED_NAME="X", _geom=box(0, 0, 1, 1)),
    ]
    got, cls = _match(sv, cands, names)
    assert {k: [s["LAKE_SURVEY_ID"] for s in v] for k, v in got.items()} == {"wbk:1": [1, 2], "wbk:3": [3],
                                                                             "wbk:2": [5]}
    assert cls == Counter({"A_code_place": 1, "B_code_place_name_differs": 1, "D1_name_picks_one": 1,
                           "D2_uncertain_several_items": 1, "D2_uncertain_items": 2,
                           "D3_overlap_share_picks_one": 1, "C_code_only_no_overlap": 1, "no_item": 1})


def test_names_compare_folded_and_in_any_order():
    assert L.same_name("MT. ROBSON LK", ["Mount Robson Lake"])
    assert L.same_name("LAKE ELK", ["Elk Lake"]) and not L.same_name("ELK LAKES", ["Elk Lake"])
    assert L.same_name("HAUTETE LAKE", ["Hautête Lake"]) and L.same_name("TSILHQOX BINY", ["Tŝilhqox Biny"])


# ---- T1340: a survey of another size measured another water --------------------------------------------------------
@pytest.mark.parametrize("area, perim, lake_ha, shore_m, off", [
    (321.8, 23700.0, 2.5, 658.0, True),         # Frog Lakes: a 2.5 ha pond given a 322 ha survey
    (1794.0, None, 42047.0, 702400.0, True),    # Kinbasket: the 1963 lake under the reservoir; no perimeter
    (321.8, 1000.0, 2.5, 658.0, False),         # the area is off but the perimeter agrees: kept
    (90.0, 4000.0, 100.0, 4500.0, False),       # the same lake
    (30.0, 4000.0, 100.0, 4500.0, False),       # within 3x
    (30.0, 1500.0, 100.0, 4500.0, True),        # a third of the area and of the shore: smaller lake
    (None, 4000.0, 100.0, 4500.0, False),       # no area: never judged
    (50.0, None, None, 4500.0, False),          # a lake with no FWA area: never judged
    (99999.99, None, 5.0, 900.0, False),        # Jacobs Lake: the layer's placeholder area is no area
])
def test_a_survey_of_another_size_is_not_used(area, perim, lake_ha, shore_m, off):
    s = dict(LAKE_SURVEY_ID=1, SURFACE_AREA=area, LAKE_PERIMETER=perim)
    assert L.size_disagrees(s, lake_ha, shore_m) is off


def test_the_wrong_size_surveys_go_before_the_latest_is_picked():
    """An older survey of the right size supplies the values; a lake left with none is left out; counted."""
    cls = Counter()
    sv = {"wbk:1": [_sv(1, "1964-05-26", SURFACE_AREA=12.95, MAXIMUM_DEPTH=13.1),     # another, smaller lake
                    _sv(2, "1960-06-14", SURFACE_AREA=402.7, MAXIMUM_DEPTH=58.8)],
          "wbk:2": [_sv(3, "1991-07-12", SURFACE_AREA=321.8, LAKE_PERIMETER=23700.0, MAXIMUM_DEPTH=45.5)]}
    kept = L.keep_right_sized(sv, {"wbk:1": 276.8, "wbk:2": 2.5}, {"wbk:1": 11716.0, "wbk:2": 658.0}, cls)
    assert {k: [s["LAKE_SURVEY_ID"] for s in v] for k, v in kept.items()} == {"wbk:1": [2]}
    assert cls["size_disagrees"] == 2
    assert L.pick_latest(kept["wbk:1"], Counter())["max_depth"] == (58.8, 1960)


# ---- the outlet elevation ----------------------------------------------------------------------------------------
def test_outlet_z_is_the_lowest_segment_on_the_most_common_line(monkeypatch):
    seg = lambda blk, drm, z0, z1, w=7: Line(blk, None, drm, 10.0, 1000, 1, 1, w, blk, z0, z1)
    monkeypatch.setattr(L, "scan", lambda *a, **k: [seg(5, 100, 701.4, 702.0), seg(5, 50, 700.6, 701.4),
                                                       seg(9, 0, 650.0, 651.0), seg(5, 200, 703.0, 704.0)])

    class Src:
        def path(self, k):
            return k

        def layer(self, k):
            return k
    assert L.outlet_z(Src(), {7}) == {7: 700.6}


def test_values_of_two_surveys_shown_side_by_side_fit_each_other():
    """(T2131) Upper Ketcham Lake: a share of 1975 beside a depth of 1985; Roselle: both of one survey; Tuwartz: its average is its deepest."""
    drops = Counter()
    assert L.say({"shoal": (0.4, 1975), "max_depth": (5.8, 1985)}, None, drops) == {"max_depth": (5.8, 1985)}
    assert "shoal" not in L.say({"shoal": (3.0, 1980), "max_depth": (6.0, 1980), "mean_depth": (2.1, 1980)}, None, drops)
    assert L.say({"mean_depth": (54.0, 1980), "max_depth": (54.0, 1980)}, None, drops) == {"max_depth": (54.0, 1980)}
    assert drops == {"shoal share of a lake that is shallow all over": 2, "mean_depth = the lake's max": 1}
    for kept in ({"shoal": (100.0, 1980), "max_depth": (5.0, 1980)}, {"shoal": (87.0, 1980), "max_depth": (36.0, 1980), "mean_depth": (2.7, 1980)},
                 {"mean_depth": (2.0, 1980), "max_depth": (2.0, 1980)}, {"shoal": (40.0, 1980)}):
        assert L.say(kept, None, Counter()) == kept
    # the chart's depth put in by hand (Rainbow Lake, 6.0 m) is judged too; a share the row itself says stands
    assert "shoal" not in L.say({"shoal": (70.0, 1975), "max_depth": (9.0, 1975)}, {"say": {"max_depth": [6.0, 1975]}}, Counter())
    assert L.say({"max_depth": (5.0, 1975)}, {"say": {"shoal": [70.0, 1975]}}, Counter())["shoal"] == (70.0, 1975)


def test_what_the_survey_still_says_must_fit_the_depth_its_chart_prints():
    """(T1648) Boswell Lake: its table says 4 m and its chart 2.5 m. An average of 2.8 m would be below the bottom."""
    drops = Counter()
    survey = {"max_depth": (4.0, 1979), "mean_depth": (2.8, 1979), "secchi": (3.0, 1979), "shoal": (100.0, 1979)}
    assert L.say(survey, {"say": {"max_depth": [2.5, 1979]}}, drops) == {"shoal": (100.0, 1979), "max_depth": (2.5, 1979)}
    assert drops == {"mean_depth > the depth its chart prints": 1, "secchi > the depth its chart prints": 1}
    # a share the new bottom rules out goes too; a value the row itself says stands
    deep = {"max_depth": (30.0, 1979), "mean_depth": (12.0, 1979), "shoal": (40.0, 1979)}
    assert L.say(deep, {"say": {"max_depth": [14.0, 1979]}}, Counter()) == {"max_depth": (14.0, 1979), "mean_depth": (12.0, 1979)}
    assert L.say(deep, {"say": {"max_depth": [14.0, 1979], "shoal": [40.0, 1979]}}, Counter())["shoal"] == (40.0, 1979)
    assert L.say(deep, None, Counter()) == deep


# ---- the real facts stage -----------------------------------------------------------------------------------------
#: coverage of the facts stage's first run on the real sources (2026-11-30). The lakes lane (SPEC.md) measured max depth
#: 3,027 from surveys (+15 chart-only, which deliver adds), mean 2,502, Secchi 2,525, shoal 1,641, elevation 7,580,
#: shoreline 7,581, report link 310. Here: the 29 surveys over several lakes no name or overlap share picks (69 lakes)
#: are not used (the lane used them) and the Secchi / mean sentinels are dropped (-1 % to -2 %); shoal also takes a
#: survey's own PERCENT_LITTORAL_AREA, and pairs littoral and surface area within one survey (+98).
MEASURED = {"max_depth": 2999, "mean_depth": 2465, "secchi": 2481, "shoal_pct": 1739, "elevation": 7580,
            "shoreline": 7581, "survey_report": 304}
TOLERANCE = 0.03
FACTS_HINT = "python -m pipeline build (the facts stage: python -m pipeline.atlas.water_facts)"


def lake_coverage(con: sqlite3.Connection) -> dict:
    return {c.name: con.execute(f'select count(*) from lake where "{c.name}" is not null').fetchone()[0]
            for c in S.TABLE["lake"].columns}


def check_lake_coverage(cov: dict) -> None:
    for c, n in MEASURED.items():
        assert abs(cov[c] - n) <= TOLERANCE * n, (c, cov[c], n)
    assert cov["max_depth_source"] == cov["max_depth"]
    assert cov["max_depth_year"] >= 0.95 * cov["max_depth"]


@pytest.mark.needs_atlas
def test_real_lake_coverage_near_the_measured(request):
    db = need(request, "atlas", under_test.generated().water_facts / under_test.atlas(request).name / S.SIDECAR_NAME,
              FACTS_HINT)
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        check_lake_coverage(lake_coverage(con))
        assert con.execute("select count(*) from lake where max_depth_source != 0").fetchone()[0] == 0
    finally:
        con.close()
