"""T2140: the data edits of the side creek fixes, held to the book's words (the walk itself: `test_canal_passes.py`,
`test_reach_confluence_cuts.py`)."""
from __future__ import annotations

import json

import pytest

from pipeline.tests import curated_reader as CR
from pipeline.tests import under_test


@pytest.mark.parametrize("cut,creek,wsc", [
    ("bull_river__galbraith_creek_confl", "Galbraith Creek", "300-625474-636250-329634"),
    ("bull_river__van_creek_confl", "Van Creek", "300-625474-636250-221698")])
def test_the_bull_rivers_release_stretch_ends_at_two_creeks(cut, creek, wsc):
    """"Trout/char catch and release from Galbraith Creek to Van Creek": a confluence cut, or RULINGS T28 is never asked and
    the release walks up both creeks (a `point` cut has no creek)."""
    found = []

    def walk(o):
        if isinstance(o, dict):
            if o.get("id") == cut:
                found.append(o)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(json.loads(under_test.curated().waters.cuts.read_text(encoding="utf-8")))
    (c,) = found
    assert (c["kind"], c["anchor"]["type"], c["anchor"]["_name"]) == ("confluence", "confluence", creek)
    assert c["anchor"]["tributary_wsc"].replace("-000000", "") == wsc


@pytest.mark.parametrize("n", [1, 2, 3])
def test_the_liard_rules_name_the_two_rivers_that_cross_its_line(n):
    """Pieces of the Petitot River and Sleigh Creek lie just past the drawn watershed: "from all lakes and streams"."""
    rule = CR.rule("r7:liard_river_watershed_see_map_on_page_63@7-53", f"liard_river_watershed.r{n}")
    assert [x["item_id"] for x in rule.extents if x["op"] == "whole"] == ["gnis:20973", "gnis:36937"]
    # still the watershed's row: ranked as a water's own it took page 65 "(this water)" to 181,182 stretches (RULINGS Z13)
    from pipeline.deliver.bundle import read as R
    src = R.source_of({"entry": "r7:liard_river_watershed_see_map_on_page_63@7-53", "rule": f"liard_river_watershed.r{n}",
                       "extents": rule.extents})
    assert src.scope is R.Scope.area
