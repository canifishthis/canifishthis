"""DAYS IN WORDS AND DAYS IN RUNS: a season printed from a set of days, and the first day each of a year's readings starts.
Invented days, no data. Each case is one a deliberate break of `pipeline/deliver/calendar.py` got past every test.
"""
from __future__ import annotations

import pytest

from pipeline.deliver import calendar as CAL


def _days(*spans) -> set[int]:
    """The day indexes of `(from_month, from_day, to_month, to_day)` spans, none over the new year."""
    return {d for a, b, c, e in spans for d in range(CAL.SPEC.day_index(a, b), CAL.SPEC.day_index(c, e) + 1)}


# MUTATION (`runs`): `step` without `a == LEAP - 1` joins any run to one that starts on Mar 1; the join over the new year
# without `out[-1][1] == len(MD)` turns January-March and June-July into "Jun 1-Mar 31"; `out[1:-1]` -> `out[2:-1]` drops
# the first season between them.
@pytest.mark.parametrize("spans, want", [
    ([(1, 1, 3, 31), (6, 1, 7, 31)], [[1, 1, 3, 31], [6, 1, 7, 31]]),
    ([(1, 1, 1, 15), (3, 1, 3, 10), (12, 20, 12, 31)], [[12, 20, 1, 15], [3, 1, 3, 10]]),
    ([(1, 1, 1, 31), (6, 1, 6, 30), (11, 1, 12, 31)], [[11, 1, 1, 31], [6, 1, 6, 30]]),
    ([(1, 1, 1, 31), (4, 1, 4, 30), (6, 1, 6, 30), (11, 1, 12, 31)], [[11, 1, 1, 31], [4, 1, 4, 30], [6, 1, 6, 30]]),
    ([(2, 1, 3, 15)], [[2, 1, 3, 15]]),
    ([(1, 1, 2, 28), (4, 1, 4, 30)], [[1, 1, 2, 28], [4, 1, 4, 30]]),
    ([(6, 1, 6, 30), (12, 1, 12, 31)], [[6, 1, 6, 30], [12, 1, 12, 31]]),
    ([(1, 1, 12, 31)], [[1, 1, 12, 31]]),
], ids=lambda v: "; ".join("-".join(map(str, s)) for s in v))
def test_a_set_of_days_reads_as_its_seasons(spans, want):
    got = CAL.runs(_days(*spans))
    assert got == want
    # and no day but Feb 29 is gained or lost on the way
    assert set(CAL.run_days(got)) == _days(*spans) - {CAL.LEAP}


def test_each_reading_starts_on_the_day_its_rules_change():
    """Two closures end to end (Apr 15-Jul 15, Jul 15-Aug 31): the day both hold is a reading of its own, and the day after
    it is another. MUTATION (`moment_segments`): `v[d - 1]` -> `v[d + 1]` reads Jul 16-Aug 31 as Jul 15."""
    def rule(a, b, c, d):
        return {"when": {"dates": [{"from_month": a, "from_day": b, "to_month": c, "to_day": d}]}}
    vectors = CAL.rule_vectors([rule(4, 15, 7, 15), rule(7, 15, 8, 31)])
    (runs,), readings = CAL.moment_segments([vectors])
    assert [(*CAL.month_day(day), reading) for day, reading in runs] == \
        [(1, 1, 0), (4, 15, 1), (7, 15, 2), (7, 16, 3), (9, 1, 0)]
    assert [CAL.month_day(day) for day, _moment in readings] == [(1, 1), (4, 15), (7, 15), (7, 16)]


def test_a_reading_is_the_same_reading_at_every_moment():
    """One moment more in the week adds a reading only where its answer differs: a weekend closure, out of its dates."""
    weekend = {"when": {"weekdays": ["Saturday", "Sunday"],
                        "dates": [{"from_month": 6, "from_day": 1, "to_month": 6, "to_day": 30}]}}
    moments = CAL.moments([weekend])
    runs, readings = CAL.moment_segments([CAL.rule_vectors([weekend], at=m) for m in moments])
    assert [[(*CAL.month_day(day), reading) for day, reading in r] for r in runs] == \
        [[(1, 1, 0)], [(1, 1, 0), (6, 1, 1), (7, 1, 0)]]
    assert [CAL.month_day(day) for day, _moment in readings] == [(1, 1), (6, 1)]
