"""(T1827, T1823) A level is called high or low only against a record it can be compared with. What the record's builder does for it: one
odd first year is cut off, and the tidal gauges and the zeros that moved by an unsettled amount are listed. The ranking itself is the
feeds worker's (`app/workers/feeds/test/gauges.quantities.test.ts`)."""
from __future__ import annotations

import re

import pytest

from pipeline.common.curated import REPO_ROOT
from pipeline.gauges.feed import datum
from pipeline.gauges.feed.climatology import SHIFT_SIDE_YEARS, build, level_shifts, odd_first_year


@pytest.mark.parametrize(("points", "since"), [
    ([(2003, 8.0), (2024, 4.1), (2025, 4.0)], 2024),                                 # the Somass: one year 4 m off, two that agree
    ([(2003, 8.0), (2024, 4.1), (2025, 4.0), (2026, 4.3)], 2024),
    ([(2003, 4.9), (2024, 4.1), (2025, 4.0)], None),                                 # 0.85 m: a wet year, not another zero
    ([(2003, 8.0), (2024, 4.0), (2025, 6.5)], None),                                 # the rest do not agree with each other
    ([(2003, 8.0), (2025, 4.0)], None),                                              # which of two is odd cannot be told
])
def test_one_odd_first_year_is_another_zero(points, since):
    assert odd_first_year(points) == since


def test_a_proposed_move_with_its_day_is_unsettled_and_an_accepted_or_undated_one_is_not():
    rows = [{"station": "08KH019", "effective": "2026-07-07", "status": "proposed"}, {"station": "08EF001", "effective": "2025-01-30", "status": "accepted"},
            {"station": "08MH153", "effective": None, "status": "proposed"}]
    assert datum.unsettled(rows) == {"08KH019": "2026-07-07"}


def test_the_climatology_carries_both_lists(tmp_path):
    from pipeline.tests.test_level_datum import _hydat
    _hydat(tmp_path / "h.sqlite3")
    out = build(tmp_path / "h.sqlite3", ["X1"], "test", None, ["08MH028", "08MH024"], {"08KH019": "2026-07-07"})
    assert (out["tidal"], out["unsettledLevels"]) == (["08MH024", "08MH028"], {"08KH019": "2026-07-07"})


def test_the_worker_asks_for_more_years_than_a_moved_zero_can_hide_in():
    """(T1823) One year of four on another zero (the Somass) goes unseen by `level_shifts`, so four years are too few for a flood's level."""
    assert level_shifts([(2003, 8.0), (2024, 4.1), (2025, 4.0), (2026, 4.2)]) == []
    src = (REPO_ROOT / "app/workers/feeds/src/gauges/publish.ts").read_text(encoding="utf-8")
    [years] = re.findall(r"^const FLOOD_MIN_LEVEL_YEARS = (\d+);$", src, re.M)
    assert int(years) > 2 * SHIFT_SIDE_YEARS
