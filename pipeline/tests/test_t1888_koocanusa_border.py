"""(T1888, q-answers-24, owner 2026-12-24 "yes") The 47 m of the Kootenay River between the U.S. border and Lake Koocanusa hold the
lake's own rules: every rule of the row names both places."""
from pipeline.tests import curated_reader as CR

ROW = "r4:koocanusa_reservoir@4-2+4-22+4-3"
BOTH = [{"op": "whole", "item_id": "wbk:328961702"},
        {"op": "between", "item_id": "gnis:14097", "splits": ["border:356570348:1", "kootenay_river__kootenay_koocanusa"]}]


def test_every_rule_of_the_lakes_row_reaches_the_border():
    raw, _model = CR.corpus()[ROW]
    assert raw["extents"] == BOTH
    assert [r["extents"] for r in raw["rules"]] == [BOTH] * 5
    assert CR.rule(ROW, "koocanusa_reservoir.r4").take == 0          # burbot


def test_the_rivers_own_row_still_starts_above_the_lake():
    raw, _model = CR.corpus()["r4:kootenay_river_upstream_of_koocanusa_reservoir@4-2+4-21+4-22+4-24+4-25+4-35"]
    assert raw["extents"] == [{"op": "upstream_of", "splits": ["kootenay_river__kootenay_koocanusa"], "item_id": "gnis:14097"}]
