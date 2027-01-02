"""T2174: RIFFLE, our own river forecast, on an invented bundle of 300 rivers. The real bundle is not in git, so what is held here is the
code round the trees: the water of a day, what the trees are given, how their answers are put together, what a run keeps, and that a
missing or odd input stops it instead of giving a guess."""

from __future__ import annotations

import json
import pickle
import zipfile
from datetime import datetime

import numpy as np
import pytest

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.gauges.riffle import features, gaps, ice, levels, model, moved, ranges, run, sources, west
from pipeline.gauges.riffle.bundle import DAYS, NEAR_DAYS, Bundle
from pipeline.gauges.riffle.water import KEEP, LEVELS, SMOOTH, State, bucket, rise, snow

N, CELLS = 300, 4
DAY, ONE = np.datetime64("2026-11-20"), np.timedelta64(1, "D")
NAMES = (  # the 72 columns, in the trees' order
    "q0 d1 d2 d3 d7 d14 d30 d1b anom sd14 dclim ridge u1 u1b u3 qmm flash meanmm area lat lon elev relief liq1 liq3 liq7 liq30 p1 mel3 swe t1 t3 t10 "
    "fliqc fliq fliqp fliqmax fpc fmelc fT fTm fTmax fdT r2 fr2 r6 fr6 r20 fr20 hq2 hq98 q2mm rec wm_r wm_a wm_e wm_soil wm_max wm_nse ext1 extm ext2 "
    "h_now h3 h6 h24 up_way up_share up_lag k s c"
).split()


class Tree:
    """Stands in for a LightGBM model: the same answer everywhere, or a function of the rows."""

    def __init__(self, answer):
        self.answer = answer

    def predict(self, x, raw_score=False):
        return self.answer(x) if callable(self.answer) else np.full(len(x), float(self.answer))


def make() -> Bundle:
    each, bands = np.arange(N), 2
    upstream = np.zeros((N, N), bool)
    upstream[0, 1] = True  # gauge 1 is above gauge 0, half a day away
    t = {
        "stations": np.array([f"08AA{i:03d}" for i in each]), "area": 100.0 + each, "lat": 49 + each / 50, "lon": -122 + each / 50, "elev": np.full(N, 800.0),
        "relief": np.full(N, 1500.0), "clim": np.full((365, N), 3.0), "cell_lat": np.array([49.0, 50, 51, 52]), "cell_lon": np.array([-122.0, -121, -120, -119]),
        "band_river": np.repeat(each, bands), "band_cell": np.repeat(each % CELLS, bands), "band_weight": np.full(N * bands, 0.5),
        "band_dz": np.tile([0.0, 1.0], N), "band_rain": np.ones(N * bands), "melt": np.full((365, N), 3.0), "q98": np.full(N, 5.0), "q2": np.full(N, 6.0),
        "flash": np.full(N, 0.1), "meanmm": np.zeros(N), "l99": np.full(N, 40.0), "bucket_mu": np.ones(N), "bucket_nse": np.full(N, 0.8),
        "recession": np.tile(np.array([[0.0, -0.1], [10.0, -0.1]]), (N, 1, 1)), "way_down": np.array([0]), "way_up": np.array([1]), "way_days": np.array([0.5]),
        "way_weight": np.array([0.9]), "upstream": upstream, "don": np.full((N, 10), -1), "ivt_dir": np.zeros(N), "ivt_p99": np.full(N, 30.0), "ivt_m99": np.full(N, 50.0),
        "ridge_coef": np.zeros((N, DAYS, 42)), "gfs_rain": np.ones((12, CELLS)), "gfs_temp": np.zeros((12, CELLS)), "ana_temp": np.zeros((12, CELLS)),
        "rdpa_rain": np.ones((12, CELLS)), "rdpa_from": np.arange(190 * 214),
        "speaks": np.ones(N, bool), "unsure": each == 9, "upd_rain": np.ones((4, N)), "upd_flash": np.full(N, 0.1),
        # the last two gauges send a level, in the bundle's own order, not that of the rivers: 1 m is log2 flow 3, and each metre more doubles it
        "level_river": np.array([N - 1, N - 2]), "level_h": np.tile([-9.0, 11, np.nan], (2, 1)), "level_q": np.tile([-7.0, 13, np.nan], (2, 1)),
        "level_step": np.full(2, 0.1), "level_again": np.zeros(2), "level_low": np.full(2, 0.5), "level_range": np.full(2, 2.0), "level_min": np.zeros(2),
        "level_max": np.full(2, 3.0), "ice_usual": np.zeros((365, N)),
    }
    for m in ("bucket", "phys"):
        t |= {f"{m}_{k}": np.full(N, v) for k, v in dict(X=100.0, b=1.0, kf=3.0, f=0.6, ks=60.0, c=0.1, g=1.0, m=1.0, gm=0.0).items()}
    b = Bundle(t, {}, NAMES, "test", "ice")
    b._trees = {"near_l1": Tree(0.1), "near_over": Tree(-9), "near_over2": Tree(-9), "near_q80": Tree(0.5), "near_sz": Tree(0.0), "wet_r80": Tree(0.0),
                "far_l1": Tree(0.2), "far_over": Tree(-9), "far_q80": Tree(0.6), "gap": Tree(0.5), "level": Tree(1.0), "moved": Tree(0.0), "moved_over": Tree(-9), "range_low": Tree(-1.0), "range_high": Tree(0.5),
                "ice_chance": Tree(0.0), "ice_mid": Tree(-1.0), "ice_low": Tree(-1.5), "ice_high": Tree(-0.8), "ice_over": Tree(0.0)}
    return b


def start(b: Bundle, day=DAY - ONE * 3, flow=3.0) -> State:
    z = lambda *s: np.zeros(s)  # noqa: E731
    return State(day, z(len(b["band_cell"])), z(3, N) + 20, z(KEEP, N), z(3, N) + 20, z(N), z(KEEP, len(SMOOTH), N), z(KEEP, N), z(KEEP, N), z(KEEP, N) + 5, z(N), z(KEEP, N),
                 z(KEEP, N) + flow, z(LEVELS, 2) + 1)


@pytest.fixture
def b():
    return make()


# ---- a day of water ----


def test_every_mm_of_rain_runs_off_or_lies_as_snow(b):
    rain, cold = np.full(CELLS, 30.0), np.array([-10.0, 10, 1, 3])
    swe, w = snow(b, np.full(2 * N, 7.0), rain, cold, 300)
    assert np.allclose(w["liq"] + w["swe"], 30 + 7) and np.allclose(w["P"], 30)
    assert w["liq"][0] == 0 and w["swe"][0] == 37  # cell 0 is frozen
    assert w["swe"][1] == 0 and w["mel"][1] == 7  # cell 1 is warm on both heights


@pytest.mark.parametrize("store", [bucket, rise])
def test_the_stores_lose_only_what_runs_off_or_dries(b, store):
    s = np.full((3, N), 50.0)
    new, q = store(b, s, np.full(N, 20.0), np.full(N, -5.0))  # below freezing nothing dries
    assert np.allclose(new.sum(0) + q, 150 + 20) and (q > 0).all() and (new >= 0).all()


def test_a_step_moves_every_memory_one_day_and_the_old_snow_goes_in_september(b):
    s = start(b)
    n = s.step(b, np.full(CELLS, 10.0), np.full(CELLS, 9.0), np.full(N, 4.0), np.array([2.0, np.nan]))
    assert n.day == s.day + ONE and (n.flow[-1] == 4).all() and (n.flow[-2] == 3).all() and np.allclose(n.liq[-1], 10) and n.flow.shape == (KEEP, N)
    assert n.level[-1, 0] == 2 and n.level[-2, 0] == 1 and n.level.shape == (LEVELS, 2)
    assert s.flow[-1, 0] == 3  # the old state is untouched: the run keeps it
    snowy = start(b, np.datetime64("2026-09-14"))
    snowy.swe = snowy.swe + 50
    assert snowy.step(b, np.zeros(CELLS), np.full(CELLS, -9.0), np.full(N, 4.0), np.ones(2)).swe.max() == 0


def test_a_step_refuses_gaps_and_wrong_sizes(b):
    ok = np.zeros(CELLS)
    f, v = np.zeros(N), np.zeros(2)
    for rain, temp, flow, level in ((ok * np.nan, ok, f, v), (ok, ok * np.nan, f, v), (ok[:-1], ok, f, v), (ok, ok, f[:-1], v), (ok, ok, f, v[:1])):
        with pytest.raises(ValueError):
            start(b).step(b, rain, temp, flow, level)


def test_the_state_comes_back_as_saved_and_one_of_another_bundle_is_refused(b, tmp_path):
    p = str(tmp_path / "state.npz")
    s = start(b)
    s.flow[3, 4] = np.nan  # a gauge's missing day is normal
    s.save(p, b)
    r = State.load(p, b)
    assert r.day == s.day and all(np.array_equal(getattr(r, k), getattr(s, k), equal_nan=True) for k in State.FIELDS)
    b.version = "another"
    with pytest.raises(ValueError, match="made with bundle test"):
        State.load(p, b)
    s.flow = s.flow[:, :-1]
    s.save(p, b)
    with pytest.raises(ValueError, match="flow"):
        State.load(p, b)
    s = start(b)
    s.swe[0] = np.nan
    s.save(p, b)
    with pytest.raises(ValueError, match="gaps"):
        State.load(p, b)


# ---- what the trees are given ----


def weather(rain=5.0):
    return {"liq": np.full((DAYS, N), rain), "mel": np.zeros((DAYS, N)), "P": np.full((DAYS, N), rain), "T": np.full((DAYS, N), 6.0)}


def col(x, name):
    return x[..., NAMES.index(name)]


def test_the_table_has_the_trees_columns_and_the_numbers_they_mean(b):
    s = start(b)
    s.flow[-2] = 2.5
    hourly = np.full((features.HOURS + features.AFTER, N), 3.0)
    hourly[features.HOURS - 12 : features.HOURS, 1] = 3.4  # the gauge above rose in the last half day
    hourly[-1, 7] = 3.8
    far, near, told = features.table(b, s, hourly, weather(), np.zeros((3, N, 13)))
    assert far.shape == (DAYS, N, 72) and near.shape == (NEAR_DAYS, N, 72 + 13 + 5) and told.shape == (DAYS, N)
    assert np.allclose(col(far, "d1"), 0.5) and np.allclose(col(far, "hq98"), -2) and np.allclose(col(far, "k")[:, 0], range(1, 10))
    assert np.allclose(col(far, "fliqc")[:, 0], 5 * np.arange(1, 10)) and np.allclose(col(far, "rec")[:, 0], -0.1 * np.arange(1, 10))
    assert np.allclose(col(far, "up_way")[0, 0], 0.4) and col(far, "up_share")[0, 0] == pytest.approx(0.9) and np.isnan(col(far, "up_way")[0, 2])
    assert near[0, 7, 85] == pytest.approx(0.8) and near[0, 8, 85] == 0  # the change since the day ended
    assert np.isnan(near[3, :, 72:85]).all() and not np.isnan(near[2, :, 72:85]).any()  # moisture is known for three days


def test_a_gauge_with_no_last_day_gives_no_row_of_numbers_for_its_flow(b):
    s = start(b)
    s.flow[-1, 5] = np.nan
    far, near, told = features.table(b, s, np.full((123, N), 3.0), weather(), np.zeros((3, N, 13)))
    assert np.isnan(col(far, "q0")[:, 5]).all() and np.isfinite(col(far, "q0")[:, 6]).all()
    f = model.predict(b, far, near, told, s.flow[-1])
    assert np.isnan(f.flow[:, 5]).all() and np.isfinite(f.flow[:, 6]).all()


def test_short_readings_are_refused(b):
    with pytest.raises(ValueError, match="hourly"):
        features.table(b, start(b), np.zeros((100, N)), weather(), np.zeros((3, N, 13)))


def test_moisture_counts_what_flows_towards_the_slope(b):
    lat, lon = np.arange(46.0, 63), np.arange(-146.0, -108)
    x = np.zeros((12, 8, len(lat), len(lon)))
    x[:, 0], x[:, 2], x[:, 3], x[:, 4] = 20, 0.008, 280, 270  # wind from the west, damp, 7 C at 1,450 m
    m = features.moisture(b, lat, lon, x)
    assert np.allclose(m[:, :, 0], 20 * 0.008 * 1000 / 30) and (m[:, :, 7] > 1.45).all()
    x[:, 0] = -20
    assert (features.moisture(b, lat, lon, x)[:, :, 0] == 0).all()


# ---- putting the trees together ----


def answers(b, q0=3.0, near_rows=None, **trees):
    b._trees |= {k: Tree(v) for k, v in trees.items()}
    far = np.zeros((DAYS, N, 72))
    near = np.zeros((NEAR_DAYS, N, 90))
    return model.predict(b, far, near if near_rows is None else near_rows, np.zeros((DAYS, N)), np.full(N, q0))


def test_the_middle_is_told_until_high_water_is_likely(b):
    f = answers(b)
    assert np.allclose(f.flow[:4], 3.1) and np.allclose(f.flow[4:], 3.2) and f.high.max() < 0.001
    f = answers(b, near_over=9, far_over=9)  # sure of high water: the near days reach its line, the far ones their high answer
    assert np.allclose(f.flow[:4], 5.0) and np.allclose(f.flow[4:], 3.6) and f.high.min() > 0.999
    f = answers(b, q0=5.5, near_over=9)  # already over the line: nothing to lift to it
    assert np.allclose(f.flow[:4], 5.6)


def test_the_flood_model_only_lifts_and_only_on_wet_days(b):
    wet = np.zeros((NEAR_DAYS, N, 90))
    wet[..., NAMES.index("extm")] = 1
    flood = dict(near_l1=0.2, near_over2=9, wet_r80=2.0)
    assert np.allclose(answers(b, near_rows=wet, **flood).flow[:4], 5.0)
    assert np.allclose(answers(b, **flood).flow[:4], 3.2)  # dry, far under high water
    assert np.allclose(answers(b, near_rows=wet, near_l1=0.2, near_over2=9, wet_r80=-2.0).flow[:4], 3.2)


def test_a_river_with_no_high_water_line_has_no_chance_of_it(b):
    b.tables["q98"] = np.where(np.arange(N) == 3, np.nan, 5.0)
    b.tables["q2"] = np.where(np.arange(N) == 3, np.nan, 6.0)
    f = answers(b, near_over=9)
    assert (f.high[:4, 3] == 0).all() and np.allclose(f.flow[:4, 3], 3.1)
    out = run.as_file(b, f, np.ones((DAYS, 2)), (f.flow * 0, f.flow * 0), np.zeros(N), run.When(DAY, 0, 0), np.zeros(N))
    assert out["stations"]["08AA003"]["high"] is None and out["stations"]["08AA004"]["high"][0] == 1


def test_a_range_never_leaves_out_its_own_forecast(b):
    """The worker refuses the whole file for one such gauge, and rounding alone can do it."""
    f = answers(b)
    hair = f.flow * 0 + 0.01
    out = run.as_file(b, f, np.full((DAYS, 2), 3.12), (hair, -hair), np.zeros(N), run.When(DAY, 0, 0), np.zeros(N))
    ranged = [r for r in out["stations"].values() if "from" in r]
    assert any("level" in r for r in ranged) and any("flow" in r for r in ranged)
    for r in ranged:
        assert all(lo <= v <= hi for lo, v, hi in zip(r["from"], r.get("level") or r["flow"], r["to"], strict=True))


# ---- a run ----


def steady(hours, flow=8.0):
    v = np.full((hours, N), flow)
    v[:, -2:] = np.nan  # the level gauges send no flow
    return v


MORNING = run.When(DAY, 0, 0)


@pytest.fixture
def calm(b, monkeypatch):
    """Every source answers: 2 mm of rain a day, 8 m3/s everywhere."""
    asked = []
    monkeypatch.setattr(sources, "rain", lambda b, d: (asked.append(str(d)) or np.full(CELLS, 2.0), "24p" if d == DAY else "24f"))
    monkeypatch.setattr(sources, "temperature", lambda b, d: (np.full(CELLS, 5.0), False))
    monkeypatch.setattr(sources, "readings", lambda b, first, hours: (steady(hours), np.full((hours, 2), 1.0)))
    monkeypatch.setattr(sources, "newest_rain", lambda b, d, cycle: np.full((2, N), 5.0))
    monkeypatch.setattr(sources, "hrdps", lambda b, d: np.full((2, N), 4.0))
    monkeypatch.setattr(sources, "upper", lambda d: (np.arange(46.0, 63), np.arange(-146.0, -108), np.full((12, 8, 17, 38), 1.0)))
    monkeypatch.setattr(sources, "forecast", lambda b, d, swe: weather())
    return asked


def test_a_run_reads_the_days_since_its_state_and_keeps_one_two_days_back(b, calm):
    out, keep, last, *_ = run.run(b, start(b, DAY - ONE * 5), MORNING)
    assert calm == [str(DAY - ONE * i) for i in (4, 3, 2, 1, 0)]
    assert keep.day == DAY - ONE * 2 and last.day == DAY
    assert out["day"] == "2026-11-20" and out["days"][0] == "2026-11-21" and len(out["days"]) == DAYS and out["rain"] == "24p" and out["without"] == []
    row = out["stations"]["08AA000"]
    assert len(out["stations"]) == N and row["flow"] == [pytest.approx(8 * 2**0.1, rel=0.01)] * 4 + [pytest.approx(8 * 2**0.2, rel=0.01)] * 5 and row["high"] == [0] * 9
    json.dumps(out, allow_nan=False)
    # the next morning starts from that state; the same morning again gives the same answer
    again, *_ = run.run(b, keep, MORNING)
    assert again["stations"] == out["stations"]
    assert run.run(b, keep, run.When(DAY + ONE, 0, 0))[1].day == DAY - ONE * 1


# ---- ice ----


def test_in_ice_the_real_flow_is_told_with_its_own_range_and_the_steps_after_get_both(b, calm):
    plain, *_ = run.run(b, start(b), MORNING)
    b._trees["ice_chance"] = Tree(lambda x: np.r_[1, 0.4, 0.2, np.zeros(N - 5), 1, 1].astype("f8"))
    out, *_, lifted = run.run(b, start(b), MORNING)
    was, now = ([x["stations"][f"08AA{i:03d}"] for i in range(3)] for x in (plain, out))
    assert now[0]["flow"] == pytest.approx([v / 2 for v in was[0]["flow"]], rel=0.01)  # sure of ice: the whole step, one halving
    assert now[0]["from"][0] == pytest.approx(now[0]["flow"][0] * 2 ** (-0.5 * ice.WIDER), rel=0.01) and now[0]["to"][0] == pytest.approx(now[0]["flow"][0] * 2 ** (0.2 * ice.WIDER), rel=0.01)
    assert now[1]["flow"] == pytest.approx([v / 2**0.25 for v in was[1]["flow"]], rel=0.01)  # less sure: a quarter of it, and the row says so
    assert now[2] == was[2]  # hardly likely: nothing
    assert [r.get("ice") for r in now] == [True, True, None]
    assert out["stations"]["08AA298"] == plain["stations"]["08AA298"]  # a level is what it is, ice or not
    assert 2 ** lifted[:, 0] == pytest.approx(was[0]["flow"], rel=0.01)  # as it was before the ice was taken off


def test_the_chance_of_high_water_is_told_anew_in_ice_and_stays_none_without_a_line(b, calm):
    b._trees |= {"ice_chance": Tree(1.0), "ice_over": Tree(0.3)}
    b.tables["q98"] = np.where(np.arange(N) == 3, np.nan, 5.0)
    rows = run.run(b, start(b), MORNING)[0]["stations"]
    assert rows["08AA000"]["high"] == [0.3] * DAYS and rows["08AA003"]["high"] is None


def test_there_is_no_ice_in_summer_whatever_the_tree_says(b):
    b._trees["ice_chance"] = Tree(1.0)
    x = np.zeros((N, len(ice.NAMES)))
    for month, some in ((5, True), (6, False), (8, False), (9, True)):
        assert ice.chance(b, x, np.datetime64(f"2026-{month:02d}-10"))[:-2].any() == some


def test_the_ice_columns_are_the_numbers_they_mean(b):
    s = start(b, DAY)
    s.temp[-10:] = -4
    s.temp[-20:-10] = 1
    s.flow[-1] = 4  # one doubling overnight
    b["ice_usual"][features.day_of_year(DAY)] = 0.4
    b["don"][0, :2] = [1, 2]
    s.flow[-1, 1] = 3
    o = dict(zip(ice.NAMES, ice.columns(b, s)[0], strict=True))
    assert o["cold"] == 40 and o["T0"] == -4 and o["T14"] == pytest.approx((10 * -4 + 4) / 14) and o["usual"] == pytest.approx(0.4)
    assert o["d1"] == 1 and o["lo14"] == 1 and o["md45"] == 1 and o["an"] == 1 and o["n3"] == 0.5 and o["nan_"] == 0.5


def test_a_bundle_that_knows_no_ice_is_refused_by_name(tmp_path):
    with zipfile.ZipFile(tmp_path / "b.zip", "w") as z:
        z.writestr("about.json", json.dumps({"format": 3, "version": "x", "features": []}))
    with pytest.raises(ValueError, match="knows no ice"):
        Bundle.load(str(tmp_path / "b.zip"))


def test_a_run_from_a_fresh_state_keeps_it_when_nothing_older_was_read(b, calm):
    s = start(b, DAY - ONE * 1)
    assert run.run(b, s, MORNING)[1] is s


def test_a_state_of_the_day_or_too_old_is_refused_before_anything_is_read(b, calm):
    for day in (DAY, DAY + ONE * 1, DAY - ONE * (run.MOST + 1)):
        with pytest.raises(ValueError, match="the state is of"):
            run.run(b, start(b, day), MORNING)
    assert calm == []


def test_with_too_few_gauges_there_is_no_forecast(b, calm, monkeypatch):
    def half(b, first, hours):
        v = steady(hours)
        v[:, 200:] = np.nan
        return v, np.full((hours, 2), 1.0)

    monkeypatch.setattr(sources, "readings", half)
    with pytest.raises(ValueError, match="only 202 of 300"):
        run.run(b, start(b), MORNING)


def test_every_stand_in_is_named_in_the_file(b, calm, monkeypatch):
    monkeypatch.setattr(sources, "rain", lambda b, d: (np.full(CELLS, 2.0), "24f" if d == DAY - ONE else "24p"))
    monkeypatch.setattr(sources, "temperature", lambda b, d: (np.full(CELLS, 5.0), d == DAY))
    assert run.run(b, start(b), MORNING)[0]["without"] == ["final rain 2026-11-18", "temperature 2026-11-20"]


def test_a_missing_input_stops_the_run_but_for_canadas_fine_forecast(b, calm, monkeypatch):
    monkeypatch.setattr(sources, "hrdps", lambda b, d: None)
    assert run.run(b, start(b), MORNING)[0]["without"] == ["hrdps"]
    for name in ("rain", "temperature", "readings", "upper", "forecast"):
        with monkeypatch.context() as m:
            m.setattr(sources, name, lambda *a: (_ for _ in ()).throw(sources.Missing(name)))
            with pytest.raises(sources.Missing):
                run.run(b, start(b), MORNING)


def test_the_command_writes_the_forecast_the_state_and_what_the_next_step_reads(b, calm, tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(Bundle, "load", classmethod(lambda c, p: b))
    grid = lambda *n: sources.Grid(np.arange(2.0), np.arange(3.0), np.ones((*n, 2, 3)))  # noqa: E731
    monkeypatch.setattr(sources, "rain_grid", lambda d: (grid(), "24f"))
    monkeypatch.setattr(sources, "temperature_grid", lambda d: (grid(), False))
    monkeypatch.setattr(sources, "forecast_grids", lambda d: (grid(DAYS), grid(DAYS)))
    start(b).save(str(tmp_path / "state.npz"), b)
    args = ["--bundle", "x", "--state", str(tmp_path / "state.npz"), "--out", str(tmp_path / "out"), "--shared", "--day"]
    run.main([*args, str(DAY)])
    out = json.loads((tmp_path / "out/riffle.json").read_text())
    assert out["format"] == FEED_FORMATS["riffle_run"] and out["model"] == "RIFFLE" and datetime.fromisoformat(out["madeAt"])
    assert State.load(str(tmp_path / "out/state.npz"), b).day == DAY - ONE * 2
    with np.load(tmp_path / "out/shared.npz") as z:
        assert z["past_rain"].shape == (7, 2, 3) and z["ahead_temp"].shape == (9, 2, 3) and z["flow"].shape == (31, N)
        assert np.allclose(z["flow"][:, :-2], 8) and np.isnan(z["flow"][:, -2:]).all()  # a flow told from a level is not handed on
        assert np.allclose(z["newest"][:-2], 8) and np.isnan(z["newest"][-2:]).all()
        assert z["lifted"].shape == (DAYS, N) and np.allclose(z["lifted"][0, :-2], 8 * 2**0.1)
        assert z["past_ends"][-1] == np.datetime64("2026-11-21T06") and z["ahead_ends"][0] == np.datetime64("2026-11-22T06") and z["flow_days"][-1] == DAY
    assert "300 of 300 gauges" in capsys.readouterr().out
    monkeypatch.setattr(sources, "rain_grid", lambda d: (_ for _ in ()).throw(RuntimeError("away")))
    (tmp_path / "out/shared.npz").unlink()
    run.main([*args, str(DAY)])  # the forecast stands without what only the next step reads, and the log says so
    assert not (tmp_path / "out/shared.npz").exists() and "::warning::shared.npz was not made: RuntimeError: away" in capsys.readouterr().out
    with pytest.raises(ValueError, match="not over yet"):
        run.main([*args, "2999-01-01"])
    # (T2202) only the newest day's run on the weather of 06 UTC leaves what west.py tells again from, and the worker always names the day
    for at, newest, there in ((run.When(DAY, 4, 1), DAY, False), (MORNING, DAY + ONE, False), (MORNING, DAY, True)):
        monkeypatch.setattr(run, "when", lambda now, day, at=at: at)
        monkeypatch.setattr(run, "last_whole_day", lambda now, newest=newest: newest)
        run.main([*args, str(DAY), "--known"])
        assert (tmp_path / "out/known.pkl").exists() == there
    known = pickle.loads((tmp_path / "out/known.pkl").read_bytes())
    assert run.Known(**{**known, "at": run.When(*known["at"])}).at == MORNING


def clock(h, m=0):
    return np.datetime64(datetime(2026, 11, 21, h, m), "m")


def test_the_last_whole_day_needs_the_three_hours_after_it_and_the_time_they_take_to_arrive():
    assert [str(run.last_whole_day(clock(*t))) for t in ((11, 0), (12, 9), (12, 10), (18,), (7,))] == ["2026-11-19"] * 2 + ["2026-11-20"] * 2 + ["2026-11-19"]


def test_a_run_takes_the_newest_weather_that_is_out_and_the_readings_so_far(monkeypatch):
    out = ["20261121/06"]

    def get(url):
        if not any(f"gfs.{d}/atmos" in url for d in out) or not url.endswith(".f234.idx"):
            raise sources.Missing(url)

    monkeypatch.setattr(sources, "get", get)
    at = run.when(clock(12, 12))
    assert (at.day, at.later, at.cycle, at.weather, str(at.read_to)) == (DAY, 0, 0, "2026-11-21T06Z", "2026-11-21T11")
    out.append("20261121/12")
    at = run.when(clock(16, 40), DAY)
    assert (at.later, at.weather, str(at.read_to)) == (4, "2026-11-21T12Z", "2026-11-21T15")
    out += ["20261121/18", "20261122/00"]
    at = run.when(np.datetime64("2026-11-22T11:30"))  # a day later, before its readings are in: as far as the trees learned
    assert (at.day, at.later, at.weather) == (DAY, moved.LATEST, "2026-11-22T00Z")
    assert run.when(clock(16, 40), DAY - ONE) == run.When(DAY - ONE, 0, 0)  # an earlier day is told as on its morning
    with pytest.raises(ValueError, match="not over yet"):
        run.when(clock(16, 40), DAY + ONE)
    out.clear()
    with pytest.raises(sources.Missing, match="no U.S. weather run"):
        run.when(clock(12, 12))


# ---- gauges that were silent (T2182) ----


def test_days_since_the_last_reading_are_told_from_it(b):
    s = start(b)
    s.flow[:, 3], s.flow[:, 5], s.flow[:, 6] = 2.0, 2.0, 2.0
    s.flow[-4:, 3] = np.nan  # silent for four days
    s.flow[-9:-5, 5] = np.nan  # a gap between two readings stays one
    s.flow[-(gaps.LONGEST + 1) :, 6] = np.nan  # silent for too long
    s.flow[:, 7] = np.nan  # never heard of
    flow, gap = gaps.fill(b, s)
    assert np.allclose(flow[-4:, 3], 2.5) and flow[-5, 3] == 2 and gap[3] == 4
    assert np.array_equal(flow[:, 5], s.flow[:, 5], equal_nan=True) and gap[5] == 0
    assert np.isnan(flow[-1, [6, 7]]).all() and gap[6] == gaps.LONGEST + 1 and gap[7] > gaps.LONGEST
    assert np.isnan(s.flow[-1, 3])  # the state keeps what was read


def test_a_silent_gauge_is_told_from_the_gauges_like_it_the_rain_and_the_season(b):
    s, seen = start(b), []
    b.tables["don"][3, :2] = [0, 1]
    b.tables["clim"] = np.repeat(np.arange(365.0)[:, None] / 100, N, 1)
    s.flow[-2:, 3] = np.nan
    s.flow[-1, 0] = 4.0  # one of its like rose by 1, the other sent nothing
    s.flow[-1, 1] = np.nan
    s.liq[-2:] = [[7.0], [8.0]]
    b._trees["gap"] = Tree(lambda x: seen.append(x) or np.zeros(len(x)))
    gaps.fill(b, s)
    c = dict(zip(gaps.NAMES, seen[0].T, strict=True))
    row = {n: v[2] for n, v in c.items()}  # rows: gauge 1's one day, then gauge 3's two
    assert list(c["g"]) == [1, 1, 2] and row["n0"] == 1 and np.isnan(row["n1"]) and row["nn"] == 1 and row["nm"] == 1 and row["T7"] == 5
    assert row["lg"] == 4 and row["l1"] == pytest.approx(np.log2(9)) and row["dc"] == pytest.approx(0.02) and row["d7"] == 0 and row["nw"] > 0
    b.tables["speaks"] = np.zeros(N, bool)
    gaps.fill(b, s)
    assert dict(zip(gaps.NAMES, seen[1][2], strict=True))["W"] == 0  # a gauge told from a guess never speaks for another


def test_a_silent_gauge_is_marked_and_left_out_after_three_months(b, calm):
    s = start(b)
    for i, days in ((3, 2), (4, 1), (5, gaps.LONGEST - 2)):  # silent for so long when the run starts; three more days follow
        s.flow[-days:, i] = np.nan

    def some(b, first, hours):
        v = steady(hours)
        v[:, [3, 4, 5]] = np.nan
        v[24:, 4] = 8.0  # back again
        return v, np.full((hours, 2), 1.0)

    with pytest.MonkeyPatch.context() as m:
        m.setattr(sources, "readings", some)
        out = run.run(b, s, MORNING)[0]["stations"]
    assert out["08AA003"]["unsure"] is True and "unsure" not in out["08AA004"] and "08AA005" not in out and out["08AA009"]["unsure"] is True


# ---- gauges that send only a level (T2182) ----


def test_a_level_goes_through_its_gauges_line_and_back(b):
    h = np.array([[1.0, 2.5], [np.nan, 0.0]])
    q = levels.as_flow(b, h)
    assert np.allclose(q, [[3, 4.5], [np.nan, 2]], equal_nan=True) and np.allclose(levels.as_level(b, q), h, equal_nan=True)
    assert levels.as_flow(b, np.array([-8.0, 1]))[0] == np.log2(0.05)


def test_levels_are_told_in_steps_of_the_gauge_and_never_far_outside_its_record(b):
    s, flow = start(b), np.full((DAYS, N), 3.5)
    s.level[-2] = 0.9
    seen = []
    b._trees["level"] = Tree(lambda x: seen.append(x) or np.full(len(x), 2.0))
    assert np.allclose(levels.forecast(b, s, s.flow[-1], flow), 1 + 2 * 0.1)
    first = dict(zip(levels.NAMES, seen[0][0], strict=True))
    assert first["f"] == pytest.approx(5) and first["qf"] == 0.5 and first["t1"] == pytest.approx(1) and first["pos"] == 0.25 and first["k"] == 1
    b._trees["level"] = Tree(1000)
    assert np.allclose(levels.forecast(b, s, s.flow[-1], flow), 3 + 0.5 * 2)
    s.level[-1, 0] = np.nan  # a silent day: from the flow that was told for it
    b._trees["level"] = Tree(0)
    q0 = s.flow[-1].copy()
    q0[-1], q0[-2] = 3.2, np.nan
    out = levels.forecast(b, s, q0, flow)
    assert np.allclose(out[:, 0], 1.2) and np.isnan(out[:, 1]).all()


def test_a_level_gauge_is_told_in_metres_and_its_flow_never(b, calm, monkeypatch):
    out = run.run(b, start(b), MORNING)[0]["stations"]
    assert out["08AA298"]["level"] == [pytest.approx(1.1)] * DAYS and "flow" not in out["08AA298"] and "level" not in out["08AA000"]
    b._trees["moved"] = Tree(0.4)  # what moves the flow moves the level by half of it
    moving = run.run(b, start(b), MORNING)[0]["stations"]["08AA298"]["level"]
    assert moving[0] == pytest.approx(1.1 + 0.2, abs=0.002) and moving[-1] == pytest.approx(1.1 + 0.2 * 0.7**4, abs=0.002)
    b._trees |= {"moved": Tree(0.0), "level": Tree(0.0)}

    def two(b, first, hours):  # each its own level; one also sends a flow for an hour; one sends nonsense
        v, h = steady(hours), np.tile([1.5, 0.5], (hours, 1))
        v[-30, -2:] = 300.0
        h[-30, 1] = 33334.0
        return v, h

    monkeypatch.setattr(sources, "readings", two)
    out, _, last, *_ = run.run(b, start(b), MORNING)
    assert out["stations"]["08AA299"]["level"] == [1.5] * DAYS and out["stations"]["08AA298"]["level"] == [0.5] * DAYS
    assert np.allclose(last.level[-1], [1.5, 0.5]) and np.allclose(last.flow[-3:, -2:], [2.5, 3.5]) and last.flow.max() < 4
    assert all("flow" not in out["stations"][s] for s in ("08AA298", "08AA299"))


# ---- how low and how high (T2185) ----


def test_a_range_goes_with_the_forecast_but_not_with_an_unsure_one_or_a_silent_gauge(b, calm, monkeypatch):
    b._trees |= {"near_l1": Tree(0.0), "far_l1": Tree(0.0), "level": Tree(0.0)}

    def some(b, first, hours):
        v = steady(hours)
        v[-3 - 24 :, 3] = np.nan  # the last day is missing: told, but no range was tested for that
        return v, np.full((hours, 2), 1.0)

    monkeypatch.setattr(sources, "readings", some)
    out = run.run(b, start(b), MORNING)[0]["stations"]
    row = out["08AA000"]
    assert row["flow"] == [8.0] * DAYS and row["from"] == [4.0] * 5 + [3.68] * 4 and row["to"] == [11.3] * 5 + [11.8] * 4  # the last days a little wider
    assert out["08AA299"]["level"] == [1.0] * DAYS and out["08AA299"]["from"] == [0.0] * 5 + [-0.12] * 4 and out["08AA299"]["to"] == [1.5] * 5 + [1.56] * 4
    for s in ("08AA003", "08AA009"):
        assert "flow" in out[s] and "from" not in out[s] and "to" not in out[s]
    b._trees |= {"range_low": Tree(0.2), "range_high": Tree(-0.2)}  # never on the wrong side of the forecast
    row = run.run(b, start(b), MORNING)[0]["stations"]["08AA000"]
    assert row["from"] == row["flow"] == row["to"]


def test_the_range_trees_see_the_forecast_the_rain_to_come_and_the_newest_reading(b):
    seen, s = [], start(b)
    b._trees["range_low"] = Tree(lambda x: seen.append(x) or np.zeros(len(x)))
    s.flow[-2], s.flow[-4] = 2.5, 3.5
    hourly = np.full((features.HOURS + features.AFTER + 4, N), 3.0)
    hourly[-3:, 1], hourly[-9:, 2] = np.nan, np.nan
    w = weather(7.0)
    w["mel"] = w["mel"] + 1
    ranges.ranges(b, s, morning(flow=3.5, middle=3.1), hourly, w)
    x = seen[0].reshape(DAYS, N, -1)
    row = dict(zip(ranges.NAMES, x[1, 1], strict=True))
    assert [row[k] for k in ("k", "a", "f0", "f98", "q98", "lc", "l1", "l0", "t", "d1", "d3", "now")] == pytest.approx([2, 4, 0.1, -1.9, -2, np.log2(15), 3, 3, 6, 0.5, -0.5, -0.1], abs=1e-5)
    assert row["p"] == pytest.approx(0.3) and row["mc"] == pytest.approx(np.log2(3)) and np.isnan(x[0, 2, ranges.NAMES.index("now")])


# ---- moved by new readings and new weather (T2182) ----


def morning(flow=3.5, middle=3.1, high=0.3):
    x = np.ones((DAYS, N))
    return model.Forecast(x * flow, x * high, x * middle)


def go(b, f, later=4, hourly=None, cycle=1, rain=2.0, newest=5.0):
    v = np.full((features.HOURS + features.AFTER + later, N), 3.0) if hourly is None else hourly
    return moved.move(b, f, v, np.full((DAYS, N), rain), np.full((2, N), newest), cycle, 100)


def test_new_readings_move_five_days_and_fade_after(b):
    b._trees |= {"moved": Tree(0.2), "moved_over": Tree(9)}
    f = go(b, morning())
    assert np.allclose(f.middle[:5], 3.3) and np.allclose(f.middle[5:, 0], 3.1 + 0.2 * 0.7 ** np.arange(1, 5)) and f.high[:5].min() > 0.99 and (f.high[5:] == 0.3).all()
    assert np.allclose(f.flow[0], 3.3 + 0.4 * 17 / 21) and np.allclose(f.flow[1:5], 3.7)  # today's lift shrinks as the day is measured
    b._trees["moved_over"] = Tree(-9)
    f = go(b, morning())
    assert np.allclose(f.flow[:4], 3.3) and np.allclose(f.flow[4], 3.7)  # no high water to come: no lift, but for the far days' own


def test_a_gauge_with_no_new_reading_keeps_its_morning(b):
    b._trees |= {"moved": Tree(0.2), "moved_over": Tree(9)}
    v = np.full((features.HOURS + features.AFTER + 10, N), 3.0)
    v[-6:, 2] = np.nan
    v[-4:, 3] = np.nan  # five hours are bridged
    f = go(b, morning(), hourly=v, later=10)
    assert np.allclose(f.flow[:, 2], 3.5) and np.allclose(f.high[:, 2], 0.3) and np.allclose(f.middle[0, 3], 3.3)
    with pytest.raises(ValueError, match="0 to 20"):
        go(b, morning(), later=21)


def test_the_moving_trees_see_how_far_off_the_morning_was_and_the_new_rain(b):
    seen = []
    b._trees["moved"] = Tree(lambda x: seen.append(x) or np.zeros(len(x)))
    v = np.full((features.HOURS + features.AFTER + 9, N), 3.0)
    v[-1, 0] = 4.0
    b.tables["upd_rain"] = np.full((4, N), 2.0)
    rain, newest = np.zeros((DAYS, N)), np.array([[5.0], [7.0]]) * np.ones(N)
    rain[0], rain[1] = 24.0, 12.0
    moved.move(b, morning(middle=3.0), v, rain, newest, 1, 100)
    x = seen[0].reshape(moved.DAYS_MOVED, N, -1)
    row = dict(zip(moved.NAMES, x[2, 0], strict=True))
    assert row["sur"] == 1 and row["h3"] == 1 and row["ab"] == -1 and row["a"] == 9 and row["k"] == 3 and row["p"] == np.float32(0.3) and row["lift"] == 0.5
    assert row["n24"] == pytest.approx(np.log2(11)) and row["c24"] == pytest.approx(np.log2(12 / (20 + 2 + 2)))  # the run of 12 UTC starts at the day's 4th hour
    assert dict(zip(moved.NAMES, x[0, 1], strict=True))["ns"] > 0 and dict(zip(moved.NAMES, x[0, 0], strict=True))["us"] == 0


# ---- the sources ----


def coverage(values, shape=(190, 214)):
    return json.dumps({"ranges": {"x": {"shape": shape, "values": values}}}).encode()


def test_the_early_rain_analysis_stands_in_only_while_the_final_one_is_not_there(b, monkeypatch):
    full, asked = [1.5] * (190 * 214), []

    def get(url, params=None, tries=5, **k):
        asked.append((url.split(":")[4].split("/")[0], params["datetime"]))
        if len(asked) == 1 and "24f" in url and late:
            raise sources.Missing(url)
        return coverage(full)

    monkeypatch.setattr(sources, "get", get)
    for late, kind in ((False, "24f"), (True, "24p")):
        asked.clear()
        sources.rain_grid.cache_clear()
        r, k = sources.rain(b, DAY)
        assert k == kind and np.allclose(r, 1.5) and asked[-1] == (kind, "2026-11-21T06:00:00Z")
    sources.rain_grid.cache_clear()


def test_a_rain_analysis_with_holes_or_of_another_size_is_refused(b, monkeypatch):
    size = 190 * 214
    for body in (coverage([None] * 5000 + [1.0] * (size - 5000)), coverage([1.0] * 100, (10, 10))):
        sources.rain_grid.cache_clear()
        monkeypatch.setattr(sources, "get", lambda *a, body=body, **k: body)
        with pytest.raises(ValueError):
            sources.rain(b, DAY)
    sources.rain_grid.cache_clear()


def test_readings_are_hourly_means_from_midnight_standard_time(b, monkeypatch):
    def get(url, params=None, **k):
        if ("parameters[]", "46") in params:
            assert [p[1] for p in params if p[0] == "stations[]"] == ["08AA299", "08AA298"]
            return b"ID,Date,Parameter,Value/Valeur,Qualifier\n08AA298,2026-11-20T11:20:00Z,46,1.25,\n08AA298,2026-11-20T11:25:00Z,46,99999.000,\n"
        if ("stations[]", "08AA000") not in params:
            return b"\xef\xbb\xbf ID,Date,Parameter/Param\xc3\xa8tre,Value/Valeur,Qualifier\n"
        assert ("start_date", "2026-11-20 08:00:00") in params and ("end_date", "2026-11-21 11:00:00") in params
        rows = "08AA000,2026-11-20T08:00:00Z,47,2,\n08AA000,2026-11-20T08:55:00Z,47,4,\n08AA000,2026-11-21T10:30:00Z,47,9,\n08AA000,2026-11-21T11:00:00Z,47,99,\n"
        return ("ID,Date,Parameter,Value/Valeur,Qualifier\n" + rows).encode()

    monkeypatch.setattr(sources, "get", get)
    v, level = sources.readings(b, DAY, 27)
    assert v.shape == (27, N) and v[0, 0] == 3 and v[26, 0] == 9 and np.isfinite(v).sum() == 2
    assert level.shape == (27, 2) and level[3, 1] == 1.25 and np.isfinite(level).sum() == 1


def test_a_day_needs_18_hours_of_readings():
    v = np.full((24, 2), 4.0)
    v[:6, 0], v[:7, 1] = np.nan, np.nan
    assert sources.log2(sources.daily(v))[0] == 2 and np.isnan(sources.daily(v)[1])


def test_the_two_forecasts_rain_is_averaged_for_two_days_and_keeps_its_share_of_snow():
    f = {"P": np.full((DAYS, 1), 10.0), "mel": np.full((DAYS, 1), 1.0), "liq": np.full((DAYS, 1), 6.0), "T": np.zeros((DAYS, 1))}
    g = sources.with_fine(f, np.full((2, 1), 30.0))
    assert np.allclose(g["P"][:, 0], [20, 20] + [10] * 7) and np.allclose(g["liq"][:, 0], [1 + 0.5 * 20] * 2 + [6] * 7) and f["P"][0, 0] == 10


def test_a_missing_file_is_told_at_once_and_a_broken_service_after_its_tries(monkeypatch):
    class Answer:
        def __init__(self, code):
            self.status_code, self.content = code, b"x"

    calls, waits = [], []
    monkeypatch.setattr(sources.time, "sleep", waits.append)
    for code, error in ((404, sources.Missing), (503, RuntimeError)):
        calls.clear()
        monkeypatch.setattr(sources.requests.Session, "get", lambda self, url, code=code, **k: calls.append(url) or Answer(code))
        with pytest.raises(error, match="https://x/y"):
            sources.get("https://x/y", tries=3)
        assert len(calls) == (1 if code == 404 else 3)
    assert waits == [1, 2]


@pytest.fixture
def gfs(monkeypatch):
    """The U.S. files: each field is its lead hour everywhere. Every (run, lead, grid, word) asked is kept."""
    asked = []

    def read(at, lead, grid, wanted):
        asked.extend((str(at), lead, grid, w) for w in wanted)
        return [np.full((721, 1440) if grid == "0p25" else (181, 360), 273.15 + lead if "TMP" in w and grid == "0p25" else float(lead)) for w in wanted]

    clear = lambda: [f.cache_clear() for f in (sources.temperature_grid, sources.forecast_grids)]  # noqa: E731
    clear()
    monkeypatch.setattr(sources, "gfs", read)
    yield asked
    clear()


def test_which_hours_of_the_forecast_make_a_day(gfs):
    rain, temp = sources.forecast_grids(DAY)
    assert {a[0] for a in gfs} == {"2026-11-20T12"}  # the run of 4 a.m. that day
    assert sorted(a[1] for a in gfs if "APCP" in a[3]) == [18 + 24 * k for k in range(DAYS + 1)]  # the first day starts 06 UTC the next day
    assert all(a[3] == f":APCP:surface:0-{a[1]} hour acc" for a in gfs if "APCP" in a[3])
    assert rain.v.shape == (DAYS, len(rain.lat), len(rain.lon)) and np.allclose(rain.v, 24)
    assert np.allclose(temp.v[:, 0, 0], [30 + 24 * k for k in range(DAYS)])  # the mean of leads 24 and 36, and so on


def test_which_hours_make_the_day_that_was(gfs, monkeypatch):
    g, late = sources.temperature_grid(DAY)
    assert sorted(gfs) == [(t, 0, "0p25", ":TMP:2 m above ground:") for t in ("2026-11-20T12", "2026-11-20T18", "2026-11-21T00", "2026-11-21T06")] and not late
    sources.temperature_grid.cache_clear()
    read = sources.gfs
    monkeypatch.setattr(sources, "gfs", lambda at, lead, *a: (_ for _ in ()).throw(sources.Missing("x")) if (str(at), lead) == ("2026-11-21T06", 0) else read(at, lead, *a))
    g, late = sources.temperature_grid(DAY)
    assert late and np.allclose(g.v, 6 / 4) and ("2026-11-21T00", 6, "0p25", ":TMP:2 m above ground:") in gfs


def test_which_hours_of_the_upper_air_are_read(gfs):
    lat, lon, x = sources.upper(DAY)
    assert {a[:1] + a[2:3] for a in gfs} == {("2026-11-20T12", "1p00")} and x.shape == (12, 8, len(lat), len(lon))
    assert x[:, 0, 0, 0].tolist() == [24 + 6 * i for i in range(12)]
    assert list(dict.fromkeys(a[3] for a in gfs if a[1] == 24)) == [f":{v}:{p} mb:" for v, p in sources.UPPER]


def test_only_a_fields_own_bytes_are_read(monkeypatch):
    asked = []

    def get(url, headers=None, **k):
        asked.append((url, (headers or {}).get("Range")))
        return b"1:0:d=x:AAA:surface:\n2:100:d=x:TMP:2 m above ground:anl:\n3:250:d=x:LAST:surface:\n" if url.endswith(".idx") else b""

    monkeypatch.setattr(sources, "get", get)
    monkeypatch.setattr(sources, "grib", lambda raw: np.zeros(181 * 360))
    sources.gfs(np.datetime64("2026-11-20T06"), 24, "1p00", [":TMP:2 m above ground:", ":LAST:"])
    url = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261120/06/atmos/gfs.t06z.pgrb2.1p00.f024"
    assert asked == [(url + ".idx", None), (url, "bytes=100-249"), (url, "bytes=250-")]
    with pytest.raises(ValueError, match="no field ':GONE:'"):
        sources.gfs(np.datetime64("2026-11-20T06"), 24, "1p00", [":GONE:"])


def test_canadas_fine_forecast_is_the_next_mornings_run_and_only_a_missing_file_is_none(b, monkeypatch):
    b.tables |= {"hrdps_points": np.array(2), "hrdps_river": np.array([0, 1]), "hrdps_point": np.array([0, 1]), "hrdps_weight": np.ones(2), "hrdps_rain": np.ones((2, N))}
    asked = []

    def get(url):
        asked.append(url)
        return int(url.split("_PT")[1][:3])

    monkeypatch.setattr(sources, "get", get)
    monkeypatch.setattr(sources, "grib", lambda lead: np.array([lead, 2.0 * lead]))
    r = sources.hrdps(b, DAY)
    assert np.allclose(r[:, :2], [[24, 48], [24, 48]])  # hours 2 to 26, then 26 to 48 stretched to a whole day
    assert sorted(u.split("/")[-1] for u in asked) == [f"20261121T06Z_MSC_HRDPS_APCP_Sfc_RLatLon0.0225_PT{h}H.grib2" for h in ("002", "026", "048")]
    monkeypatch.setattr(sources, "get", lambda url: (_ for _ in ()).throw(sources.Missing(url)))
    assert sources.hrdps(b, DAY) is None
    monkeypatch.setattr(sources, "get", lambda url: (_ for _ in ()).throw(RuntimeError("503")))
    with pytest.raises(RuntimeError):
        sources.hrdps(b, DAY)


def one_km(b, monkeypatch, gone=()):
    """A 2.5 km grid of three points and a 1 km one of five: two in the first square, two in the second, one beyond; rivers 2 and 3 lie 15 and 5 % on the third square."""
    b.tables |= {"hrdps_points": np.array(3), "hrdps_river": np.array([0, 1, 2, 2, 3, 3]), "hrdps_point": np.array([0, 1, 1, 2, 1, 2]), "hrdps_weight": np.array([1, 1, 0.85, 0.15, 0.95, 0.05]), "hrdps_rain": np.full((2, N), 2.0)}
    coarse = np.array([50.0, 50.0, 50.0]), np.array([-122.0, -121.965, -121.0])
    fine = np.array([50.0, 50.004, 50.0, 50.004, 50.2]), np.array([-122.0, -122.0, -121.965, -121.965, -122.0])
    asked = []

    def get(url, **k):
        asked.append(url)
        if any(g in url for g in gone):
            raise sources.Missing(url)
        west_run = "dd.alpha" in url
        return west_run, int(url.split("_P" if west_run else "_PT")[1][:3])

    monkeypatch.setattr(sources, "get", get)
    monkeypatch.setattr(sources, "grib", lambda x: np.array([1.0, 3, 4, 4, 99]) * x[1] if x[0] else np.array([1.0, 2, 3]) * x[1])
    monkeypatch.setattr(west, "places", lambda x: fine if x[0] else coarse)
    return asked


def test_the_1_km_rain_is_kept_per_river_beside_the_2_5_km_one_of_the_same_hours(b, monkeypatch):
    asked = one_km(b, monkeypatch)
    wet = west.rain(b, DAY)
    assert {n: r["run"] for n, r in wet.items()} == {"night": "2026-11-21T00Z", "eve": "2026-11-20T12Z", "morning": "2026-11-21T06Z"}
    assert np.allclose(wet["night"]["west"][:, :2], [[16, 32], [64, 128], [96, 192]]) and np.allclose(wet["night"]["canada"][:, :3], np.outer([8, 32, 48], [1, 2, 2.15]))
    assert np.isnan(wet["night"]["west"][:, 2]).all() and np.allclose(wet["night"]["west"][:, 3], [32, 128, 192])  # 85 % of a basin is too little, 95 enough
    assert "west" not in wet["morning"] and np.allclose(wet["morning"]["canada"][:, 0], [2, 26, 42, 48])
    assert f"{west.WEST}/12/044/CMC_hrdps_west_APCP_SFC_0_rotated_latlon0.009x0.009_20261120T12Z_P044-00.grib2" in asked
    # the first day is hours 8 to 32 of the run of 00 UTC, the second the 16 hours left and the last 6 of the run of 06 UTC, stretched from 22 hours to 24, all to the record
    assert np.allclose(west.two_days(b, wet["night"]["west"], wet["morning"]["canada"])[:, 0], [48 * 2, (32 + 6) * 24 / 22 * 2])


def test_riffle_is_told_again_from_the_same_with_each_forecast_and_a_run_that_is_gone_is_left_out(b, calm, tmp_path, monkeypatch, capsys):
    out, *_, known, _ = run.run(b, start(b), MORNING)
    assert run.tell(b, known, np.full((2, N), 4.0))[0]["stations"] == out["stations"]  # the live one, told again
    heard = []
    monkeypatch.setattr(west, "tell", lambda b, k, fine: heard.append(fine) or run.tell(b, k, fine))
    monkeypatch.setattr(Bundle, "load", classmethod(lambda c, p: b))
    (tmp_path / "known.pkl").write_bytes(pickle.dumps({**vars(known), "at": (DAY, 0, 0)}))
    args = ["--bundle", "x", "--known", str(tmp_path / "known.pkl"), "--out", str(tmp_path / "west.json")]
    one_km(b, monkeypatch, gone=["20261120T12Z"])
    west.main(args)
    doc = json.loads((tmp_path / "west.json").read_text())
    assert doc["day"] == str(DAY) and set(doc["rain"]) == {"night", "morning"} and "2026-11-20T12Z is left out: Missing" in capsys.readouterr().out
    assert set(doc["forecasts"]["west"]) == {"08AA000", "08AA001", "08AA003"} and len(doc["forecasts"]["canada"]) == 4
    assert np.allclose([h[0, 0] for h in heard], [96, 48])
    assert doc["rain"]["night"]["west"][0][:3] == [16, 32, None]
    monkeypatch.setattr(west, "tell", lambda *a: 1 / 0)
    with pytest.raises(ZeroDivisionError):
        west.main(args)
    assert set(json.loads((tmp_path / "west.json").read_text())["rain"]) == {"night", "morning"}  # the rain is kept all the same
    one_km(b, monkeypatch, gone=["dd.alpha"])
    (tmp_path / "west.json").unlink()
    with pytest.raises(SystemExit, match="neither of the last two 1 km runs"):
        west.main(args)
    assert not (tmp_path / "west.json").exists()


def test_melt_ahead_follows_the_calendar_from_the_day_after(b, gfs):
    b.tables["melt"] = np.repeat(np.arange(1.0, 366)[:, None], N, 1)  # the day of the year, in mm per degree
    f = sources.forecast(b, np.datetime64("2026-12-30"), np.full(2 * N, 1e6))
    warm = np.array([30 + 24 * k for k in range(DAYS)]) - 2.75  # the mean of the two heights
    assert np.allclose(f["mel"][:, 0] / warm, [365, 1, 2, 3, 4, 5, 6, 7, 8])


def test_the_last_day_of_a_leap_year_is_read_as_the_365th(b):
    last = np.datetime64("2028-12-31")
    s = start(b, last - ONE).step(b, np.zeros(CELLS), np.full(CELLS, 9.0), np.full(N, 3.0), np.ones(2))
    far, _, _ = features.table(b, s, np.full((123, N), 3.0), weather(), np.zeros((3, N, 13)))
    assert s.day == last and np.isfinite(col(far, "dclim")).all()


def test_the_flood_model_is_heard_from_a_chance_of_one_in_ten(b):
    wet = np.zeros((NEAR_DAYS, N, 90))
    wet[..., NAMES.index("extm")] = 1
    for chance, share in ((0.1, 0), (0.25, 0.5), (0.4, 1)):
        f = answers(b, near_rows=wet, near_l1=0.2, near_over2=np.log(chance / (1 - chance)), wet_r80=2.0)
        assert np.allclose(f.flow[:4], 3.2 + share * 1.8)


def test_the_newest_rain_is_the_runs_first_24_and_48_hours_over_each_basin(b, monkeypatch):
    asked = []

    def gfs(run, lead, grid, wanted):
        asked.append((str(run), lead, *wanted))
        return [np.full((721, 1440), lead / 10)]

    monkeypatch.setattr(sources, "gfs", gfs)
    x = sources.newest_rain(b, DAY, 3)
    assert np.allclose(x[0], 2.4) and np.allclose(x[1], 4.8) and x.shape == (2, N)
    assert sorted(asked) == [("2026-11-22T00", 24, ":APCP:surface:0-1 day acc"), ("2026-11-22T00", 48, ":APCP:surface:0-2 day acc")]
