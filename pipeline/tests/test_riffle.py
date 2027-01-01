"""T2174: RIFFLE, our own river forecast, on an invented bundle of 300 rivers. The real bundle is not in git, so what is held here is the
code round the trees: the water of a day, what the trees are given, how their answers are put together, what a run keeps, and that a
missing or odd input stops it instead of giving a guess."""

from __future__ import annotations

import json
from datetime import UTC, datetime

import numpy as np
import pytest

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.gauges.riffle import features, model, run, sources
from pipeline.gauges.riffle.bundle import DAYS, NEAR_DAYS, Bundle
from pipeline.gauges.riffle.water import KEEP, SMOOTH, State, bucket, rise, snow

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
    }
    for m in ("bucket", "phys"):
        t |= {f"{m}_{k}": np.full(N, v) for k, v in dict(X=100.0, b=1.0, kf=3.0, f=0.6, ks=60.0, c=0.1, g=1.0, m=1.0, gm=0.0).items()}
    b = Bundle(t, {}, NAMES, "test")
    b._trees = {"near_l1": Tree(0.1), "near_over": Tree(-9), "near_over2": Tree(-9), "near_q80": Tree(0.5), "near_sz": Tree(0.0), "wet_r80": Tree(0.0),
                "far_l1": Tree(0.2), "far_over": Tree(-9), "far_q80": Tree(0.6)}
    return b


def start(b: Bundle, day=DAY - ONE * 3, flow=3.0) -> State:
    z = lambda *s: np.zeros(s)  # noqa: E731
    return State(day, z(len(b["band_cell"])), z(3, N) + 20, z(N), z(3, N) + 20, z(N), z(len(SMOOTH), N), z(KEEP, N), z(KEEP, N), z(KEEP, N) + 5, z(N), z(N), z(KEEP, N) + flow)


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
    n = s.step(b, np.full(CELLS, 10.0), np.full(CELLS, 9.0), np.full(N, 4.0))
    assert n.day == s.day + ONE and (n.flow[-1] == 4).all() and (n.flow[-2] == 3).all() and np.allclose(n.liq[-1], 10) and n.flow.shape == (KEEP, N)
    assert s.flow[-1, 0] == 3  # the old state is untouched: the run keeps it
    snowy = start(b, np.datetime64("2026-09-14"))
    snowy.swe = snowy.swe + 50
    assert snowy.step(b, np.zeros(CELLS), np.full(CELLS, -9.0), np.full(N, 4.0)).swe.max() == 0


def test_a_step_refuses_gaps_and_wrong_sizes(b):
    ok = np.zeros(CELLS)
    for rain, temp, flow in ((ok * np.nan, ok, np.zeros(N)), (ok, ok * np.nan, np.zeros(N)), (ok[:-1], ok, np.zeros(N)), (ok, ok, np.zeros(N - 1))):
        with pytest.raises(ValueError):
            start(b).step(b, rain, temp, flow)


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
    out = run.as_file(b, f, DAY, "24f", [])
    assert out["stations"]["08AA003"]["high"] is None and out["stations"]["08AA004"]["high"][0] == 1


# ---- a run ----


@pytest.fixture
def calm(b, monkeypatch):
    """Every source answers: 2 mm of rain a day, 8 m3/s everywhere."""
    asked = []
    monkeypatch.setattr(sources, "rain", lambda b, d: (asked.append(str(d)) or np.full(CELLS, 2.0), "24p" if d == DAY else "24f"))
    monkeypatch.setattr(sources, "temperature", lambda b, d: (np.full(CELLS, 5.0), False))
    monkeypatch.setattr(sources, "readings", lambda b, first, last: np.full((int((last - first).astype(int) + 1) * 24 + 3, N), 8.0))
    monkeypatch.setattr(sources, "hrdps", lambda b, d: np.full((2, N), 4.0))
    monkeypatch.setattr(sources, "upper", lambda d: (np.arange(46.0, 63), np.arange(-146.0, -108), np.full((12, 8, 17, 38), 1.0)))
    monkeypatch.setattr(sources, "forecast", lambda b, d, swe, fine: weather())
    return asked


def test_a_run_reads_the_days_since_its_state_and_keeps_one_two_days_back(b, calm):
    out, keep, last = run.run(b, start(b, DAY - ONE * 5), DAY)
    assert calm == [str(DAY - ONE * i) for i in (4, 3, 2, 1, 0)]
    assert keep.day == DAY - ONE * 2 and last.day == DAY
    assert out["day"] == "2026-11-20" and out["days"][0] == "2026-11-21" and len(out["days"]) == DAYS and out["rain"] == "24p" and out["without"] == []
    row = out["stations"]["08AA000"]
    assert len(out["stations"]) == N and row["flow"] == [pytest.approx(8 * 2**0.1, rel=0.01)] * 4 + [pytest.approx(8 * 2**0.2, rel=0.01)] * 5 and row["high"] == [0] * 9
    json.dumps(out, allow_nan=False)
    # the next morning starts from that state; the same morning again gives the same answer
    again, _, _ = run.run(b, keep, DAY)
    assert again["stations"] == out["stations"]
    assert run.run(b, keep, DAY + ONE * 1)[1].day == DAY - ONE * 1


def test_a_run_from_a_fresh_state_keeps_it_when_nothing_older_was_read(b, calm):
    s = start(b, DAY - ONE * 1)
    assert run.run(b, s, DAY)[1] is s


def test_a_state_of_the_day_or_too_old_is_refused_before_anything_is_read(b, calm):
    for day in (DAY, DAY + ONE * 1, DAY - ONE * (run.MOST + 1)):
        with pytest.raises(ValueError, match="the state is of"):
            run.run(b, start(b, day), DAY)
    assert calm == []


def test_with_too_few_gauges_there_is_no_forecast(b, calm, monkeypatch):
    def half(b, first, last):
        v = np.full((int((last - first).astype(int) + 1) * 24 + 3, N), 8.0)
        v[:, 200:] = np.nan
        return v

    monkeypatch.setattr(sources, "readings", half)
    with pytest.raises(ValueError, match="only 200 of 300"):
        run.run(b, start(b), DAY)


def test_every_stand_in_is_named_in_the_file(b, calm, monkeypatch):
    monkeypatch.setattr(sources, "rain", lambda b, d: (np.full(CELLS, 2.0), "24f" if d == DAY - ONE else "24p"))
    monkeypatch.setattr(sources, "temperature", lambda b, d: (np.full(CELLS, 5.0), d == DAY))
    assert run.run(b, start(b), DAY)[0]["without"] == ["final rain 2026-11-18", "temperature 2026-11-20"]


def test_a_missing_input_stops_the_run_but_for_canadas_fine_forecast(b, calm, monkeypatch):
    monkeypatch.setattr(sources, "hrdps", lambda b, d: None)
    assert run.run(b, start(b), DAY)[0]["without"] == ["hrdps"]
    for name in ("rain", "temperature", "readings", "upper", "forecast"):
        with monkeypatch.context() as m:
            m.setattr(sources, name, lambda *a: (_ for _ in ()).throw(sources.Missing(name)))
            with pytest.raises(sources.Missing):
                run.run(b, start(b), DAY)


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
        assert z["past_rain"].shape == (7, 2, 3) and z["ahead_temp"].shape == (4, 2, 3) and z["flow"].shape == (KEEP, N) and np.allclose(z["flow"], 8)
        assert z["past_ends"][-1] == np.datetime64("2026-11-21T06") and z["ahead_ends"][0] == np.datetime64("2026-11-22T06") and z["flow_days"][-1] == DAY
    assert "300 of 300 gauges" in capsys.readouterr().out
    monkeypatch.setattr(sources, "rain_grid", lambda d: (_ for _ in ()).throw(RuntimeError("away")))
    (tmp_path / "out/shared.npz").unlink()
    run.main([*args, str(DAY)])  # the forecast stands without what only the next step reads, and the log says so
    assert not (tmp_path / "out/shared.npz").exists() and "::warning::shared.npz was not made: RuntimeError: away" in capsys.readouterr().out
    with pytest.raises(ValueError, match="not over yet"):
        run.main([*args, "2999-01-01"])


def test_the_last_whole_day_needs_the_three_hours_after_it():
    at = lambda h, m=0: str(run.last_whole_day(datetime(2026, 11, 21, h, m, tzinfo=UTC)))  # noqa: E731
    assert [at(10, 59), at(11), at(18), at(7)] == ["2026-11-19", "2026-11-20", "2026-11-20", "2026-11-19"]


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
        if ("stations[]", "08AA000") not in params:
            return b"\xef\xbb\xbf ID,Date,Parameter/Param\xc3\xa8tre,Value/Valeur,Qualifier\n"
        assert ("start_date", "2026-11-20 08:00:00") in params and ("end_date", "2026-11-21 11:00:00") in params
        rows = "08AA000,2026-11-20T08:00:00Z,47,2,\n08AA000,2026-11-20T08:55:00Z,47,4,\n08AA000,2026-11-21T10:30:00Z,47,9,\n08AA000,2026-11-21T11:00:00Z,47,99,\n"
        return ("ID,Date,Parameter,Value/Valeur,Qualifier\n" + rows).encode()

    monkeypatch.setattr(sources, "get", get)
    v = sources.readings(b, DAY, DAY)
    assert v.shape == (27, N) and v[0, 0] == 3 and v[26, 0] == 9 and np.isfinite(v).sum() == 2


def test_a_day_needs_18_hours_of_readings():
    v = np.full((24, 2), 4.0)
    v[:6, 0], v[:7, 1] = np.nan, np.nan
    assert sources.daily(v)[0] == 2 and np.isnan(sources.daily(v)[1])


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


def test_melt_ahead_follows_the_calendar_from_the_day_after(b, gfs):
    b.tables["melt"] = np.repeat(np.arange(1.0, 366)[:, None], N, 1)  # the day of the year, in mm per degree
    f = sources.forecast(b, np.datetime64("2026-12-30"), np.full(2 * N, 1e6), None)
    warm = np.array([30 + 24 * k for k in range(DAYS)]) - 2.75  # the mean of the two heights
    assert np.allclose(f["mel"][:, 0] / warm, [365, 1, 2, 3, 4, 5, 6, 7, 8])


def test_the_last_day_of_a_leap_year_is_read_as_the_365th(b):
    last = np.datetime64("2028-12-31")
    s = start(b, last - ONE).step(b, np.zeros(CELLS), np.full(CELLS, 9.0), np.full(N, 3.0))
    far, _, _ = features.table(b, s, np.full((123, N), 3.0), weather(), np.zeros((3, N, 13)))
    assert s.day == last and np.isfinite(col(far, "dclim")).all()


def test_the_flood_model_is_heard_from_a_chance_of_one_in_ten(b):
    wet = np.zeros((NEAR_DAYS, N, 90))
    wet[..., NAMES.index("extm")] = 1
    for chance, share in ((0.1, 0), (0.25, 0.5), (0.4, 1)):
        f = answers(b, near_rows=wet, near_l1=0.2, near_over2=np.log(chance / (1 - chance)), wet_r80=2.0)
        assert np.allclose(f.flow[:4], 3.2 + share * 1.8)
