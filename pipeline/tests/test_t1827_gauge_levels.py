"""(T1827) A level is called high or low only against a record it can be compared with: one odd first year is cut off, the tide is
averaged out, and a zero that moved by an unsettled amount ranks nothing. Cases shared with the worker's twin (`gauges.quantities.test.ts`)."""
from __future__ import annotations

import json
import math
from datetime import datetime, timedelta, timezone

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.gauges.feed import datum
from pipeline.gauges.feed import publish as pub
from pipeline.gauges.feed.climatology import build, odd_first_year

CASES = json.loads((REPO_ROOT / "app/workers/feeds/test/fixtures/gauge-quantity-cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize(("points", "since"), [
    ([(2003, 8.0), (2024, 4.1), (2025, 4.0)], 2024),                                 # the Somass: one year 4 m off, two that agree
    ([(2003, 8.0), (2024, 4.1), (2025, 4.0), (2026, 4.3)], 2024),
    ([(2003, 4.9), (2024, 4.1), (2025, 4.0)], None),                                 # 0.85 m: a wet year, not another zero
    ([(2003, 8.0), (2024, 4.0), (2025, 6.5)], None),                                 # the rest do not agree with each other
    ([(2003, 8.0), (2025, 4.0)], None),                                              # which of two is odd cannot be told
])
def test_one_odd_first_year_is_another_zero(points, since):
    assert odd_first_year(points) == since


@pytest.mark.parametrize("case", CASES["tidal"], ids=lambda c: c["name"])
def test_the_tide_is_averaged_out(case):
    end, n = datetime(2026, 12, 20, 20, tzinfo=timezone.utc), case["hours"] * 60 // case["stepMin"]
    back = [(n - i) * case["stepMin"] / 60 for i in range(n + 1)]
    recent = [[(end - timedelta(hours=b)).isoformat(), case["mean"] + case["amp"] * math.sin(2 * math.pi * (case["phase"] - b) / 12.42), None]
              for b in back if "hole" not in case or not case["hole"][0] <= b <= case["hole"][1]]
    got = pub.tidal_mean(recent)
    assert got is None if case["want"] is None else abs(got - case["want"]) < 0.1


def test_a_proposed_move_with_its_day_is_unsettled_and_an_accepted_or_undated_one_is_not():
    rows = [{"station": "08KH019", "effective": "2026-07-07", "status": "proposed"}, {"station": "08EF001", "effective": "2025-01-30", "status": "accepted"},
            {"station": "08MH153", "effective": None, "status": "proposed"}]
    assert datum.unsettled(rows) == {"08KH019": "2026-07-07"}
    clim = {"unsettledLevels": datum.unsettled(rows)}
    assert [pub.level_unsettled(clim, "08KH019", d) for d in ("2026-07-06", "2026-07-07", "2026-12-22")] == [False, True, True]
    assert not pub.level_unsettled(clim, "08GA022", "2026-12-22") and not pub.level_unsettled({}, "08KH019", "2026-12-22")


def test_the_climatology_carries_both_lists(tmp_path):
    from pipeline.tests.test_level_datum import _hydat
    _hydat(tmp_path / "h.sqlite3")
    out = build(tmp_path / "h.sqlite3", ["X1"], "test", None, ["08MH028", "08MH024"], {"08KH019": "2026-07-07"})
    assert (out["tidal"], out["unsettledLevels"]) == (["08MH024", "08MH028"], {"08KH019": "2026-07-07"})
