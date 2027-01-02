"""T2184: the gauges below dams, on invented trees. The real ones are not in git, so what is held here is the code round them: that a forecast nobody can make is
taken out even when everything else fails, that a low chance is never a warning, and that the columns and days are the right ones."""
from __future__ import annotations

import json
import sys
import types
import zipfile
from pathlib import Path

import numpy as np
import pytest
import yaml

from pipeline.common.feed_formats import FEED_FORMATS
from pipeline.gauges.dams import model, run

LAST, ONE = np.datetime64("2026-12-07"), np.timedelta64(1, "D")
KNOWN = {
    "08AA001": {"kind": "dam", "warns": "well", "near": ["08AA009", "08AA008"]}, "08AA002": {"kind": "weir", "warns": "roughly", "near": ["08AA009"]},
    "08AA003": {"kind": "dam", "warns": "no", "near": ["08AA009"]},
}
NAMES = [*KNOWN, "08AA008", "08AA009"]


class Tree:
    """A tree that answers with a function of its columns, by name."""

    def __init__(self, names, f):
        self.names, self.f, self.seen = names, f, []

    def predict(self, x):
        assert x.shape[1] == len(self.names)
        o = dict(zip(self.names, x.T, strict=True))
        self.seen.append(o)
        return np.broadcast_to(self.f(o), len(x)).astype("f8")


def bundle(rise=lambda o: 0.9, low=lambda o: -1.0, top=lambda o: 2.0) -> model.Bundle:
    return model.Bundle({"stations": np.array(sorted(KNOWN)), "usual": np.array([[3.0] * 3, [6.0] * 3]), "near_usual": np.array([[2.0] * 3, [1.0, np.nan, np.nan]]),
                         "widen": np.zeros(5), "near": np.array([["08AA009"] * 3, ["08AA008", "", ""]])},
                        {"rise": Tree(model.CHANCE, rise), "low": Tree(model.RANGE, low), "top": Tree(model.RANGE, top)}, "test")


def riffle(**more) -> dict:
    return {"format": FEED_FORMATS["riffle_run"], "day": str(LAST), "days": [str(LAST + ONE * k) for k in range(1, 10)], "without": ["hrdps"],
            "stations": {s: {"flow": [8.0, 16.0, 32.0, 32.0, 16.0, 8.0, 8.0, 8.0, 8.0], "high": [0.0, 0.1, 0.2, 0.3, 0.4, 0, 0, 0, 0]} for s in NAMES}} | more


def shared(**more) -> dict[str, np.ndarray]:
    return {"stations": np.array(NAMES), "flow_days": LAST - ONE * np.arange(31)[::-1], "flow": np.full((31, 5), 8.0, "f4"), "newest": np.full(5, 8.0, "f4")} | more


def told(b=None, doc=None, sh=None) -> dict:
    doc = doc or riffle()
    return run.warned(b or bundle(), run.named(doc, KNOWN), doc, sh or shared(), KNOWN)


@pytest.fixture
def job(tmp_path, monkeypatch):
    """The step as the job runs it: files in, files out."""
    monkeypatch.setattr(run, "gauges", lambda: KNOWN)
    path = tmp_path / "riffle.json"
    path.write_text(json.dumps(riffle()))
    np.savez_compressed(tmp_path / "shared.npz", **shared())

    def go(load=lambda p: bundle()):
        monkeypatch.setattr(model.Bundle, "load", staticmethod(load))
        run.main(["--bundle", "x", "--riffle", str(path), "--shared", str(tmp_path / "shared.npz")])
        return json.loads(path.read_text())

    go.path = path
    return go


def test_a_gauge_whose_dam_cannot_be_told_keeps_its_words_and_no_days():
    out = run.named(riffle(), KNOWN)
    assert out["stations"]["08AA003"] == {"dam": {"kind": "dam", "warns": "no"}}
    assert out["stations"]["08AA002"]["dam"] == {"kind": "weir", "warns": "roughly"} and out["stations"]["08AA002"]["flow"][1] == 16
    assert out["stations"]["08AA009"] == riffle()["stations"]["08AA009"] and out["without"] == ["hrdps", "dam"]


def test_a_gauge_riffle_left_out_gets_words_only_where_it_would_have_no_days_anyway():
    doc = riffle()
    del doc["stations"]["08AA001"], doc["stations"]["08AA003"]
    out = run.named(doc, KNOWN)["stations"]
    assert "08AA001" not in out and out["08AA003"] == {"dam": {"kind": "dam", "warns": "no"}}


def test_a_likely_rise_is_a_warning_with_its_day_and_the_range_goes_to_the_fifth_day():
    out = told()
    dam = out["stations"]["08AA001"]["dam"]
    assert dam == {"kind": "dam", "warns": "well", "warning": True, "by": "2026-12-11", "rise": 0.9, "low": [4.0] * 5 + [None] * 4, "top": [32.0] * 5 + [None] * 4}
    assert out["without"] == ["hrdps"]


@pytest.mark.parametrize("chance,warning", [(0.6, True), (0.5996, False), (0.02, False)])
def test_below_the_limit_there_is_no_warning_and_no_day(chance, warning):
    dam = told(bundle(rise=lambda o: chance))["stations"]["08AA001"]["dam"]
    assert dam["warning"] is warning and ("by" in dam) is warning and dam["rise"] == round(chance, 3)


def test_the_range_always_holds_the_line_even_where_the_trees_say_otherwise():
    dam = told(bundle(low=lambda o: 3.0, top=lambda o: 0.5))["stations"]["08AA001"]["dam"]
    line = riffle()["stations"]["08AA001"]["flow"][:5]
    assert all(a <= q <= z for a, q, z in zip(dam["low"], line, dam["top"]))


def test_each_day_and_gauge_gets_its_own_end_and_the_widening():
    b = bundle(low=lambda o: -o["day"] - o["gauge"] - 1, top=lambda o: 2 + o["day"] + o["gauge"])
    b.tables["widen"] = np.array([0, 0, 0, 0, 0.1])
    out = told(b)["stations"]
    assert out["08AA001"]["dam"]["low"][:4] == [4, 2, 1, 0.5] and out["08AA002"]["dam"]["top"][:3] == [64, 128, 256]
    wide = 0.1 * (6 + 5)  # of its 11 doublings
    assert out["08AA001"]["dam"]["top"][4] == pytest.approx(8 * 2 ** (6 + wide), rel=0.01) and out["08AA001"]["dam"]["low"][4] == pytest.approx(8 * 2 ** (-5 - wide), rel=0.01)


def test_a_trickle_has_no_low_end_but_zero():
    sh = shared(flow=np.full((31, 5), 0.05, "f4"), newest=np.full(5, 0.05, "f4"))
    doc = riffle()
    doc["stations"]["08AA001"]["flow"] = [0.05] * 9
    dam = told(doc=doc, sh=sh)["stations"]["08AA001"]["dam"]
    assert dam["low"][:5] == [0] * 5 and dam["top"][0] == 0.2


def test_the_usual_flows_and_the_gauges_nearby_reach_their_own_columns():
    doc, b, sh = riffle(), bundle(), shared()
    doc["stations"]["08AA008"]["flow"] = [64.0] * 9
    doc["stations"]["08AA008"]["high"][4] = 0.7
    sh["flow"][:, NAMES.index("08AA009")] = 2
    told(b, doc, sh)
    o = {k: v[0] for k, v in b.trees["rise"].seen[0].items()}
    assert (o["med"], o["p95"], o["n0a"], o["n1a"]) == (0, 3, -1, 2) and (o["n0q"], o["n1q"], o["n0mx"], o["n1mx"], o["n0c"], o["n1c"]) == (-2, 0, 4, 3, 0.4, 0.7)


def test_one_range_a_gauge_the_dams():
    doc = riffle()
    for s in ("08AA001", "08AA003", "08AA009"):
        doc["stations"][s] |= {"from": [1.0] * 9, "to": [99.0] * 9}
    out = told(doc=doc)["stations"]
    assert not {"from", "to"} & (out["08AA001"].keys() | out["08AA003"].keys()) and out["08AA009"]["to"][0] == 99


def test_a_rise_is_counted_from_the_newest_reading():
    b = bundle()
    told(b, sh=shared(newest=np.array([32, 8, 8, 8, 8], "f4")))
    o = b.trees["rise"].seen[0]
    assert o["m2"].tolist() == [0, 2] and o["mm"].tolist() == [0, 2] and o["q0"].tolist() == [3, 3]
    assert b.trees["low"].seen[0]["now"][:2].tolist() == [2, 0]


def test_a_gauge_with_nothing_new_or_a_broken_sensor_is_told_as_on_its_morning():
    for odd in (np.nan, 0.05, 4000):
        b = bundle()
        sh = shared(newest=np.array([odd, 32, 8, 8, 8], "f4"))
        dam = told(b, sh=sh)["stations"]["08AA001"]["dam"]
        o = b.trees["low"].seen[0]
        assert o["moved"][:2].tolist() == [0, 1] and o["now"][:2].tolist() == [0, 2] and dam["warning"] is True
    doc = riffle()
    doc["stations"]["08AA001"]["flow"][0] = 2000.0  # a jump that RIFFLE's forecast followed is real
    b = bundle()
    told(b, doc, shared(newest=np.array([4000, 8, 8, 8, 8], "f4")))
    assert b.trees["low"].seen[0]["now"][0] == pytest.approx(np.log2(500))


def test_a_gauge_without_yesterdays_flow_or_with_a_level_alone_keeps_its_line_without_a_word_on_rises():
    sh = shared()
    sh["flow"][-1, 1] = np.nan
    out = told(sh=sh)["stations"]
    assert out["08AA002"]["dam"] == {"kind": "weir", "warns": "roughly"}
    doc = riffle()
    doc["stations"]["08AA001"] = {"level": [1.0] * 9, "high": None}
    assert told(doc=doc)["stations"]["08AA001"] == {"level": [1.0] * 9, "high": None, "dam": {"kind": "dam", "warns": "well"}}


def test_the_columns_say_what_the_trees_learned():
    past = np.tile(np.arange(31.0)[:, None] / 10, 2)  # log2, up by 0.1 a day, to 3.0
    near = np.stack([past + 1, np.full((31, 2), np.nan)], 1)
    ahead, near_ahead = np.array([[3.0], [4], [5], [4], [3]]) * np.ones(2), np.stack([np.full((5, 2), 6.0), np.full((5, 2), np.nan)], 1)
    o = model.table(past, near, ahead, near_ahead, np.array([3.5, 3.0]), np.array([0.1, 0.2]), np.array([[0.3, 0.4], [np.nan] * 2]), gauge=np.array([0, 1]),
                    usual=np.array([[2.0, 2], [4, 4]]), near_usual=np.array([[3.0, 3], [np.nan] * 2]), doy=np.array([366, 1]), weekday=np.array([0, 6]))
    one = {k: float(np.broadcast_to(v, 2)[0]) for k, v in o.items()}
    want = {"doy": 365, "q0": 3, "d1": 0.1, "d6": 0.6, "d29": 2.9, "mx3": 0, "mn3": -0.2, "mn30": -2.9, "act7": 0.1, "act30": 0.1, "flat": 0, "med": -1, "p95": 1, "high": 0.1,
            "n0q": 1, "n0d1": 0.1, "n0d3": 0.3, "n0a": 1, "n0mx": 2, "n0c": 0.3, "n0gap7": 1, "n0gap30": 1, "m0": -0.5, "m2": 1.5, "m4": -0.5, "mm": 1.5, "now": 0.5}
    assert {k: one[k] for k in want} == pytest.approx(want) and all(np.isnan(one[f"n1{x}"]) for x in ("q", "mx", "s30", "gap7"))
    x = model.by_day(o, np.ones(2))
    assert x.shape == (10, len(model.RANGE)) and x[:, model.RANGE.index("day")].tolist() == [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]
    assert x[4, model.RANGE.index("mk")] == 1.5 and x[4, model.RANGE.index("mk0")] == 2


def test_the_trees_get_the_first_forecast_day_and_the_gauge_by_its_place():
    b = bundle()
    told(b)
    o = b.trees["rise"].seen[0]
    assert o["gauge"].tolist() == [0, 1] and o["doy"][0] == 342 and o["dow"][0] == 1 and o["high"][0] == 0.4  # Tuesday, December 8
    assert np.isnan(o["n1q"][1]) and o["n1q"][0] == 0  # the second has one gauge nearby


def test_flow_of_another_day_or_a_bundle_of_another_list_gives_no_warning():
    with pytest.raises(ValueError, match="31 up to 2026-12-07 are needed"):
        told(sh=shared(flow_days=LAST - ONE * np.arange(1, 32)[::-1]))
    b = bundle()
    b.stations = b.stations[:2]
    with pytest.raises(ValueError, match="learned 2 gauges"):
        told(b)
    b = bundle()
    b.tables["near"] = b["near"][::-1]
    with pytest.raises(ValueError, match="other gauges nearby"):
        told(b)
    with pytest.raises(ValueError, match="no number"):
        told(bundle(rise=lambda o: np.nan))


def test_the_job_keeps_riffles_own_file_beside_the_changed_one(job, capsys):
    before = job.path.read_text()
    out = job()
    assert job.path.with_name("riffle-all.json").read_text() == before
    assert out["stations"]["08AA001"]["dam"]["warning"] is True and out["without"] == ["hrdps"]
    assert "3 gauges, 1 without a forecast, 2 with a range, 2 warnings" in capsys.readouterr().out
    with pytest.raises(ValueError, match="dams already"):  # a second time would take the changed file for RIFFLE's own
        job()
    assert job.path.with_name("riffle-all.json").read_text() == before


def test_without_the_trees_the_dams_are_still_named_and_the_file_says_what_is_missing(job, capsys):
    def away(p):
        raise FileNotFoundError(p)

    out = job(away)
    assert out["stations"]["08AA003"] == {"dam": {"kind": "dam", "warns": "no"}} and out["stations"]["08AA001"]["dam"] == {"kind": "dam", "warns": "well"}
    assert out["without"] == ["hrdps", "dam"] and "::warning::no warnings below dams: FileNotFoundError" in capsys.readouterr().out


def test_a_list_that_cannot_be_used_stops_the_job_and_changes_nothing(job, tmp_path, monkeypatch):
    bad = tmp_path / "gauges.json"
    bad.write_text(json.dumps({"08AA001": {"kind": "lake", "warns": "well", "near": ["08AA009"]}}))
    monkeypatch.undo()
    monkeypatch.setattr(run, "gauges", lambda g=run.gauges: g(bad))
    before = job.path.read_text()
    with pytest.raises(ValueError, match="08AA001 is not whole"):
        run.main(["--bundle", "x", "--riffle", str(job.path), "--shared", "x"])
    assert job.path.read_text() == before


def test_the_list_in_the_repository():
    g = run.gauges()
    assert len(g) == 53 and [sum(v["warns"] == w for v in g.values()) for w in ("well", "roughly", "no")] == [17, 11, 25]
    assert g["08GA031"]["warns"] == "well" and g["08ME003"]["warns"] == "no" and [s for s, v in g.items() if v["kind"] == "weir"] == ["08HA002", "08HA011", "08HB008", "08HB029", "08JB008"]


def test_a_bundle_with_other_columns_is_refused(tmp_path, monkeypatch):
    monkeypatch.setitem(sys.modules, "lightgbm", types.ModuleType("lightgbm"))  # the tests do without it, as SILT's do
    p = tmp_path / "dams.zip"
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("about.json", json.dumps({"format": model.FORMAT, "version": "x", "chance": model.CHANCE[1:], "range": model.RANGE}))
    with pytest.raises(ValueError, match="other columns"):
        model.Bundle.load(str(p))


def test_the_job_names_the_dams_before_it_keeps_the_forecast_and_clarity_reads_riffles_own():
    steps = yaml.safe_load((Path(__file__).parents[2] / ".github/workflows/feeds-riffle.yml").read_text())["jobs"]["riffle"]["steps"]
    at = lambda w: next(i for i, s in enumerate(steps) if w in s.get("run", ""))  # noqa: E731
    dams = steps[at("pipeline.gauges.dams.run")]
    assert at("pipeline.gauges.riffle.run") < at("pipeline.gauges.dams.run") < at("put out/riffle.json latest.json") and "continue-on-error" not in dams and "if" not in dams
    assert "--riffle out/riffle-all.json" in steps[at("pipeline.gauges.silt.run")]["run"]


def test_in_ice_a_gauge_keeps_its_line_and_warns_of_nothing_and_a_neighbour_goes_on_from_its_own_readings(monkeypatch):
    doc, seen, table = riffle(), [], model.table
    doc["stations"]["08AA001"]["ice"] = doc["stations"]["08AA009"]["ice"] = True
    doc["stations"]["08AA009"]["flow"] = [1.0] * 9
    monkeypatch.setattr(model, "table", lambda *a, **k: seen.append(a) or table(*a, **k))
    rows = told(doc=doc, sh=shared(lifted=np.full((9, 5), 64.0)))["stations"]
    assert rows["08AA001"]["dam"] == {"kind": "dam", "warns": "well"} and rows["08AA001"]["flow"][1] == 16 and "warning" in rows["08AA002"]["dam"]
    flow, near = seen[0][2], seen[0][3]
    assert flow.shape[1] == 1 and (near[:, 0] == 6).all()  # log2 of 64, where the days past are of the same kind
