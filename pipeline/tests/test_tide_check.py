"""T1959: the check that names a gauge the tide moves and the list does not (`pipeline/tools/audit/tide_check.py`)."""
from __future__ import annotations

import json
import math
from datetime import datetime, timedelta, timezone

import pytest

from pipeline.tools.audit import tide_check as C

START = datetime(2026, 12, 23, tzinfo=timezone(timedelta(hours=-7)))


def _rows(level, hours=50):
    return [[(START + timedelta(hours=h / 2)).isoformat(), round(level(h / 2), 3), None] for h in range(hours * 2)]


def _tide(high, slope=0.0):
    return lambda h: 2 + slope * h + high * math.cos(2 * math.pi * h / 12.42) + high / 2 * math.cos(2 * math.pi * h / 24.84)


LEVELS = {
    "08ZZ001": _tide(1.0),                                                         # the sea
    "08ZZ002": _tide(0.3, slope=0.01),                                              # a river's mouth, the river rising
    "08ZZ003": lambda h: 2 + 1.5 * math.exp(-((h - 25) / 6) ** 2),                  # one flood
    "08ZZ004": _tide(0.05),                                                         # a ripple
    "08ZZ005": lambda h: 2.0,                                                       # still water
    "08ZZ006": _tide(1.2),                                                          # the sea, on the list
}


@pytest.fixture
def feed(tmp_path):
    (tmp_path / "index.json").write_text(json.dumps({"stations": {s: {} for s in LEVELS}}), encoding="utf-8")
    (tmp_path / "clim.json").write_text(json.dumps({"tidal": ["08ZZ006"]}), encoding="utf-8")
    for s, level in LEVELS.items():
        (tmp_path / f"{s}.json").write_text(json.dumps({"recent": _rows(level)}), encoding="utf-8")
    return tmp_path


def test_it_names_the_gauges_the_tide_moves_and_no_flood_ripple_or_still_water(feed, monkeypatch, capsys):
    monkeypatch.setattr(C, "load_curated", lambda: {})
    assert C.main(["--live", str(feed)]) == 1
    assert capsys.readouterr().out == (
        "TIDE: gauge 08ZZ001 goes up and down twice a day by 1.0 m (100% of its movement) and is not on the list\n"
        "TIDE: gauge 08ZZ002 goes up and down twice a day by 0.3 m (100% of its movement) and is not on the list\n"
        "tide check: 1 gauges on the list, 2 missing\n")


def test_it_ends_well_when_all_are_on_the_curated_list(feed, monkeypatch, capsys):
    monkeypatch.setattr(C, "load_curated", lambda: {"08ZZ001": "the sea", "08ZZ002": "a mouth"})
    assert C.main(["--live", str(feed)]) == 0
    assert capsys.readouterr().out == "tide check: 3 gauges on the list, 0 missing\n"


def test_too_few_readings_or_too_short_a_time_tell_nothing():
    wave = [(h / 2, _tide(1.0)(h / 2)) for h in range(100)]
    assert C.is_tide(C.tide_of(wave))
    assert C.tide_of(wave[:70]) is None                                             # 34.5 hours
    assert C.tide_of(wave[::4]) is None                                             # 25 readings
