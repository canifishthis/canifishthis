"""(T1823) A flood's level is ranked only where the level record is long enough for a moved zero to have been found in it.

The worker's twin of this is driven whole in `app/workers/feeds/test/gauges.quantities.test.ts`.
"""
from __future__ import annotations

import re

from pipeline.common.curated import REPO_ROOT
from pipeline.gauges.feed import publish as pub
from pipeline.gauges.feed.climatology import SHIFT_SIDE_YEARS, level_shifts


def test_the_years_of_a_level_record():
    clim = {"stats": {"08AA001": {"level": {"years": 4}}, "08AA002": {"discharge": {"years": 49}}}}
    assert [pub.level_years(clim, st) for st in ("08AA001", "08AA002", "08AA003")] == [4, 0, 0]
    assert pub.level_years(None, "08AA001") == 0


def test_the_limit_is_past_every_record_no_shift_can_be_found_in():
    """One year of four on another zero (the Somass) goes unseen, so four years are too few."""
    odd = [(2003, 8.0), (2024, 4.1), (2025, 4.0), (2026, 4.2)]
    assert level_shifts(odd) == []
    assert pub.FLOOD_MIN_LEVEL_YEARS > 2 * SHIFT_SIDE_YEARS


def test_the_worker_holds_the_same_limit():
    src = (REPO_ROOT / "app/workers/feeds/src/gauges/publish.ts").read_text(encoding="utf-8")
    assert re.findall(r"^const FLOOD_MIN_LEVEL_YEARS = (\d+);$", src, re.M) == [str(pub.FLOOD_MIN_LEVEL_YEARS)]
