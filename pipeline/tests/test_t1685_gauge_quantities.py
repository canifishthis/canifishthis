"""(T1685) Each quantity of a gauge by its own rules: its newest number, its own age, its place in the record.

The cases are ONE file with the worker's (`app/workers/feeds/test/gauges.quantities.test.ts`): the two publishers cannot
answer one of them two ways.
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.gauges.feed import publish as pub
from pipeline.gauges.feed.climatology import RATING_PAD_M

CASES = json.loads((REPO_ROOT / "app/workers/feeds/test/fixtures/gauge-quantity-cases.json").read_text(encoding="utf-8"))
NOW = pub._instant(CASES["ageNow"])


def _named(key: str):
    return pytest.mark.parametrize("case", CASES[key], ids=lambda c: str(c.get("name", c.get("c"))))


@_named("rank")
def test_a_value_many_years_share_ranks_in_the_middle_of_them(case):
    assert pub.percentile_of(case["value"], case["band"]) == pytest.approx(case["want"], abs=1e-12)


@_named("rating")
def test_a_big_flood_is_not_a_moved_gauge(case):
    assert pub.level_on_rating(CASES["ratings"][case["station"]], case["discharge"], case["level"], RATING_PAD_M,
                               case["day"], case["daily"]) is case["want"]


@_named("parse")
def test_flow_and_level_each_from_its_own_newest_row(case):
    got = pub._parse_hourly("08XX001", case["csv"])
    assert {k: v for k, v in got.items() if k not in ("station", "recent")} == case["want"]


@_named("age")
def test_each_quantity_goes_with_its_own_time(case):
    assert pub.age_gate(case["entry"], NOW) == (case["entry"] if case["want"] == "same" else case["want"])


@_named("temperature")
def test_a_number_no_river_can_have_is_no_temperature(case):
    assert pub.water_temperature(case["c"]) is case["want"]


def test_a_kept_day_with_an_impossible_number_is_a_hole_again():
    kept = [["2026-12-20", 1.5, 3], ["2026-12-21", 1.52, 3.1], ["2026-12-22", 349.1, None], ["2026-12-23", 400, 3.2]]
    assert pub.merge_daily(kept, {}, 2026) == [["2026-12-20", 1.5, 3], ["2026-12-21", 1.52, 3.1], ["2026-12-23", None, 3.2]]


def test_impossible_and_old_temperatures_are_not_published(monkeypatch):
    now = datetime(2026, 12, 22, 20, tzinfo=timezone.utc)
    at = lambda h: (now - timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
    rows = [("08AA001", at(1), -8.2), ("08AA002", at(1), 3.4), ("08AA003", at(7), 5.0), ("08AA004", at(2), 6.0),
            ("08AA004", at(1), 99999.0)]
    monkeypatch.setattr(pub, "_get", lambda url: "".join(f"{s},{t},5,{v},,,Provisional,,\n" for s, t, v in rows))
    assert pub.fetch_temperatures(sorted({s for s, _, _ in rows}), now=now) == {"08AA002": (at(1), 3.4), "08AA004": (at(2), 6.0)}


def test_impossible_temperatures_kept_from_before_count_for_nothing():
    assert pub.temperature_envelope({"08KH020": {"1": [-96.7] * 9 + [4.0] * 9}}) == {}
    assert pub.temperature_envelope({"08KH020": {"1": [-96.7] * 9 + [4.0] * 10}}) == {"08KH020": {"1": [4.0] * 5}}
