"""T2177: SILT, how clear the rivers are, on an invented bundle of three stretches. The real bundle is not in git, so what is held here is the code
round the trees: which gauges and which rain days answer for a stretch, which section gets which stretch, and that an odd input never gives a guess."""
from __future__ import annotations

import gzip
import hashlib
import json
import sqlite3
import sys
import types
import zipfile
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import pytest
import yaml

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.deliver.release import lines
from pipeline.gauges.silt import model, run

LAST, ONE = np.datetime64("2026-11-20"), np.timedelta64(1, "D")
NOW = datetime(2026, 11, 21, 13, 0, tzinfo=UTC)  # 5 in the morning in Vancouver
HANDLES = "0123456789abcdef"


class Tree:
    def predict(self, x):
        assert x.shape[1] == len(model.FEATURES)
        return np.zeros(len(x))


def make() -> model.Bundle:
    """Stretch 0: gauge 0 alone. 1: gauge 1, then gauge 0. 2: a gauge that never answers. Clarity goes with the rain alone (coef 7)."""
    coef = np.zeros((3, 11), "f4")
    coef[:, 7] = 1
    pick = np.full((3, 8), -1, "i2")
    pick[0, 0], pick[1, :2], pick[2, 0] = 0, (1, 0), 2
    weight = np.zeros((3, 8), "f4")
    weight[0, 0], weight[1, :2], weight[2, 0] = 1, (3, 1), 1
    return model.Bundle({
        "blue_line": np.array([10, 10, 20]), "from_m": np.array([0, 1000, 0]), "to_m": np.array([1000, 5000, 800]), "coef": coef,
        "sampled": np.array([[-0.1, 0, 0]] * 3, "f4"), "usual": np.zeros((3, 3), "f4"), "sure": np.array([[2, 0, 0], [1, 0, 0], [0, 0, 0]], "i1"),
        "gauges": np.array(["08AA001", "08AA002", "08AA003"]), "history": np.log(np.tile([1.0, 10, 100], (3, 1))), "history_at": np.array([0, 0.5, 1]),
        "high": np.log(np.full(3, 50.0)), "pick": pick, "pick_weight": weight, "piece_lat": np.array([50.0, 51]), "piece_lon": np.array([-122.0, -121]),
        "land_from": np.array([0, 1, 2, 3]), "land_piece": np.array([0, 1, 0]), "land_weight": np.ones(3, "f2"), "piece_known": np.ones(2, bool),
        "point_count": np.array([2, 0, 1], "i2"), "point_lat": np.array([497000, 497120, 492120], "i4"), "point_lon": np.array([-1231000, -1231050, -1211050], "i4"), "heavy_rain": np.full(3, 30.0),
    }, [Tree()] * 3, "test")


def weather(past=(0.0,) * 7, ahead=(0.0,) * 9, temp=5.0) -> dict[str, np.ndarray]:
    grid = lambda v: np.stack([np.full((3, 3), x, "f4") for x in v])  # noqa: E731
    six = lambda d: d.astype("M8[h]") + np.timedelta64(6, "h")  # noqa: E731
    at = {f"{k}_{a}": v for k in ("past_rain", "past_temp", "ahead") for a, v in (("lat", np.array([52.0, 51, 50])), ("lon", np.array([-122.0, -121, -120])))}
    return at | {
        "past_ends": np.array([six(LAST - ONE * (5 - k)) for k in range(7)]), "ahead_ends": np.array([six(LAST + ONE * (k + 2)) for k in range(9)]),
        "past_rain": grid(past), "past_temp": grid([temp] * 7), "ahead_rain": grid(ahead), "ahead_temp": grid([temp] * 9),
        "stations": np.array(["08AA001", "08AA002", "08AA003"]), "flow_days": LAST - ONE * np.arange(31)[::-1],
        "flow": np.tile(np.array([10, 10, np.nan], "f4"), (31, 1)),
    }


def riffle(**more) -> dict:
    return {"format": FEED_FORMATS["riffle_run"], "day": str(LAST), "days": [str(LAST + ONE * k) for k in range(1, 10)],
            "stations": {s: {"flow": [10.0] * 9} for s in ("08AA001", "08AA002")}} | more


def release() -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    #                    sid, stream, from, to: the third lies mostly on stretch 1; stream 15 is on no stretch of ours
    lines.write(con, [(1, 10, 0, 600), (2, 10, 600, 900), (3, 10, 900, 4000), (4, 15, 0, 50), (5, 20, 0, 800)])
    return con


def test_a_stretch_reads_the_flow_of_its_first_five_gauges_that_answer():
    b = make()
    days = np.full((31, 3), 10.0)
    days[-1], days[:, 2] = (100, 10, np.nan), np.nan
    q = model.flow(b, days)
    assert q[0] == pytest.approx([1, np.log(10), np.log(10), np.log(10), np.log(2), 1], abs=1e-5)
    assert q[1, 0] == pytest.approx(0.75 * 0.5 + 0.25 * 1) and q[1, 5] == 1  # three parts the near gauge, and the highest of the two
    assert np.isnan(q[2]).all()
    b.tables["pick"][0] = [2, 1, 1, 1, 1, 1, 0, 0]  # the silent gauge does not count as one of the five
    b.tables["pick_weight"][0] = 1
    assert model.flow(b, days)[0, 0] == pytest.approx(0.5)


def test_a_day_counts_the_rain_of_the_day_itself_and_the_two_before():
    b = make()
    # 15 mm fell on the last whole day and 15 mm come tomorrow: today has 15, tomorrow 30, the two days after 15
    day, s = run.estimate(b, riffle(), weather(past=(0, 0, 0, 0, 0, 0, 15), ahead=(0, 15) + (0,) * 7))
    assert day == LAST + ONE
    # guess = rain / 30 - 0.1: 15 mm 0.4 (clear), 30 mm 0.9 (coloured)
    assert s.tolist() == [[1, 1, -1], [2, 2, -1], [1, 1, -1], [1, 1, -1]] + [[0, 0, -1]] * 5
    assert run.estimate(b, riffle(), weather())[1].tolist() == [[0, 0, -1]] * 9


def test_snow_does_not_colour_a_river():
    assert run.liquid(np.full(3, 10.0), np.array([-1.0, 0, 1])).tolist() == [0, 5, 10]
    assert run.estimate(make(), riffle(), weather(past=(0, 0, 0, 0, 30, 30, 30), temp=-3))[1][0].tolist() == [0, 0, -1]


def test_low_land_gets_rain_where_the_weather_map_sees_the_snow_of_the_mountains():
    b, snow = make(), weather(past=(0, 0, 0, 0, 30, 30, 30), ahead=(30,) * 9, temp=-3)
    b.tables["piece_warmer"] = np.array([5.0, 0], "f4")  # stretch 1's land lies as high as its cell
    got = run.estimate(b, riffle(), snow)[1]
    assert (got[:, 0] == 3).all() and (got[:, 1] == 0).all()


def test_land_the_rain_analysis_never_reaches_gives_no_answer_even_on_forecast_days():
    b = make()
    b.tables["piece_known"] = np.array([True, False])
    w = weather(past=(0, 0, 0, 0, 0, 0, 30), ahead=(30,) * 9)
    w["past_rain"][:, 1] = np.nan
    assert run.estimate(b, riffle(), w)[1][:, 1].tolist() == [-1] * 9 and (run.estimate(b, riffle(), w)[1][:, 0] >= 2).all()
    # a stretch with a third of its land out of reach: that third is dry in the forecast too
    b.tables |= {"land_from": np.array([0, 2, 3, 4]), "land_piece": np.array([0, 1, 0, 0]), "land_weight": np.array([2, 1, 1, 1], "f2")}
    assert model.rain(b, np.full((3, 2), 30.0))[0] == pytest.approx(2 * 90 / 30)


def test_a_gap_in_one_days_rain_leaves_out_its_stretches_and_a_wide_one_stops_the_run():
    b = make()
    wet = np.full((3, 2), 10.0)
    wet[1, 1] = np.nan
    assert np.isnan(model.rain(b, wet)).tolist() == [False, True, False]
    w = weather()
    w["past_rain"][6, 1] = np.nan  # one of the two pieces
    with pytest.raises(ValueError, match="rain of 2026-11-20 is unknown for 50%"):
        run.estimate(b, riffle(), w)


def test_the_whole_sum_by_hand_on_a_summer_day():
    """One stretch, every coefficient another number, flow that changes every day, trees that answer with what they are given."""
    day = np.datetime64("2026-08-20")
    b = make()
    c = np.array([0.1, 0.02, -0.03, 0.04, 0.05, 0.6, -0.7, 0.08, 0.09, 0.11, -0.12])
    b.tables |= {"coef": np.tile(c, (3, 1)), "sampled": np.array([[9, 9, 0.25]] * 3), "usual": np.array([[9, 9, 0.5]] * 3)}
    given = []

    class Told:
        def predict(self, x):
            given.append(x)
            return x @ np.array([1, 2, 3, 4, 5, 6, 7, 8, 9.0]) / 1000

    b.trees = [Told(), Tree()]
    flow = np.full((31, 3), np.nan)
    flow[:, 0] = 20 + np.arange(31.0)  # 50 on the day, 49 before it, 47 three days before
    flow[4, 0] = 80  # the highest of the days before
    q = model.flow(b, flow)
    share = 0.5 + 0.5 * np.log(50 / 10) / np.log(10)
    assert q[0] == pytest.approx([share, np.log(50 / 49), np.log(50 / 47), np.log(50 / 80), 0, share], abs=1e-6)
    got = model.guess(b, day, q, np.array([2.5, 0, 0]))[0]
    t, p = 2 * np.pi * 232 / 365, share - 0.5  # August 20 is day 232; the rain counts up to 2
    s, k = np.sin(t), np.cos(t)
    line = 0.25 + c @ [1, s, k, np.sin(2 * t), np.cos(2 * t), p, p * p, 2, 1.3, p * s, p * k]
    told = [share, np.log(50 / 49), np.log(50 / 47), np.log(50 / 80), 0, share, 2.5, line, 0.5]
    assert given[0][0] == pytest.approx(told, abs=1e-5)
    assert got == pytest.approx(line + np.arange(1, 10) @ told / 1000 / 2, abs=1e-5)
    flow[:16, 0] = np.nan  # 14 days are too few to tell a highest one
    assert np.isnan(model.flow(b, flow)[0, 3]) and np.isfinite(model.flow(b, flow)[0, :3]).all()


def test_what_anglers_saw_moves_the_finished_answer_of_its_stretch_alone():
    """(T2206) Twice as cloudy is twice the NTU told, whatever the trees make of it: they never see the level."""
    day, b = np.datetime64("2026-08-20"), make()
    seen = []

    class Bent:
        def predict(self, x):
            seen.append(x)
            return x[:, 7] ** 2

    b.trees = [Bent()]
    q = model.flow(b, np.full((31, 3), 20.0))
    before = model.guess(b, day, q, np.ones(3))
    b.tables["level"] = np.array([np.log10(2), 0, np.log10(0.7)], "f4")
    after = model.guess(b, day, q, np.ones(3))
    assert 10 ** (after - before) == pytest.approx([2, 1, 0.7], abs=1e-6)
    assert (seen[0] == seen[1]).all()


def test_each_day_reads_its_own_flow_and_its_own_warmth(monkeypatch):
    seen = []
    monkeypatch.setattr(model, "flow", lambda b, d: seen.append(d[:, 0].copy()) or np.zeros((3, 6)))
    w = weather(ahead=(30,) * 9)
    w["flow"] = np.tile(np.arange(31.0)[:, None], (1, 3))
    w["ahead_temp"][2:] = -5  # from the third day ahead on it is snow
    steps = run.estimate(make(), riffle(stations={"08AA001": {"flow": [101.0, 102, 103, 104, 105, 106, 107, 108, 109]}}), w)[1]
    assert [(s[0], s[-2], s[-1]) for s in seen] == [(1, 30, 101)] + [(k, 99 + k, 100 + k) for k in range(2, 10)]
    assert steps[:, 0].tolist() == [2, 3, 3, 2] + [0] * 5  # 30, 60, 60, 30 and then 0 mm of rain in three days


def test_a_gauge_in_ice_goes_on_from_its_own_readings(monkeypatch):
    """RIFFLE tells the real flow there, the days past are the lifted ones (T2195)."""
    seen = []
    monkeypatch.setattr(model, "flow", lambda b, d: seen.append(d[-1, :2].tolist()) or np.zeros((3, 6)))
    w = weather() | {"lifted": np.full((9, 3), 9.0)}
    run.estimate(make(), riffle(stations={"08AA001": {"flow": [3.0] * 9, "ice": True}, "08AA002": {"flow": [3.0] * 9}}), w)
    assert seen == [[9, 3]] * 9


def test_a_bundle_made_for_other_inputs_is_refused(tmp_path, monkeypatch):
    with zipfile.ZipFile(tmp_path / "b.zip", "w") as z:
        z.writestr("about.json", json.dumps({"format": 2, "features": model.FEATURES[::-1], "trees": 0, "version": "x"}))
    monkeypatch.setitem(sys.modules, "lightgbm", types.ModuleType("lightgbm"))  # the daily job alone installs it
    with pytest.raises(ValueError, match="this code reads 2 with"):
        model.Bundle.load(str(tmp_path / "b.zip"))


def test_grids_are_read_north_up_and_south_up_alike():
    lat, lon, v = np.array([50.0, 51, 52]), np.array([-122.0, -121]), np.arange(6.0).reshape(1, 3, 2)
    la, lo = np.array([50.5, 52, 49]), np.array([-121.5, -121, -130])
    up = run.on_points(lat, lon, v, la, lo)
    assert up.tolist() == [[1.5, 5, 0]] and np.array_equal(up, run.on_points(lat[::-1], lon, v[:, ::-1], la, lo))
    assert run.on_points(lat, lon, v, np.array([50.9]), np.array([-121.9]), nearest=True).tolist() == [[2]]


@pytest.mark.parametrize("change,why", [
    ({"flow_days": LAST - ONE * np.arange(1, 32)[::-1]}, "days of flow up to 2026-11-19"),
    ({"past_ends": weather()["past_ends"] + np.timedelta64(24, "h")}, "weather days end")])
def test_files_of_another_day_or_order_stop_the_run(change, why):
    with pytest.raises(ValueError, match=why):
        run.estimate(make(), riffle(), weather() | change)


def test_gauges_are_found_by_name_whatever_riffle_lists():
    w = weather()
    want = run.estimate(make(), riffle(), w)[1]
    more = w | {"stations": np.array(["08ZZ999", "08AA002", "08AA001"]), "flow": w["flow"][:, [2, 1, 0]]}
    assert np.array_equal(run.estimate(make(), riffle(), more)[1], want)
    without = w | {"stations": w["stations"][1:], "flow": w["flow"][:, 1:]}
    assert run.estimate(make(), riffle(stations={"08AA002": {"flow": [10.0] * 9}}), without)[1][0].tolist() == [-1, 0, -1]
    a = riffle(stations={"08AA001": {"level": [1.2] * 9}, "08AA002": {"flow": [10.0] * 9}})  # RIFFLE tells only the level there
    assert run.estimate(make(), a, without)[1][0].tolist() == [-1, 0, -1]


def test_days_that_do_not_follow_stop_the_run():
    with pytest.raises(ValueError, match="do not follow"):
        run.estimate(make(), riffle(day="2026-11-19"), weather())


def test_a_section_takes_the_stretch_that_covers_most_of_it():
    sid, which = run.sections(make(), release())
    assert sid.tolist() == [1, 2, 3, 5] and which.tolist() == [0, 0, 1, 2]


def test_a_section_under_half_covered_is_left_out():
    con = sqlite3.connect(":memory:")
    lines.write(con, [(1, 20, 0, 1601), (2, 20, 1601, 1700), (3, 30, 0, 5)])  # stretch 2 covers 800 m of stream 20
    with pytest.raises(ValueError, match="no section"):
        run.sections(make(), con)


def test_the_steps_are_cut_at_1_3_and_10_ntu():
    assert model.steps(np.log10([0.99, 1.01, 2.99, 3.01, 9.9, 10.1, np.nan])).tolist() == [0, 1, 1, 2, 2, 3, -1]


@pytest.mark.parametrize("day,k", [("2026-11-01", 0), ("2026-03-31", 0), ("2026-04-01", 1), ("2026-06-30", 1), ("2026-07-01", 2), ("2026-10-31", 2)])
def test_seasons(day, k):
    assert model.season(np.datetime64(day)) == k


def call(tmp_path, monkeypatch, r=None, shared=True, now=NOW):
    (tmp_path / "riffle.json").write_text(json.dumps(r or riffle()))
    if shared:
        np.savez(tmp_path / "shared.npz", **weather(past=(0, 0, 0, 0, 0, 0, 30)))
    monkeypatch.setattr(model.Bundle, "load", classmethod(lambda c, p: make()))
    monkeypatch.setattr(run, "FEWEST", 0.6)
    monkeypatch.setattr(run, "release_lines", lambda data: (HANDLES, release()))
    run.main(["--bundle", "x", "--riffle", str(tmp_path / "riffle.json"), "--shared", str(tmp_path / "shared.npz"), "--data", "https://x", "--out", str(tmp_path / "out")], now)
    return {p.stem: json.loads(p.read_text()) for p in (tmp_path / "out").glob("*.json")}


def test_a_run_writes_the_apps_file_and_names_it(tmp_path, monkeypatch):
    made = call(tmp_path, monkeypatch)
    name = made["latest"]["places"]
    assert made == {
        "latest": {"format": "clarity-run/1", "madeAt": "2026-11-21T13:00:00Z", "handles": [HANDLES], "places": name},
        f"places-{name}": {"format": "clarity-places/1", "set": name, "n": [2, 0, 1], "lat": [497000, 120, -5000], "lon": [-1231000, -50, 20000]},
        # section 5 lies on the stretch no gauge answers for: it is left out
        HANDLES: {"format": "river-clarity/1", "section_handles": HANDLES, "made_at": "2026-11-21T13:00:00Z", "from": "2026-11-21", "sid": [1, 1, 1],
                  "steps": ["222"] * 2 + ["000"] * 7, "sure": "221",
                  "stretches": {"set": name, "steps": ["22-"] * 2 + ["00-"] * 7}}}  # every stretch has its place in the row


def test_how_sure_is_told_for_the_days_own_season():
    b = make()
    b.tables["sure"] = np.array([[2, 1, 0]] * 3)
    sure = lambda day: run.as_file(b, HANDLES, "x", np.datetime64(day), np.zeros((4, 3), int), np.array([1]), np.array([0]), "s")["sure"]  # noqa: E731
    assert [sure(d) for d in ("2026-12-01", "2026-05-01", "2026-08-01")] == ["2", "1", "0"]


def test_a_forecast_in_another_format_stops_the_run(tmp_path, monkeypatch):
    with pytest.raises(ValueError, match="format riffle-run/9"):
        call(tmp_path, monkeypatch, riffle(format="riffle-run/9"))


def test_the_sets_name_changes_with_the_points_and_with_the_stretches():
    sets = {run.places(make())["set"]}
    for k in ("point_lat", "point_lon", "blue_line", "from_m", "to_m"):
        b = make()
        b.tables[k] = b[k] + 1
        sets.add(run.places(b)["set"])
    assert len(sets) == 6 and run.places(make())["set"] in sets and all(len(s) == 12 for s in sets)
    for k, v in (("point_count", [2, 1]), ("point_count", [2, 1, 1]), ("point_lon", [1, 2])):
        b = make()
        b.tables[k] = np.array(v)
        with pytest.raises(ValueError, match="places for"):
            run.places(b)


def test_the_places_tell_from_which_zoom_the_map_draws_each_stretch():
    b = make()
    b.tables["magnitude"] = np.array([20_000, 60, 0])
    p = run.places(b)
    assert p["z"] == [4, 9, 13] and p["set"] != run.places(make())["set"]
    assert "z" not in run.places(make())  # a bundle from before it
    b.tables["magnitude"] = np.array([20_000, 60])
    with pytest.raises(ValueError, match="2 magnitudes for 3"):
        run.places(b)


def test_no_weather_file_or_another_day_writes_nothing_and_says_so(tmp_path, monkeypatch, capsys):
    assert call(tmp_path, monkeypatch, shared=False) == {} and "no shared.npz" in capsys.readouterr().out
    assert call(tmp_path, monkeypatch, now=datetime(2026, 11, 22, 13, tzinfo=UTC)) == {} and "today is 2026-11-22" in capsys.readouterr().out


def test_too_few_answers_write_nothing(tmp_path, monkeypatch):
    with pytest.raises(ValueError, match="only 33%"):
        call(tmp_path, monkeypatch, riffle(stations={"08AA001": {"flow": [10.0] * 9}}) | {"stations": {"08AA001": {"flow": [None] * 9}, "08AA002": {"flow": [10.0] * 9}}})
    assert not (tmp_path / "out").exists()


def test_the_release_file_must_be_the_one_its_manifest_names(monkeypatch, tmp_path):
    db = tmp_path / "l.sqlite"
    con = sqlite3.connect(db)
    lines.write(con, [(1, 10, 0, 600)])
    con.commit()
    con.close()
    raw = db.read_bytes()
    sha = {"v": hashlib.sha256(raw).hexdigest()}

    class Answer:
        def __init__(self, content): self.content = content
        def raise_for_status(self): pass
        def json(self): return {"files": {"lines": {"url": "r-1/lines.sqlite.gz", "sha256": sha["v"], "section_handles": HANDLES}}}

    monkeypatch.setattr("requests.get", lambda url, **k: {"https://x/release/manifest.json": Answer(b""), "https://x/release/r-1/lines.sqlite.gz": Answer(gzip.compress(raw))}[url])
    handles, got = run.release_lines("https://x")
    assert handles == HANDLES and got.execute("SELECT count(*) FROM section_line").fetchone() == (1,)
    sha["v"] = "0" * 64
    with pytest.raises(ValueError, match="not the file its manifest names"):
        run.release_lines("https://x")


def test_the_clarity_steps_come_after_riffles_upload_and_cannot_fail_it():
    steps = yaml.safe_load((Path(__file__).resolve().parents[2] / ".github/workflows/feeds-riffle.yml").read_text())["jobs"]["riffle"]["steps"]
    names = [s.get("name", "") for s in steps]
    mine = [i for i, n in enumerate(names) if n.startswith("clarity ")]
    assert len(mine) == 3 and min(mine) > next(i for i, n in enumerate(names) if n.startswith("3/3"))
    for i in mine:
        assert steps[i]["continue-on-error"] is True and steps[i]["timeout-minutes"] <= 5 and "inputs.clarity" in steps[i]["if"]
    assert "env.UPLOAD == 'true'" in steps[mine[2]]["if"] and "steps.silt.outcome == 'success'" in steps[mine[2]]["if"]
    assert '[ "$f" = out/clarity/latest.json ] || put' in steps[mine[2]]["run"] and steps[mine[2]]["run"].rstrip().endswith("latest.json latest.json")
