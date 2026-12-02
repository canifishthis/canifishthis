"""Where the river is HEADING, ranked against the day it will be heading there.

The failure this guards: ranking a forecast three days out against TODAY's envelope. The
number looks perfectly reasonable either way, which is exactly why it needs a test — low
in September is not low in June, and that is the whole reason the app reports a percentile
for the date rather than a discharge.
"""

import json
from datetime import datetime, timedelta, timezone

import pytest

from pipeline.gauges.feed.change import FLOOD_MODELS
from pipeline.gauges.feed.publish import HORIZONS, forecast_percentiles

NOW = datetime(2026, 9, 4, 12, 0, tzinfo=timezone.utc)


def hourly(start: datetime, hours: int, value):
    """A CLEVER-shaped run: hourly steps, discharge only."""
    at = [(start + timedelta(hours=h)).isoformat() for h in range(0, hours + 1, 6)]
    return {"at": at, "mid": [value(h) for h in range(0, hours + 1, 6)],
            "level_mid": [None] * len(at)}


def daily(start: datetime, days: int, q, level=None):
    """An ELF-shaped run: daily steps, discharge and level."""
    at = [(start + timedelta(days=d)).date().isoformat() for d in range(days + 1)]
    return {"at": at, "mid": [q] * len(at),
            "level_mid": [level] * len(at) if level is not None else [None] * len(at)}


# p10..p90, flat across the year unless a test says otherwise.
FLAT = {str(p): [5.0, 8.0, 11.0, 14.0, 18.0] for p in range(73)}


def test_no_runs_says_nothing():
    assert forecast_percentiles(None, {"discharge": FLAT}, NOW) == {}
    assert forecast_percentiles({}, {"discharge": FLAT}, NOW) == {}


def test_no_envelope_says_nothing():
    """A forecast with nothing to rank it against is a discharge, not a standing."""
    runs = {"CLEVER": {"series": hourly(NOW, 240, lambda h: 11.0)}}
    assert forecast_percentiles(runs, None, NOW) == {}


def test_every_horizon_is_answered_when_the_run_reaches():
    runs = {"CLEVER": {"series": hourly(NOW, 264, lambda h: 11.0)}}   # (T1278) a day needs its own steps: +10 ends day 11's morning
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert sorted(int(k) for k in got) == list(HORIZONS)
    for h in got.values():
        assert h["discharge"] == pytest.approx(0.5)     # 11.0 is the median
        assert h["model"] == "CLEVER"


def test_a_horizon_past_the_run_is_absent_not_flat():
    """Returning the last value would report day thirty's forecast as day five's."""
    runs = {"CLEVER": {"series": hourly(NOW, 48, lambda h: 11.0)}}   # two days only
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    # T375: every day; none past the run. (T1278) +2 is a morning of the run (one step of its day), not a day
    assert sorted(int(k) for k in got) == [1]


def test_it_ranks_against_the_FUTURE_day_not_today():
    """THE POINT. Same forecast value, a season that is drying: five days out must rank
    HIGHER than one day out, because the bar it is measured against has fallen."""
    yday = NOW.timetuple().tm_yday
    env = {}
    for p in range(73):
        # Each pentad drier than the last around the current date.
        drop = max(0, p - (yday - 1) // 5) * 1.5
        env[str(p)] = [5.0 - drop, 8.0 - drop, 11.0 - drop, 14.0 - drop, 18.0 - drop]
    runs = {"CLEVER": {"series": hourly(NOW, 240, lambda h: 11.0)}}
    got = forecast_percentiles(runs, {"discharge": env}, NOW)
    assert got["5"]["discharge"] > got["1"]["discharge"]


def test_it_prefers_the_short_range_model():
    """CLEVER is hourly over ten days and calibrated against the observed hydrograph. ELF
    is a thirty-day seasonal-volume model answering a different question."""
    assert FLOOD_MODELS[0] == "CLEVER"           # the one rule: `change.day_model` (T171)
    runs = {"ELF": {"series": daily(NOW, 30, 18.0)},
            "CLEVER": {"series": hourly(NOW, 240, lambda h: 5.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert got["1"]["model"] == "CLEVER"
    assert got["1"]["discharge"] == pytest.approx(0.05)     # 5.0 is at or below p10


def test_it_falls_back_when_the_preferred_model_is_not_running():
    """Out of season CLEVER 404s. ELF answering is better than nothing answering."""
    runs = {"ELF": {"series": daily(NOW, 30, 11.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert got["3"]["model"] == "ELF"


def test_level_and_discharge_are_ranked_separately():
    """A level forecast against a discharge envelope is arithmetic across two units."""
    runs = {"ELF": {"series": daily(NOW, 30, 11.0, level=2.0)}}
    env = {"discharge": FLAT, "level": {str(p): [1.0, 1.5, 2.0, 2.5, 3.0] for p in range(73)}}
    got = forecast_percentiles(runs, env, NOW)
    assert got["1"]["discharge"] == pytest.approx(0.5)
    assert got["1"]["level"] == pytest.approx(0.5)


def test_a_quantity_the_model_does_not_publish_is_absent():
    """CLEVER publishes discharge only. An absent level must not borrow the discharge."""
    runs = {"CLEVER": {"series": hourly(NOW, 240, lambda h: 11.0)}}
    env = {"discharge": FLAT, "level": {str(p): [1.0, 1.5, 2.0, 2.5, 3.0] for p in range(73)}}
    got = forecast_percentiles(runs, env, NOW)
    assert "level" not in got["1"]


def test_each_quantity_takes_the_first_model_that_answers_IT():
    """T143 review: CLEVER answering a day's FLOW must not end the search for its LEVEL. ELF
    forecasts stage at +1/+3/+5 too; the feed of 2026-10-23 dropped it at 310 of 372
    forecast stations because the first model to answer anything won the whole day. Each
    quantity is attributed to its own run; a one-model day carries no `levelModel`."""
    runs = {"ELF": {"series": daily(NOW, 30, 18.0, level=2.0)},
            "CLEVER": {"series": hourly(NOW, 240, lambda h: 5.0)}}
    env = {"discharge": FLAT, "level": {str(p): [1.0, 1.5, 2.0, 2.5, 3.0] for p in range(73)}}
    got = forecast_percentiles(runs, env, NOW)
    assert got["1"] == {"discharge": pytest.approx(0.05), "level": pytest.approx(0.5),
                        "model": "CLEVER", "levelModel": "ELF", "move": 1.0}     # (T1299) a flat flow: no move
    # ELF alone (CLEVER out of season): both quantities from one run, said once
    assert forecast_percentiles({"ELF": runs["ELF"]}, env, NOW)["1"] == {
        "discharge": pytest.approx(0.95), "level": pytest.approx(0.5), "model": "ELF", "move": 1.0}
    # a level with no envelope of its own is still absent, whoever forecasts it
    assert forecast_percentiles(runs, {"discharge": FLAT}, NOW)["1"] == {
        "discharge": pytest.approx(0.05), "model": "CLEVER", "move": 1.0}


def test_a_run_of_all_nulls_answers_nothing():
    runs = {"CLEVER": {"series": {"at": [NOW.isoformat()], "mid": [None],
                                  "level_mid": [None]}}}
    assert forecast_percentiles(runs, {"discharge": FLAT}, NOW) == {}


# ---------------------------------------------------------------- the ten-day horizon ---
#
# OWNER 2026-10-20: "also add 10 day to it". +10 is ranked exactly like +1/+3/+5 — against
# the envelope for THAT day — and is ABSENT where no run reaches it. ELF runs thirty days
# daily and always reaches; CLEVER runs ten days hourly and reaches only while its run is
# fresh. Absent, the app reads null and says so; it never borrows +5.


def test_the_horizons_are_every_day_one_to_ten():
    """(T375, owner 2026-11-03) the map's day chips name each day: +1 to +10, every one ranked."""
    assert HORIZONS == (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)


def test_ten_days_is_ranked_from_the_thirty_day_model():
    runs = {"ELF": {"series": daily(NOW, 30, 11.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert got["10"] == {"discharge": pytest.approx(0.5), "model": "ELF", "move": 1.0}


def test_ten_days_falls_back_to_ELF_where_CLEVER_stops_short():
    """A CLEVER run that ends at day six answers +1/+3/+5 and leaves +10 to ELF — never to
    CLEVER's last step, which would be day six's water reported as day ten's."""
    runs = {"CLEVER": {"series": hourly(NOW, 144, lambda h: 5.0)},
            "ELF": {"series": daily(NOW, 30, 18.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert [got[k]["model"] for k in ("1", "3", "5", "10")] == ["CLEVER", "CLEVER", "CLEVER", "ELF"]
    assert got["10"]["discharge"] == pytest.approx(0.95)        # 18.0 is at or above p90


def test_an_hourly_run_that_stops_hours_short_of_ten_days_does_not_answer_for_it():
    """THE EDGE. A real CLEVER run ends at 23:00 on day nine of its issue date; a publish
    early the next morning asks for +10 a few hours past that. The flat 18 h slack let the
    run's last hour stand in for day ten. Half a step of slack refuses it, and ELF answers."""
    clever = hourly(NOW, 234, lambda h: 5.0)                    # last step 6 h short of +10
    runs = {"CLEVER": {"series": clever}, "ELF": {"series": daily(NOW, 30, 18.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert got["10"]["model"] == "ELF"
    assert got["5"]["model"] == "CLEVER"


def test_ten_days_is_absent_not_the_five_day_value_when_no_run_reaches():
    runs = {"CLEVER": {"series": hourly(NOW, 144, lambda h: 11.0)}}  # six days, no ELF
    got = forecast_percentiles(runs, {"discharge": FLAT}, NOW)
    assert sorted(got, key=int) == ["1", "2", "3", "4", "5"]    # (T1278) +6 is a morning of the run, not a day


def test_ten_days_ranks_against_the_envelope_ten_days_out():
    """The same value, a season that is drying: +10 ranks higher than +5."""
    yday = NOW.timetuple().tm_yday
    env = {}
    for p in range(73):
        drop = max(0, p - (yday - 1) // 5) * 1.5
        env[str(p)] = [5.0 - drop, 8.0 - drop, 11.0 - drop, 14.0 - drop, 18.0 - drop]
    runs = {"ELF": {"series": daily(NOW, 30, 11.0)}}
    got = forecast_percentiles(runs, {"discharge": env}, NOW)
    assert got["10"]["discharge"] > got["5"]["discharge"]


def _publish_one(tmp_path, monkeypatch, runs):
    """`publish` for one station with the network stubbed: the readings, the temperature
    service and the 30-day backfill. The forecast runs are passed in, as `main` does."""
    from pipeline.gauges.feed import publish as pub
    now = NOW                                   # (T1278) the fixed clock, handed to `publish(now=)`: never the wall
    monkeypatch.setattr(pub, "fetch_station", lambda st: {
        "station": st, "at": now.isoformat(), "level": None, "discharge": 11.0,
        "recent": [[now.isoformat(), None, 11.0]]})
    monkeypatch.setattr(pub, "fetch_temperatures", lambda stations, hours=24: {})
    monkeypatch.setattr(pub, "_get", lambda url: None)
    clim = {"release": "test", "stations": {"08TEST": {"discharge": FLAT}}}
    pub.publish(tmp_path, ["08TEST"], clim=clim, forecast={"08TEST": runs(now)}, now=now)
    return json.loads((tmp_path / "index.json").read_text())["stations"]["08TEST"]


def test_the_index_carries_ten_days_ahead_beside_the_others(tmp_path, monkeypatch):
    got = _publish_one(tmp_path, monkeypatch,
                       lambda now: {"ELF": {"series": daily(now, 30, 11.0)}})
    assert got["ahead"] == {str(d): {"discharge": pytest.approx(0.5), "model": "ELF", "move": 1.0} for d in range(1, 11)}


def test_the_index_leaves_ten_days_out_when_no_run_reaches(tmp_path, monkeypatch):
    got = _publish_one(tmp_path, monkeypatch,
                       lambda now: {"CLEVER": {"series": hourly(now, 144, lambda h: 11.0)}})
    # NOW is 12:00 UTC = 04:00 PST on 09-04; the series is 4 steps a day from then to +144 h = 04:00 PST on 09-10.
    # Day N counts with >= 75 % of its steps (3 of 4): 09-05..09-09 have all 4, 09-10 only the 04:00 step, so +6 is out.
    assert sorted(got["ahead"], key=int) == ["1", "2", "3", "4", "5"]


@pytest.mark.parametrize("hour", range(24))
@pytest.mark.parametrize("day", [4, 5])
def test_a_run_that_stops_short_leaves_the_later_days_out_at_every_hour_of_the_day(hour, day):
    """(T1278) The 75 % rule at all 24 starting hours, across the UTC and the PST (08:00 UTC) day boundaries: a 144 h
    run of 6-hourly steps from `start` answers Centre day N (PST) after today only where >= 3 of that day's 4 steps exist.
    The expected days are counted here from the step times alone, not from the production code."""
    start = datetime(2026, 9, day, hour, 0, tzinfo=timezone.utc)
    runs = {"CLEVER": {"series": hourly(start, 144, lambda h: 11.0)}}
    got = forecast_percentiles(runs, {"discharge": FLAT}, start)
    pst = timezone(timedelta(hours=-8))
    steps = [(start + timedelta(hours=h)).astimezone(pst).date() for h in range(0, 145, 6)]
    today = start.astimezone(pst).date()
    expect = [str(n) for n in range(1, 11) if steps.count(today + timedelta(days=n)) >= 3]
    assert sorted(got, key=int) == expect
    assert len(expect) in (5, 6)          # 6 when the run starts in the PST evening or night, else 5 (a morning start)


def test_a_day_is_its_mean_not_the_step_at_the_clock_hour_and_is_the_ranked_days_value():
    """(T1278) A rain pulse: 4 steps a day, 40 in the first and 2 in the rest, repeating. The step nearest the run's clock
    hour read 40 or 2 by the hour it was run at; the day's mean is 11.5 whatever the hour, and is `aheadDays`' value."""
    from pipeline.gauges.feed.change import forecast_days
    from pipeline.gauges.feed.publish import band_for, percentile_of
    start = datetime(2026, 9, 4, 8, 0, tzinfo=timezone.utc)                 # 00:00 on the Centre's clock
    steps = [(start + timedelta(hours=6 * i)) for i in range(4 * 12)]
    series = {"at": [t.isoformat() for t in steps], "mid": [40.0 if i % 4 == 0 else 2.0 for i in range(len(steps))],
              "level_mid": [None] * len(steps)}
    runs = {"CLEVER": {"series": series}}
    ref = forecast_percentiles(runs, {"discharge": FLAT}, start + timedelta(minutes=5))
    assert ref["3"]["discharge"] == pytest.approx(percentile_of(11.5, FLAT["0"]))
    for clock in (start + timedelta(hours=7, minutes=5), start + timedelta(hours=15, minutes=5)):
        assert forecast_percentiles(runs, {"discharge": FLAT}, clock) == ref
    rank = lambda v, d: percentile_of(v, band_for(FLAT, datetime(d.year, d.month, d.day, 12, tzinfo=timezone.utc)))
    days = forecast_days(runs, start + timedelta(minutes=5), None, rank)
    for n in range(1, 11):
        mine = ref[str(n)]["discharge"] if str(n) in ref else None
        assert mine == (pytest.approx(days["discharge"][n - 1], abs=1e-4) if mine is not None else days["discharge"][n - 1])
