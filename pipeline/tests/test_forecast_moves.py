"""EACH FORECAST DAY'S FLOW AGAINST THE DAY BEFORE (T1299): `change.day_moves`, and `ahead[N].move` in the feed.

owner 2026-11-29: "The arrows in conditions forecast will actually mean rising or falling and 1 arrow for a bit and 2 for
a lot." The app draws the move; where "a bit" and "a lot" begin is the app's (`core/src/basinDays.ts` `MOVE_A_LITTLE`).
The recorded stations are `test_forecast_days.py`'s (the feed of 2026-10-23T20:41Z): 08MH001 Vedder (CLEVER + COFFEE + ELF),
08DB013 (COFFEE + ELF), 08MG013 Harrison (ELF only).
"""

from __future__ import annotations

import json
import math
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest

from pipeline.gauges.feed import change as C
from pipeline.gauges.feed import publish as pub

FIX = Path(__file__).parent / "fixtures" / "gauge_feed" / "forecast_days"


def load(station: str) -> tuple[dict, datetime]:
    r = json.loads((FIX / f"{station}.json").read_text(encoding="utf-8"))
    return r, datetime.fromisoformat(r["fetchedAt"].replace("Z", "+00:00"))


def by_hand(runs: dict, now: datetime, observed: float | None) -> list[float | None]:
    """The rule written out: each speaking run's own day over its own day before (day 1: over its today), then joined,
    and only where the joined runs are the day's pick's."""
    first, picks = C.day_picks(runs, now, observed)
    means = {m: C.day_means(r["series"]) for m, r in runs.items()
             if r.get("series") and not C.stale(r, now) and C.gauge_scale(m, r, now, observed) is not None}
    out = []
    for k in range(C.AHEAD_DAYS):
        d, before = (first + timedelta(days=k)).isoformat(), (first + timedelta(days=k - 1)).isoformat()
        got = C.combine_day({m: (v[d] / v[before] if d in v and before in v and v[before] > 0 and v[d] > 0 else None)
                             for m, v in means.items()})
        out.append(got[1] if got and picks[k] and got[0] == picks[k][0] else None)
    return out


@pytest.mark.parametrize("station", ["08MH001", "08DB013", "08MG013"])
def test_a_days_move_is_each_runs_own_ratio_joined(station):
    r, now = load(station)
    moves = C.day_moves(r["forecasts"], now, r["now"]["discharge"])
    assert len(moves) == C.AHEAD_DAYS
    assert any(m is not None for m in moves)
    for got, want in zip(moves, by_hand(r["forecasts"], now, r["now"]["discharge"])):
        assert got == (None if want is None else pytest.approx(want, rel=1e-12))


def test_never_the_ratio_of_two_joined_days_where_the_mix_changes():
    """CLEVER reaches days 1-3, COFFEE only 1-2, on different scales (COFFEE 10x). Day 3's joined pick is CLEVER alone and
    day 2's is both, so their ratio jumps by COFFEE's scale with no water moving; the move is CLEVER's own day 3 / day 2."""
    now = datetime(2026, 12, 2, 20, 0, tzinfo=timezone.utc)       # noon on the Centre's day, 2026-12-02
    issued = "2026-12-02T08:00:00"

    def daily(model: str, values: dict[str, float]) -> dict:
        days = sorted(values)
        return {"model": model, "issuedAt": issued,
                "series": {"at": [f"{d}T00:00:00-08:00" for d in days], "mid": [values[d] for d in days], "step": "1d"}}

    runs = {"CLEVER": daily("CLEVER", {"2026-12-02": 10.0, "2026-12-03": 10.0, "2026-12-04": 10.0, "2026-12-05": 10.0}),
            "COFFEE": daily("COFFEE", {"2026-12-02": 100.0, "2026-12-03": 100.0, "2026-12-04": 100.0})}
    observed = 10.0
    first, picks = C.day_picks(runs, now, observed)
    assert first == date(2026, 12, 3)
    assert [p[0] if p else None for p in picks[:3]] == [("CLEVER", "COFFEE"), ("CLEVER", "COFFEE"), ("CLEVER",)]
    moves = C.day_moves(runs, now, observed)
    assert moves[:3] == [pytest.approx(1.0), pytest.approx(1.0), pytest.approx(1.0)]   # the water never moved
    assert moves[3:] == [None] * (C.AHEAD_DAYS - 3)
    # COFFEE scaled onto the gauge (observed 10 / its today 100) joins CLEVER exactly, so the picks agree too
    assert picks[2][1] / picks[1][1] == pytest.approx(1.0)


def test_coffee_without_a_reading_does_not_speak_in_the_move():
    """As in `day_picks`: COFFEE cannot be put on the gauge's scale without a reading, so it answers neither; and ELF does not answer in its
    place (T1932: it knows no rain), but for the tenth day."""
    r, now = load("08DB013")
    without = C.day_moves(r["forecasts"], now, None)
    elf = by_hand({m: v for m, v in r["forecasts"].items() if m != "COFFEE"}, now, None)
    assert elf[9] is not None and without == [None] * 9 + [elf[9]]


def test_the_move_does_not_depend_on_the_runs_clock_hour():
    """Day 1 is over TODAY's mean, never the step at the clock hour: the feed's `ahead` is the same all day (T1278)."""
    r, now = load("08MH001")
    later = now + timedelta(hours=3)
    assert later.astimezone(C.CENTRE_ZONE).date() == now.astimezone(C.CENTRE_ZONE).date()
    assert C.day_moves(r["forecasts"], later, r["now"]["discharge"]) == C.day_moves(r["forecasts"], now, r["now"]["discharge"])


def test_the_feed_carries_the_move_beside_a_ranked_flow_only():
    """`ahead[N].move` is `day_moves`' day N, rounded; written only where the day's flow is ranked; optional, so an app from
    before it reads the same format."""
    for station in ("08MH001", "08DB013", "08MG013"):
        r, now = load(station)
        obs = {"discharge": r["now"]["discharge"], "level": r["now"]["level"]}
        ahead = pub.forecast_percentiles(r["forecasts"], r["envelope"], now, obs)
        moves = C.day_moves(r["forecasts"], now, obs["discharge"])
        for n, at in ahead.items():
            m = moves[int(n) - 1]
            if "discharge" in at and m is not None:
                assert at["move"] == round(m, 4)
                assert math.isfinite(at["move"]) and at["move"] > 0
            else:
                assert "move" not in at
        assert any("move" in at for at in ahead.values()), station


def test_a_move_from_other_runs_than_the_days_pick_is_none():
    """(T1299 review) Day 1's flow is CLEVER's (a flood model), but CLEVER holds only 4 hours of today (under DAY_COVER), so
    only ELF has both days. ELF's ratio under CLEVER's percentile would put the low-water model beside a flood model (T144):
    the move is None. Day 2 has CLEVER both days and speaks."""
    now = datetime(2026, 12, 2, 20, 0, tzinfo=timezone.utc)       # noon on the Centre's day, 2026-12-02
    start = datetime(2026, 12, 2, 20, 0)
    hours = [start + timedelta(hours=h) for h in range(52)]       # 20:00 on 12-02 to 23:00 on 12-04
    clever = {"model": "CLEVER", "issuedAt": "2026-12-02T09:30:00",
              "series": {"at": [f"{t.isoformat()}-08:00" for t in hours], "mid": [10.0 if t.day < 4 else 20.0 for t in hours],
                         "step": "1h"}}
    elf = {"model": "ELF", "issuedAt": "2026-12-02T09:10:00",
           "series": {"at": ["2026-12-02", "2026-12-03", "2026-12-04"], "mid": [5.0, 50.0, 50.0], "step": "1d"}}
    runs = {"CLEVER": clever, "ELF": elf}
    first, picks = C.day_picks(runs, now, 10.0)
    assert first == date(2026, 12, 3) and picks[0][0] == ("CLEVER",) and picks[1][0] == ("CLEVER",)
    assert "2026-12-02" not in C.day_means(clever["series"])      # 4 of 24 hours: no whole today
    moves = C.day_moves(runs, now, 10.0)
    assert moves[0] is None                                       # never ELF's x10 under CLEVER's day
    assert moves[1] == pytest.approx(2.0)                         # CLEVER's own 12-04 over 12-03
